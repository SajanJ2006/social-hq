"""Real HTTP/auth/ORM verification for venue and composite VIP-table saves."""
import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from test_auth import setup, password_hash, sign_in, bearer
from test_deletions import deletion_setup
from models import Venue, VenueTable, Reservation, Event


def venue_data(**changes):
    return dict(venue_name='New Hall', address='123 Example Street', capacity=20, **changes)


def test_create_read_update_uses_database_identity_and_preserves_event_reference(deletion_setup):
    client, db, headers, _, _, _, _, _, _, event, _ = deletion_setup
    data = dict(venue_name='  New Hall  ',address='  123 Example Street  ',capacity=20)
    response = client.post('/venues/',headers=headers,json=data)
    assert response.status_code == 201, response.text
    saved = response.json(); identity = saved['venue_id']
    assert saved == dict(venue_id=identity,venue_name='New Hall',address='123 Example Street',capacity=20)
    event.Venue_id = identity; db.commit()
    changed = dict(venue_name='Renamed Hall',address='456 Other Street',capacity=30)
    updated = client.put(f'/venues/{identity}',headers=headers,json=changed)
    assert updated.status_code == 200 and updated.json() == dict(venue_id=identity,**changed)
    db.expire_all()
    assert db.get(Event,event.Event_id).Venue_id == identity
    assert db.get(Venue,identity).venue_name == 'Renamed Hall'
    assert client.get(f'/venues/{identity}',headers=headers).json() == updated.json()
    assert updated.json() in client.get('/venues/',headers=headers).json()


@pytest.mark.parametrize('field,value', [
    ('venue_name','  '),('venue_name','x'*51),('venue_name',None),
    ('address',' '),('address','x'*101),('address',None),
    ('capacity',0),('capacity',-1),('capacity',True),('capacity','20'),
    ('capacity',1.5),('capacity',None),('capacity',2147483648),
])
def test_invalid_venue_fields_rejected_on_create_and_edit(deletion_setup,field,value):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    data = {**venue_data(),field:value}
    before = client.get('/venues/',headers=headers).json()
    assert client.post('/venues/',headers=headers,json=data).status_code == 422
    assert client.put(f'/venues/{venue.venue_id}',headers=headers,json=data).status_code == 422
    assert client.get('/venues/',headers=headers).json() == before


@pytest.mark.parametrize('extra',[{'venue_id':999},{'Venue_name':'Wrong key'},{'capacity_override':40}])
def test_client_identity_and_unknown_venue_fields_are_forbidden(deletion_setup,extra):
    client,_,headers,*_ = deletion_setup
    assert client.post('/venues/',headers=headers,json={**venue_data(),**extra}).status_code == 422


def test_case_insensitive_duplicate_names_and_capacity_floor(deletion_setup):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    assert client.post('/venues/',headers=headers,json={**venue_data(),'venue_name':'  UNUSED VENUE '}).status_code == 409
    other = client.post('/venues/',headers=headers,json=venue_data()).json()
    assert client.put(f"/venues/{other['venue_id']}",headers=headers,json={**venue_data(),'venue_name':'unused venue'}).status_code == 409
    data = dict(venue_name=venue.venue_name,address='New address',capacity=3)
    assert client.put(f'/venues/{venue.venue_id}',headers=headers,json=data).status_code == 409
    assert db.get(Venue,venue.venue_id).capacity == 100
    assert client.put(f'/venues/{venue.venue_id}',headers=headers,json={**data,'capacity':4}).status_code == 200


def test_table_create_and_edit_preserve_composite_identity_and_capacity(deletion_setup):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    path=f'/venues/{venue.venue_id}/tables'
    created=client.post(path,headers=headers,json=dict(table_no=2,section=3,seats=96))
    assert created.status_code == 201,created.text
    assert created.json() == dict(venue_id=venue.venue_id,table_no=2,section=3,seats=96)
    assert client.post(path,headers=headers,json=dict(table_no=3,section=1,seats=1)).status_code == 409
    assert client.post(path,headers=headers,json=dict(table_no=2,section=1,seats=1)).status_code == 409
    changed=client.put(path+'/2',headers=headers,json=dict(section=4,seats=95))
    assert changed.status_code == 200
    assert changed.json() == dict(venue_id=venue.venue_id,table_no=2,section=4,seats=95)
    db.expire_all()
    assert db.get(VenueTable,(venue.venue_id,2)).seats == 95
    assert changed.json() in client.get(path,headers=headers).json()
    assert client.put(path+'/2',headers=headers,json=dict(section=4,seats=97)).status_code == 409
    assert db.get(VenueTable,(venue.venue_id,2)).seats == 95


@pytest.mark.parametrize('field',['table_no','section','seats'])
@pytest.mark.parametrize('value',[0,-1,True,'1',1.5,None,2147483648])
def test_table_fields_are_strict_positive_sql_ints(deletion_setup,field,value):
    client,_,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    path=f'/venues/{venue.venue_id}/tables'
    data={**dict(table_no=2,section=1,seats=4),field:value}
    assert client.post(path,headers=headers,json=data).status_code == 422
    if field != 'table_no':
        assert client.put(path+'/1',headers=headers,json={key:value for key,value in data.items() if key != 'table_no'}).status_code == 422


def test_table_number_is_unique_only_within_venue_and_cannot_be_changed_on_edit(deletion_setup):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    other=Venue(venue_name='Other',address='Other address',capacity=10)
    db.add(other);db.commit()
    other_path=f'/venues/{other.venue_id}/tables'
    assert client.post(other_path,headers=headers,json=dict(table_no=1,section=2,seats=8)).status_code == 201
    path=f'/venues/{venue.venue_id}/tables/1'
    assert client.put(path,headers=headers,json=dict(table_no=99,section=1,seats=5)).status_code == 422
    assert client.put(path,headers=headers,json=dict(venue_id=other.venue_id,section=1,seats=5)).status_code == 422
    assert client.put(path,headers=headers,json=dict(section=3,seats=5)).status_code == 200
    assert db.get(VenueTable,(other.venue_id,1)).seats == 8


