"""Deletion uses real HTTP, auth, SQL and foreign keys in an isolated database."""
from datetime import date, datetime

import pytest
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError, IntegrityError

from test_auth import setup, password_hash, sign_in, bearer
from database import Base
from models import (Person, Guest, Promoter, Staff, Admin, DoorStaff, UserAccount,
                    Venue, VenueTable, Event, Guestlist, Attendance, Reservation)


@pytest.fixture
def deletion_setup(setup):
    client, db, add_user = setup
    Base.metadata.create_all(db.bind)
    manager = add_user()
    headers = bearer(sign_in(client, manager).json()['access_token'])
    venue = Venue(venue_name='Unused venue', capacity=100)
    db.add(venue)
    guest_person = Person(fname='Unused', lname='Guest', phone='4035550100')
    db.add(guest_person); db.flush()
    guest = Guest(person_id=guest_person.person_id, booker_id=100)
    db.add(guest)
    promoter_person = add_user('promoter')
    promoter = db.scalar(select(Promoter).where(Promoter.person_id == promoter_person.person_id))
    staff_person = add_user('door_staff')
    member = db.scalar(select(Staff).where(Staff.person_id == staff_person.person_id))
    event = Event(Event_name='Unused event')
    db.add(event); db.flush()
    table = VenueTable(venue_id=venue.venue_id, table_no=1, seats=4, section=1)
    db.add(table); db.commit()
    targets = {'event': (f'/events/{event.Event_id}', Event, event.Event_id),
               'guest': (f'/guests/{guest.person_id}', Guest, guest.person_id),
               'promoter': (f'/promoters/{promoter.promoter_id}', Promoter, promoter.promoter_id),
               'staff': (f'/staff/{member.staff_id}', Staff, member.staff_id),
               'venue': (f'/venues/{venue.venue_id}', Venue, venue.venue_id),
               'table': (f'/venues/{venue.venue_id}/tables/1', VenueTable, (venue.venue_id, 1))}
    return client, db, headers, manager, targets, guest, promoter, member, venue, event, add_user


@pytest.mark.parametrize('kind', ['event','guest','promoter','staff','venue','table'])
def test_deletes_unused_record_and_second_delete_is_404(deletion_setup, kind):
    client, db, headers, _, targets, _, _, _, venue, _, _ = deletion_setup
    if kind == 'venue':
        assert client.delete(targets['table'][0], headers=headers).status_code == 200
    path, model, identity = targets[kind]
    response = client.delete(path, headers=headers)
    assert response.status_code == 200, response.text
    db.expire_all()
    assert db.get(model, identity) is None
    assert client.delete(path, headers=headers).status_code == 404


@pytest.mark.parametrize('kind', ['event','guest','promoter','staff','venue','table'])
@pytest.mark.parametrize('role', ['promoter','door_staff'])
def test_manager_only_deletion_and_missing_ids_do_not_bypass_permissions(deletion_setup, kind, role):
    client, db, _, _, targets, *rest = deletion_setup
    person = rest[-1](role)
    headers = bearer(sign_in(client, person).json()['access_token'])
    path, model, identity = targets[kind]
    assert client.delete(path, headers=headers).status_code == 403
    assert db.get(model, identity) is not None
    assert client.delete(path).status_code in (401,403)


@pytest.mark.parametrize('kind', ['event','guest','promoter','staff','venue','table'])
@pytest.mark.parametrize('failure', [SQLAlchemyError, IntegrityError])
def test_failed_commit_rolls_back_every_part_of_deletion(deletion_setup, kind, failure, monkeypatch):
    client, db, headers, _, targets, guest, _, _, _, _, _ = deletion_setup
    if kind == 'venue':
        assert client.delete(targets['table'][0], headers=headers).status_code == 200
    path, model, identity = targets[kind]
    def fail():
        if failure is IntegrityError:
            raise IntegrityError('delete', {}, Exception('concurrent dependency'))
        raise SQLAlchemyError('test-only failure')
    monkeypatch.setattr(db, 'commit', fail)
    response = client.delete(path, headers=headers)
    assert response.status_code == (409 if failure is IntegrityError else 500)
    assert db.get(model, identity) is not None
    if kind == 'guest': assert db.get(Person, guest.person_id) is not None
    if kind == 'staff': assert db.get(DoorStaff, identity) is not None


@pytest.mark.parametrize('status', [0,1])
def test_registrations_block_guest_promoter_and_event_deletion_even_cancelled(deletion_setup, status):
    client, db, headers, _, targets, guest, promoter, _, _, event, _ = deletion_setup
    db.add(Guestlist(person_id=guest.person_id, promoter_id=promoter.promoter_id, event_id=event.Event_id, status=status))
    db.commit()
    for kind in ('guest','promoter','event'):
        path, model, identity = targets[kind]
        assert client.delete(path, headers=headers).status_code == 409
        assert db.get(model, identity) is not None


def test_legacy_direct_attendance_blocks_guest_and_event(deletion_setup):
    client, db, headers, _, targets, guest, _, _, _, event, _ = deletion_setup
    db.add(Attendance(person_id=guest.person_id, event_id=event.Event_id, group_size=3, check_in_time=datetime.now()))
    db.commit()
    for kind in ('guest','event'):
        assert client.delete(targets[kind][0], headers=headers).status_code == 409


