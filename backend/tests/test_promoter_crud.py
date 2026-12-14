from sqlalchemy import select, func
from sqlalchemy.exc import SQLAlchemyError
import pytest

from test_auth import setup,password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup,create_entry
from models import Person,Promoter,UserAccount,Staff,Guest,Guestlist,Admin,DoorStaff
from routers.auth import verify_password


def payload(**changes):return {**dict(name='First Middle Last',alias='Alias',email='promoter.new@example.com',phone='4035550195'),**changes}


def create_payload(**changes):return {**payload(),"password":"promoter-test-only-password",**changes}

def test_promoter_create_edit_read_and_identity_history_preservation(registration_setup):
    client,db,headers,ids,events,_,_,_=registration_setup
    count=db.scalar(select(func.count()).select_from(UserAccount))
    created=client.post('/promoters/',headers=headers['manager'],json=create_payload())
    assert created.status_code==201,created.text
    row=created.json();person_id,identity=row['person_id'],row['promoter_id']
    assert db.get(Person,person_id).fname=='First' and db.get(Person,person_id).lname=='Middle Last'
    assert db.scalar(select(func.count()).select_from(UserAccount))==count+1
    entry=create_entry(registration_setup,data={'guest':{'fname':'Booked','lname':'Guest','phone':'4035550196'},'promoter_id':identity})
    changed=payload(name='New Name',alias='',email='promoter.changed@example.com',phone='')
    edited=client.put(f'/promoters/{identity}',headers=headers['manager'],json=changed)
    assert edited.status_code==200,edited.text
    assert edited.json()['person_id']==person_id and edited.json()['registrations']==1
    assert db.get(Guestlist,entry['entry_id']).promoter_id==identity
    assert db.get(Person,person_id).email == changed['email'] and db.get(Person,person_id).phone is None
    assert edited.json()['alias'] is None
    assert client.get(f'/promoters/{identity}',headers=headers['manager']).json()==edited.json()
    assert edited.json() in client.get('/promoters/',headers=headers['manager']).json()


def test_one_word_name_and_unchanged_existing_boundaries(registration_setup):
    client,db,headers,ids,_,_,_,people=registration_setup
    row=client.post('/promoters/',headers=headers['manager'],json=create_payload(name='Prince',phone=None)).json()
    assert db.get(Person,row['person_id']).lname is None
    login=client.post('/auth/login',json={'email':row['email'],'password':'promoter-test-only-password'})
    assert login.status_code==200 and login.json()['name']=='Prince'
    person=people['promoter1'];person.fname='Mary Jane';person.lname='Smith';db.commit()
    changed=payload(name='Mary Jane Smith',email=person.email,phone=person.phone)
    assert client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=changed).status_code==200
    assert person.fname=='Mary Jane' and person.lname=='Smith'


@pytest.mark.parametrize('change',[{'name':' '},{'name':'a'*51},{'alias':'x'*51},{'email':'invalid'},{'phone':'123'},{'promoter_id':99},{'person_id':1},{'password':'short'}])
def test_invalid_promoter_fields_and_extra_ids_rejected(registration_setup,change):
    client,_,headers,*_=registration_setup
    assert client.post('/promoters/',headers=headers['manager'],json=create_payload(**change)).status_code==422


@pytest.mark.parametrize('role',['promoter1','door'])
def test_promoter_management_requires_admin(registration_setup,role):
    client,_,headers,ids,*_=registration_setup
    for method,path,data in [('get','/promoters/',None),('get',f"/promoters/{ids['promoter1']}",None),('post','/promoters/',payload()),('put',f"/promoters/{ids['promoter1']}",payload())]:
        assert getattr(client,method)(path,headers=headers[role],**({'json':data} if data else {})).status_code==403


