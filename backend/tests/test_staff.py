"""Staff profile/account/role writes are atomic and enforce ADMIN permissions."""
from datetime import date

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from test_auth import setup, password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup
from models import Staff, Person, Venue, Admin, DoorStaff, Promoter, Guest, UserAccount, Event


@pytest.fixture
def staff_edit_setup(registration_setup):
    client,db,headers,ids,events,default,guest_data,people=registration_setup
    venue=Venue(venue_name='Staff assignment',capacity=100);db.add(venue);db.commit()
    member=db.scalar(select(Staff).where(Staff.person_id==people['door'].person_id))
    data=dict(fname='Edited',lname='Employee',email='edited.employee@example.com',phone='4035550198',
              role='door_staff',venue_id=venue.venue_id,hire_date='2026-12-01')
    return registration_setup,member,venue,data


def test_staff_edit_persists_contact_venue_and_hire_without_changing_password_roles_or_ids(staff_edit_setup):
    context,member,venue,data=staff_edit_setup
    client,db,headers,_,_,_,_,_=context
    identity,person_id=member.staff_id,member.person_id
    account=db.get(UserAccount,person_id);old_hash=account.password_hash
    response=client.put(f'/staff/{identity}',headers=headers['manager'],json=data)
    assert response.status_code==200,response.text
    assert response.json()==dict(staff_id=identity,person_id=person_id,fname='Edited',lname='Employee',
        email=data['email'],phone=data['phone'],roles=['door_staff'],venue_id=venue.venue_id,hire_date='2026-12-01',has_account=True)
    db.expire_all()
    assert db.get(Staff,identity).hire_date==date(2026,12,1)
    assert db.get(UserAccount,person_id).password_hash==old_hash
    assert db.get(DoorStaff,identity) is not None and db.get(Admin,identity) is None
    row=next(row for row in client.get('/staff/',headers=headers['manager']).json() if row['staff_id']==identity)
    assert row==response.json()
    login=client.post('/auth/login',json={'email':data['email'],'password':'test-password-only'})
    assert login.status_code==200 and login.json()['roles']==['door_staff']


def test_staff_edit_preserves_dual_roles_admin_level_guest_notes_and_promoter_profile(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,_,_,_,_,_=context
    db.add(Admin(staff_id=member.staff_id,admin_level=7))
    db.add(Promoter(person_id=member.person_id,alias='Retained alias'))
    db.add(Guest(person_id=member.person_id,notes='Private notes'));db.commit()
    response=client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,'role':'manager'})
    assert response.status_code==200,response.text
    assert response.json()['roles']==['manager','door_staff']
    assert db.get(Admin,member.staff_id).admin_level==7
    assert db.get(Guest,member.person_id).notes=='Private notes'
    assert db.scalar(select(Promoter).where(Promoter.person_id==member.person_id)).alias=='Retained alias'
    assert db.get(Person,member.person_id).fname=='Edited'


@pytest.mark.parametrize('role',['promoter1','door'])
def test_non_manager_cannot_edit_staff(staff_edit_setup,role):
    context,member,_,data=staff_edit_setup
    client,_,headers,*_=context
    assert client.put(f'/staff/{member.staff_id}',headers=headers[role],json=data).status_code==403
    assert client.put(f'/staff/{member.staff_id}',json=data).status_code in (401,403)


def test_edit_role_promotes_door_staff_to_admin_with_same_existing_permissions(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    response=client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,'role':'manager'})
    assert response.status_code==200,response.text
    assert db.get(Person,member.person_id).fname=='Edited'
    assert db.get(DoorStaff,member.staff_id) is None and db.get(Admin,member.staff_id) is not None
    assert client.get('/staff/',headers=headers['door']).status_code==200



@pytest.mark.parametrize('field,value',[('fname',' '),('lname','x'*51),('email','invalid'),('email',None),
    ('phone','123'),('hire_date','invalid'),('venue_id',0),('venue_id',True),('role','unsupported')])
def test_invalid_staff_fields_do_not_modify_records(staff_edit_setup,field,value):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,field:value}).status_code==422
    assert db.get(Person,member.person_id).fname=='Test'


def test_contact_conflicts_are_checked_across_all_people_and_ids_are_immutable(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,_,_,_,_,people=context
    for changes in ({'email':people['promoter1'].email},{'phone':people['promoter1'].phone}):
        assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,**changes}).status_code==409
    for changes in ({'person_id':999},{'staff_id':999},{'roles':['manager']}):
        assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,**changes}).status_code==422


def test_missing_staff_and_venue_fail_without_partial_updates(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    assert client.put('/staff/99999',headers=headers['manager'],json=data).status_code==404
    assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,'venue_id':99999}).status_code==404
    assert db.get(Person,member.person_id).fname=='Test'


