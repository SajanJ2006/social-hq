from sqlalchemy import select, func
from sqlalchemy.exc import SQLAlchemyError
import pytest

from test_auth import setup,password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup,create_entry
from models import Person,Promoter,UserAccount,Staff,Guest,Guestlist


def payload(**changes):return {**dict(name='First Middle Last',alias='Alias',email='promoter.new@example.com',phone='4035550195'),**changes}


def test_promoter_create_edit_read_and_identity_history_preservation(registration_setup):
    client,db,headers,ids,events,_,_,_=registration_setup
    count=db.scalar(select(func.count()).select_from(UserAccount))
    created=client.post('/promoters/',headers=headers['manager'],json=payload())
    assert created.status_code==201,created.text
    row=created.json();person_id,identity=row['person_id'],row['promoter_id']
    assert db.get(Person,person_id).fname=='First' and db.get(Person,person_id).lname=='Middle Last'
    assert db.scalar(select(func.count()).select_from(UserAccount))==count
    entry=create_entry(registration_setup,data={'guest':{'fname':'Booked','lname':'Guest','phone':'4035550196'},'promoter_id':identity})
    changed=payload(name='New Name',alias='',email='',phone='')
    edited=client.put(f'/promoters/{identity}',headers=headers['manager'],json=changed)
    assert edited.status_code==200,edited.text
    assert edited.json()['person_id']==person_id and edited.json()['registrations']==1
    assert db.get(Guestlist,entry['entry_id']).promoter_id==identity
    assert db.get(Person,person_id).email is None and db.get(Person,person_id).phone is None
    assert edited.json()['alias'] is None
    assert client.get(f'/promoters/{identity}',headers=headers['manager']).json()==edited.json()
    assert edited.json() in client.get('/promoters/',headers=headers['manager']).json()


def test_one_word_name_and_unchanged_existing_boundaries(registration_setup):
    client,db,headers,ids,_,_,_,people=registration_setup
    row=client.post('/promoters/',headers=headers['manager'],json=payload(name='Prince',email=None,phone=None)).json()
    assert db.get(Person,row['person_id']).lname is None
    person=people['promoter1'];person.fname='Mary Jane';person.lname='Smith';db.commit()
    changed=payload(name='Mary Jane Smith',email=person.email,phone=person.phone)
    assert client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=changed).status_code==200
    assert person.fname=='Mary Jane' and person.lname=='Smith'


@pytest.mark.parametrize('change',[{'name':' '},{'name':'a'*51},{'alias':'x'*51},{'email':'invalid'},{'phone':'123'},{'promoter_id':99},{'person_id':1},{'password':'not-used'}])
def test_invalid_promoter_fields_and_extra_ids_rejected(registration_setup,change):
    client,_,headers,*_=registration_setup
    assert client.post('/promoters/',headers=headers['manager'],json=payload(**change)).status_code==422


@pytest.mark.parametrize('role',['promoter1','door'])
def test_promoter_management_requires_admin(registration_setup,role):
    client,_,headers,ids,*_=registration_setup
    for method,path,data in [('get','/promoters/',None),('get',f"/promoters/{ids['promoter1']}",None),('post','/promoters/',payload()),('put',f"/promoters/{ids['promoter1']}",payload())]:
        assert getattr(client,method)(path,headers=headers[role],**({'json':data} if data else {})).status_code==403


def test_promoter_conflicts_missing_ids_shared_accounts_and_rollback(registration_setup,monkeypatch):
    client,db,headers,ids,_,_,_,people=registration_setup
    person=people['promoter1'];old_hash=db.get(UserAccount,person.person_id).password_hash
    assert client.post('/promoters/',headers=headers['manager'],json=payload(email=person.email)).status_code==409
    assert client.post('/promoters/',headers=headers['manager'],json=payload(phone=person.phone)).status_code==409
    assert client.put('/promoters/9999',headers=headers['manager'],json=payload()).status_code==404
    assert client.put(f"/promoters/{ids['promoter1']}",headers=headers['manager'],json=payload()).status_code==200
    assert db.get(UserAccount,person.person_id).password_hash==old_hash
    def fail():raise SQLAlchemyError('test failure')
    monkeypatch.setattr(db,'commit',fail)
    assert client.post('/promoters/',headers=headers['manager'],json=payload(email='rollback@example.com',phone='4035550197')).status_code==500
    assert db.scalar(select(Person).where(Person.email=='rollback@example.com')) is None