def test_promoter_conflicts_missing_ids_shared_accounts_and_rollback(registration_setup,monkeypatch):
    client,db,headers,ids,_,_,_,people=registration_setup
    person=people['promoter1'];old_hash=db.get(UserAccount,person.person_id).password_hash
    assert client.post('/promoters/',headers=headers['manager'],json=create_payload(email=person.email)).status_code==409
    assert client.post('/promoters/',headers=headers['manager'],json=create_payload(phone=person.phone)).status_code==409
    assert client.put('/promoters/9999',headers=headers['manager'],json=payload()).status_code==404
    assert client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=payload()).status_code==200
    assert db.get(UserAccount,person.person_id).password_hash==old_hash
    def fail():raise SQLAlchemyError('test failure')
    monkeypatch.setattr(db,'commit',fail)
    assert client.post('/promoters/',headers=headers['manager'],json=create_payload(email='rollback@example.com',phone='4035550197')).status_code==500
    assert db.scalar(select(Person).where(Person.email=='rollback@example.com')) is None


def test_created_promoter_can_login_and_only_access_permitted_features(registration_setup):
    client,db,headers,*_=registration_setup
    created=client.post('/promoters/',headers=headers['manager'],json=create_payload(email='  Login.Promoter@Example.com  '))
    assert created.status_code==201,created.text
    saved=created.json()
    account=db.get(UserAccount,saved['person_id'])
    assert account.is_active and account.password_hash != 'promoter-test-only-password'
    assert verify_password('promoter-test-only-password',account.password_hash)
    assert not {'password','password_hash','Pass_hash'} & saved.keys()
    login=client.post('/auth/login',json={'email':'login.promoter@example.com','password':'promoter-test-only-password'})
    assert login.status_code==200,login.text
    user=login.json();assert user['roles']==['promoter'] and user['promoter_id']==saved['promoter_id']
    own={'Authorization':'Bearer '+user['access_token']}
    assert client.get('/events/',headers=own).status_code==200
    assert client.get('/analytics/dashboard',headers=own).status_code==200
    assert client.get('/guestlist/',headers=own).status_code==200
    for path in ('/guests/','/staff/','/analytics/promoters','/analytics/guests','/guestlist/check-in/events'):
        assert client.get(path,headers=own).status_code==403


@pytest.mark.parametrize('password',['',None])
def test_blank_edit_preserves_existing_password_account_state_and_roles(registration_setup,password):
    client,db,headers,ids,_,_,_,people=registration_setup
    person=people['promoter1'];account=db.get(UserAccount,person.person_id);old=account.password_hash
    account.is_active=False
    staff=Staff(person_id=person.person_id);db.add(staff);db.flush();db.add(Admin(staff_id=staff.staff_id));db.add(DoorStaff(staff_id=staff.staff_id));db.commit()
    response=client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=payload(email=person.email,phone=person.phone,password=password))
    assert response.status_code==200,response.text
    assert account.password_hash==old and not account.is_active
    assert db.get(Admin,staff.staff_id) is not None and db.get(DoorStaff,staff.staff_id) is not None


def test_omitted_password_preserves_hash_and_reset_replaces_it_without_enabling_disabled_account(registration_setup):
    client,db,headers,ids,_,_,_,people=registration_setup
    person=people['promoter1'];account=db.get(UserAccount,person.person_id);old=account.password_hash
    data=payload(email=person.email,phone=person.phone)
    path=f"/promoters/{ids['promoter1']}"
    assert client.put(path,headers=headers['manager'],json=data).status_code==200
    assert account.password_hash==old
    reset=client.put(path,headers=headers['manager'],json={**data,'password':'replacement-promoter-password'})
    assert reset.status_code==200,reset.text
    assert verify_password('replacement-promoter-password',account.password_hash)
    assert client.post('/auth/login',json={'email':data['email'],'password':'test-password-only'}).status_code==401
    assert client.post('/auth/login',json={'email':data['email'],'password':'replacement-promoter-password'}).status_code==200
    account.is_active=False;db.commit()
    assert client.put(path,headers=headers['manager'],json={**data,'password':'another-test-password'}).status_code==200
    assert not account.is_active
    assert client.post('/auth/login',json={'email':data['email'],'password':'another-test-password'}).status_code==403