@pytest.mark.parametrize('failure',[SQLAlchemyError,IntegrityError])
def test_staff_save_failure_rolls_back_contact_and_staff_together(staff_edit_setup,failure,monkeypatch):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    def fail():
        if failure is IntegrityError:raise IntegrityError('write',{},Exception('conflict'))
        raise SQLAlchemyError('test failure')
    monkeypatch.setattr(db,'commit',fail)
    response=client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json=data)
    assert response.status_code==(409 if failure is IntegrityError else 500)
    assert db.get(Person,member.person_id).fname=='Test'
    assert db.get(Staff,member.staff_id).venue_id is None


@pytest.mark.parametrize('role',['manager','door_staff'])
def test_staff_creation_atomically_creates_profile_role_and_hashed_signin_account(staff_edit_setup,role):
    context,_,_,data=staff_edit_setup
    client,db,headers,*_=context
    payload={**data,'role':role,'password':'staff-test-only-password'}
    response=client.post('/staff/',headers=headers['manager'],json=payload)
    assert response.status_code==201,response.text
    row=response.json();identity,person_id=row['staff_id'],row['person_id']
    assert row['roles']==[role] and row['has_account']
    account=db.get(UserAccount,person_id)
    assert account.password_hash != payload['password'] and account.password_hash.startswith('$argon2')
    assert not {'password','password_hash','Pass_hash'} & row.keys()
    login=client.post('/auth/login',json={'email':data['email'],'password':payload['password']})
    assert login.status_code==200 and login.json()['roles']==[role]
    assert client.get('/staff/',headers={'Authorization':'Bearer '+login.json()['access_token']}).status_code==(200 if role=='manager' else 403)


def test_staff_password_edit_optional_blank_preserves_and_new_password_changes_login(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    old=db.get(UserAccount,member.person_id).password_hash
    assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,'password':''}).status_code==200
    assert db.get(UserAccount,member.person_id).password_hash==old
    assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,'password':'replacement-test-only'}).status_code==200
    assert client.post('/auth/login',json={'email':data['email'],'password':'test-password-only'}).status_code==401
    assert client.post('/auth/login',json={'email':data['email'],'password':'replacement-test-only'}).status_code==200


def test_password_reset_preserves_disabled_state_and_shared_promoter_profile(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    db.add(Promoter(person_id=member.person_id,alias='Shared'))
    db.get(UserAccount,member.person_id).is_active=False;db.commit()
    result=client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json={**data,'password':'replacement-test-only'})
    assert result.status_code==200
    assert not db.get(UserAccount,member.person_id).is_active
    assert db.scalar(select(Promoter).where(Promoter.person_id==member.person_id)).alias=='Shared'
    assert client.post('/auth/login',json={'email':data['email'],'password':'replacement-test-only'}).status_code==403


def test_staff_edit_role_demotes_admin_preserves_other_profiles_and_revokes_old_token_permissions(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,*_=context
    db.add(Admin(staff_id=member.staff_id,admin_level=7));db.add(Promoter(person_id=member.person_id,alias='Still promoter'));db.commit()
    assert client.get('/staff/',headers=headers['door']).status_code==200
    response=client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json=data)
    assert response.status_code==200 and response.json()['roles']==['door_staff']
    assert client.get('/staff/',headers=headers['door']).status_code==403
    assert client.get('/analytics/promoters/me',headers=headers['door']).status_code==200
    assert db.scalar(select(Promoter).where(Promoter.person_id==member.person_id)) is not None


def test_admin_self_demotion_and_event_owner_demotion_are_blocked(staff_edit_setup):
    context,member,_,data=staff_edit_setup
    client,db,headers,_,events,_,_,_=context
    admin=client.get('/auth/me',headers=headers['manager']).json()
    assert client.put(f"/staff/{admin['staff_id']}",headers=headers['manager'],json=data).status_code==409
    db.add(Admin(staff_id=member.staff_id,admin_level=4));db.flush()
    events[0].Staff_id=member.staff_id;db.commit()
    assert client.put(f'/staff/{member.staff_id}',headers=headers['manager'],json=data).status_code==409
    assert db.get(Admin,member.staff_id).admin_level==4


@pytest.mark.parametrize('password',[None,'short',123])
def test_staff_creation_requires_valid_password_and_writes_nothing(staff_edit_setup,password):
    context,_,_,data=staff_edit_setup
    client,db,headers,*_=context
    assert client.post('/staff/',headers=headers['manager'],json={**data,'password':password}).status_code==422
    assert db.scalar(select(Person).where(Person.email==data['email'])) is None


def test_staff_creation_rollback_removes_person_staff_role_and_account(staff_edit_setup,monkeypatch):
    context,_,_,data=staff_edit_setup
    client,db,headers,*_=context
    def fail():raise SQLAlchemyError('test failure')
    monkeypatch.setattr(db,'commit',fail)
    assert client.post('/staff/',headers=headers['manager'],json={**data,'password':'staff-test-only-password'}).status_code==500
    assert db.scalar(select(Person).where(Person.email==data['email'])) is None