@pytest.mark.parametrize('status',[0,1,None])
def test_table_reduction_protects_all_saved_reservations_even_cancelled(deletion_setup,status):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    db.add(Reservation(venue_id=venue.venue_id,table_no=1,party_size=3,status=status));db.commit()
    path=f'/venues/{venue.venue_id}/tables/1'
    response=client.put(path,headers=headers,json=dict(section=2,seats=2))
    assert response.status_code == 409 and 'reservation' in response.json()['detail']
    assert db.get(VenueTable,(venue.venue_id,1)).section == 1
    assert client.put(path,headers=headers,json=dict(section=2,seats=3)).status_code == 200
    assert db.scalar(select(Reservation)).party_size == 3


def test_unknown_reservation_size_blocks_reduction_but_not_section_edit(deletion_setup):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    db.add(Reservation(venue_id=venue.venue_id,table_no=1,party_size=None));db.commit()
    path=f'/venues/{venue.venue_id}/tables/1'
    assert client.put(path,headers=headers,json=dict(section=2,seats=3)).status_code == 409
    assert client.put(path,headers=headers,json=dict(section=2,seats=4)).status_code == 200


def test_reservations_at_another_venue_do_not_block_table_edit(deletion_setup):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    other=Venue(venue_name='Other',capacity=20);db.add(other);db.flush()
    db.add(VenueTable(venue_id=other.venue_id,table_no=1,seats=10,section=1));db.flush()
    db.add(Reservation(venue_id=other.venue_id,table_no=1,party_size=10));db.commit()
    assert client.put(f'/venues/{venue.venue_id}/tables/1',headers=headers,json=dict(section=2,seats=2)).status_code == 200


def test_missing_venues_and_tables_return_404(deletion_setup):
    client,_,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    assert client.get('/venues/9999',headers=headers).status_code == 404
    assert client.get('/venues/9999/tables',headers=headers).status_code == 404
    assert client.put('/venues/9999',headers=headers,json=venue_data()).status_code == 404
    assert client.post('/venues/9999/tables',headers=headers,json=dict(table_no=2,section=1,seats=1)).status_code == 404
    assert client.put(f'/venues/{venue.venue_id}/tables/9999',headers=headers,json=dict(section=1,seats=1)).status_code == 404


@pytest.mark.parametrize('role',['promoter','door_staff'])
def test_writes_require_manager_and_existing_read_permissions_remain(deletion_setup,role):
    client,_,_,_,_,_,_,_,venue,_,add_user = deletion_setup
    person=add_user(role);headers=bearer(sign_in(client,person).json()['access_token'])
    path=f'/venues/{venue.venue_id}'
    for url,method,data in [('/venues/','post',venue_data()),(path,'put',venue_data()),
                            (path+'/tables','post',dict(table_no=2,section=1,seats=4)),
                            (path+'/tables/1','put',dict(section=1,seats=4))]:
        assert getattr(client,method)(url,headers=headers,json=data).status_code == 403
        assert getattr(client,method)(url,json=data).status_code in (401,403)
    assert client.get('/venues/',headers=headers).status_code == (200 if role == 'promoter' else 403)
    assert client.get(path+'/tables',headers=headers).status_code == (200 if role == 'promoter' else 403)


@pytest.mark.parametrize('operation',['new_venue','edit_venue','new_table','edit_table'])
@pytest.mark.parametrize('failure',[SQLAlchemyError,IntegrityError])
def test_failed_save_rolls_back_without_partial_updates(deletion_setup,operation,failure,monkeypatch):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    path=f'/venues/{venue.venue_id}'
    before=client.get('/venues/',headers=headers).json()
    tables=client.get(path+'/tables',headers=headers).json()
    def fail():
        if failure is IntegrityError: raise IntegrityError('write',{},Exception('test conflict'))
        raise SQLAlchemyError('test failure')
    monkeypatch.setattr(db,'commit',fail)
    url,method,data = {
        'new_venue':('/venues/','post',venue_data()),
        'edit_venue':(path,'put',venue_data()),
        'new_table':(path+'/tables','post',dict(table_no=2,section=1,seats=4)),
        'edit_table':(path+'/tables/1','put',dict(section=2,seats=6)),
    }[operation]
    assert getattr(client,method)(url,headers=headers,json=data).status_code == (409 if failure is IntegrityError else 500)
    assert client.get('/venues/',headers=headers).json() == before
    assert client.get(path+'/tables',headers=headers).json() == tables


def test_legacy_unknowns_are_readable_without_fabricated_capacity_and_can_be_repaired(deletion_setup):
    client,db,headers,_,_,_,_,_,venue,_,_ = deletion_setup
    venue.capacity=None
    table=db.get(VenueTable,(venue.venue_id,1));table.section=None;table.seats=None;db.commit()
    assert client.get(f'/venues/{venue.venue_id}',headers=headers).json()['capacity'] is None
    assert client.get(f'/venues/{venue.venue_id}/tables',headers=headers).json()[0]['seats'] is None
    assert client.post(f'/venues/{venue.venue_id}/tables',headers=headers,json=dict(table_no=2,section=1,seats=1)).status_code == 409
    # Known capacity is needed for repairs; unknown sibling tables never count as zero.
    venue.capacity=10;db.commit()
    assert client.put(f'/venues/{venue.venue_id}/tables/1',headers=headers,json=dict(section=1,seats=4)).status_code == 200