def test_edit_creates_account_for_existing_promoter_only_when_password_supplied(registration_setup):
    client,db,headers,*_=registration_setup
    person=Person(fname='Legacy',lname='Promoter',email='legacy.promoter@example.com');db.add(person);db.flush()
    promoter=Promoter(person_id=person.person_id);db.add(promoter);db.commit()
    path=f'/promoters/{promoter.promoter_id}'
    data=payload(email=person.email,phone=None)
    assert client.put(path,headers=headers['manager'],json=data).status_code==200
    assert db.get(UserAccount,person.person_id) is None
    response=client.put(path,headers=headers['manager'],json={**data,'password':'legacy-test-password'})
    assert response.status_code==200,response.text
    assert db.get(UserAccount,person.person_id).is_active
    assert client.post('/auth/login',json={'email':data['email'],'password':'legacy-test-password'}).status_code==200


@pytest.mark.parametrize('changes',[{'email':None},{'email':''},{'password':None},{'password':''},{'password':'short'},{'password':123},{'password':'x'*1025}])
def test_account_creation_rejects_invalid_credentials_without_partial_profiles(registration_setup,changes):
    client,db,headers,*_=registration_setup
    before=[db.scalar(select(func.count()).select_from(model)) for model in (Person,Promoter,UserAccount)]
    response=client.post('/promoters/',headers=headers['manager'],json=create_payload(**changes))
    assert response.status_code==422,response.text
    assert [db.scalar(select(func.count()).select_from(model)) for model in (Person,Promoter,UserAccount)]==before


@pytest.mark.parametrize('field',['email','password'])
def test_account_creation_requires_credentials(registration_setup,field):
    client,_,headers,*_=registration_setup
    data=create_payload();data.pop(field)
    assert client.post('/promoters/',headers=headers['manager'],json=data).status_code==422


def test_password_edit_failure_rolls_back_profile_account_and_contact_changes(registration_setup,monkeypatch):
    client,db,headers,ids,_,_,_,people=registration_setup
    person=people['promoter1'];old_name=person.fname;old_email=person.email
    account=db.get(UserAccount,person.person_id);old_hash=account.password_hash
    def fail():raise SQLAlchemyError('isolated failure')
    monkeypatch.setattr(db,'commit',fail)
    result=client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=payload(password='changed-test-password'))
    assert result.status_code==500
    db.expire_all()
    assert db.get(Person,person.person_id).fname==old_name and db.get(Person,person.person_id).email==old_email
    assert db.get(UserAccount,person.person_id).password_hash==old_hash


@pytest.mark.parametrize('changes',[{'email':''},{'email':None},{'password':'short'},{'password':123},{'password':'x'*1025}])
def test_invalid_edit_credentials_do_not_change_contact_or_hash(registration_setup,changes):
    client,db,headers,ids,_,_,_,people=registration_setup
    person=people['promoter1'];old=person.email;old_hash=db.get(UserAccount,person.person_id).password_hash
    response=client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=payload(**changes))
    assert response.status_code==422,response.text
    assert db.get(Person,person.person_id).email==old
    assert db.get(UserAccount,person.person_id).password_hash==old_hash


def test_failed_creation_leaves_no_person_promoter_or_account(registration_setup,monkeypatch):
    client,db,headers,*_=registration_setup
    before=[db.scalar(select(func.count()).select_from(model)) for model in (Person,Promoter,UserAccount)]
    def fail():raise SQLAlchemyError('isolated failure')
    monkeypatch.setattr(db,'commit',fail)
    assert client.post('/promoters/',headers=headers['manager'],json=create_payload()).status_code==500
    assert [db.scalar(select(func.count()).select_from(model)) for model in (Person,Promoter,UserAccount)]==before