def test_reservations_block_all_referenced_records_and_use_composite_table_identity(deletion_setup):
    client, db, headers, _, targets, guest, promoter, _, venue, event, _ = deletion_setup
    other = Venue(venue_name='Other venue', capacity=50)
    db.add(other); db.flush()
    db.add(VenueTable(venue_id=other.venue_id, table_no=1, seats=2, section=2)); db.flush()
    booking = Reservation(venue_id=venue.venue_id, table_no=1, event_id=event.Event_id,
                          guest_bid=guest.booker_id, promoter_bid=promoter.promoter_id, status=0)
    db.add(booking); db.commit()
    for kind in ('guest','promoter','event','venue','table'):
        response = client.delete(targets[kind][0], headers=headers)
        assert response.status_code == 409, (kind,response.text)
    assert client.delete(f'/venues/{other.venue_id}/tables/1', headers=headers).status_code == 200
    assert db.get(VenueTable, (venue.venue_id,1)) is not None
    assert db.get(Reservation, booking.reservation_id) is not None


def test_unused_guest_contact_removed_and_phone_can_be_reused(deletion_setup):
    client, db, headers, _, targets, guest, *_ = deletion_setup
    person_id = guest.person_id
    assert client.delete(targets['guest'][0], headers=headers).status_code == 200
    assert db.get(Person, person_id) is None
    created = client.post('/guests/', headers=headers, json={'fname':'New','lname':'Guest','phone':'4035550100'})
    assert created.status_code == 201, created.text


@pytest.mark.parametrize('shared', ['staff','promoter','account'])
def test_guest_deletion_preserves_shared_person_roles_and_account(deletion_setup, shared):
    client, db, headers, _, targets, guest, *_ = deletion_setup
    person_id = guest.person_id
    if shared == 'staff': db.add(Staff(person_id=person_id))
    elif shared == 'promoter': db.add(Promoter(person_id=person_id))
    else: db.add(UserAccount(person_id=person_id, password_hash='retained', is_active=True))
    db.commit()
    assert client.delete(targets['guest'][0], headers=headers).status_code == 200
    assert db.get(Person, person_id) is not None
    model = {'staff':Staff,'promoter':Promoter,'account':UserAccount}[shared]
    assert db.scalar(select(model).where(model.person_id == person_id)) is not None


@pytest.mark.parametrize('kind', ['staff','promoter'])
def test_role_deletion_preserves_other_role_and_account_and_updates_existing_token(deletion_setup, kind):
    client, db, headers, _, targets, _, promoter, member, _, _, _ = deletion_setup
    profile = member if kind == 'staff' else promoter
    person_id = profile.person_id
    person = db.get(Person,person_id)
    own_token = bearer(sign_in(client,person).json()['access_token'])
    if kind == 'staff': db.add(Promoter(person_id=person_id))
    else:
        staff = Staff(person_id=person_id); db.add(staff); db.flush()
        db.add(DoorStaff(staff_id=staff.staff_id))
    db.commit()
    assert client.delete(targets[kind][0], headers=headers).status_code == 200
    assert db.get(Person,person_id) is not None
    assert db.get(UserAccount,person_id).is_active
    expected = ['promoter'] if kind == 'staff' else ['door_staff']
    assert client.get('/auth/me',headers=own_token).json()['roles'] == expected
    assert sign_in(client,person).json()['roles'] == expected


def test_roleless_account_is_preserved_but_cannot_sign_in(deletion_setup):
    client, db, headers, _, targets, _, promoter, *_ = deletion_setup
    person = db.get(Person,promoter.person_id)
    assert client.delete(targets['promoter'][0],headers=headers).status_code == 200
    assert db.get(UserAccount,person.person_id) is not None
    assert sign_in(client,person).status_code == 403


def test_cannot_delete_self_or_staff_assigned_to_events(deletion_setup):
    client, db, headers, manager, targets, _, _, member, _, event, _ = deletion_setup
    own = db.scalar(select(Staff).where(Staff.person_id == manager.person_id))
    assert client.delete(f'/staff/{own.staff_id}',headers=headers).status_code == 409
    db.add(Admin(staff_id=member.staff_id,admin_level=1)); db.flush()
    event.Staff_id = member.staff_id; db.commit()
    assert client.delete(targets['staff'][0],headers=headers).status_code == 409
    assert db.get(DoorStaff,member.staff_id) is not None and db.get(Admin,member.staff_id) is not None


@pytest.mark.parametrize('dependency', ['event','staff','table'])
def test_venue_link_protection(deletion_setup, dependency):
    client, db, headers, _, targets, _, _, member, venue, event, _ = deletion_setup
    if dependency != 'table':
        assert client.delete(targets['table'][0],headers=headers).status_code == 200
    if dependency == 'event': event.Venue_id = venue.venue_id
    if dependency == 'staff': member.venue_id = venue.venue_id
    db.commit()
    assert client.delete(targets['venue'][0],headers=headers).status_code == 409


def test_real_staff_and_table_reads_are_manager_protected_and_nullable_safe(deletion_setup):
    client, db, headers, _, _, _, _, member, venue, _, add_user = deletion_setup
    db.add(Admin(staff_id=member.staff_id,admin_level=1)); db.commit()
    rows = client.get('/staff/',headers=headers)
    assert rows.status_code == 200
    saved = next(row for row in rows.json() if row['staff_id'] == member.staff_id)
    assert saved['roles'] == ['manager','door_staff'] and saved['hire_date'] is None
    assert 'password_hash' not in saved and 'Pass_hash' not in saved
    assert len(client.get(f'/venues/{venue.venue_id}/tables',headers=headers).json()) == 1
    promoter = add_user('promoter')
    assert client.get('/staff/',headers=bearer(sign_in(client,promoter).json()['access_token'])).status_code == 403
