"""Check-in uses real auth, active-event validation and persisted attendance."""
from datetime import datetime

import pytest
from sqlalchemy import select, func

from test_auth import setup, password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup, create_entry
from models import Venue, Event, Attendance, Conversion, Guestlist


def test_active_event_options_include_only_operational_labels_for_manager_and_door(registration_setup):
    client, db, headers, _, events, _, _, _ = registration_setup
    venue = Venue(venue_name='Door Test Venue', address='Private address', capacity=300)
    db.add(venue); db.flush()
    events[0].Venue_id = venue.venue_id
    events[1].status = 1
    db.commit()
    for role in ('manager', 'door'):
        response = client.get('/guestlist/check-in/events', headers=headers[role])
        assert response.status_code == 200
        assert response.json() == [dict(Event_id=events[0].Event_id, Event_name='Friday Test',
            Event_date='2026-12-18', Venue_id=venue.venue_id, Venue_name='Door Test Venue', status=2)]
    assert client.get('/guestlist/check-in/events', headers=headers['promoter1']).status_code == 403
    assert client.get('/guestlist/check-in/events').status_code in (401,403)
    # Door staff do not gain access to the general venue-management API.
    assert client.get('/venues/', headers=headers['door']).status_code == 403


def test_no_active_events_returns_an_empty_list(registration_setup):
    client, db, headers, _, events, _, _, _ = registration_setup
    for event in events:
        event.status = 1
    db.commit()
    assert client.get('/guestlist/check-in/events', headers=headers['door']).json() == []


@pytest.mark.parametrize('role', ['manager','door'])
def test_arrival_time_and_group_size_reload_on_guestlists_and_credit_survives_cancellation(registration_setup, role):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    path = f"/guestlist/{saved['entry_id']}"
    before = client.get(path, headers=headers[role]).json()
    assert before['attendance_id'] is None and before['group_size'] is None and before['check_in_time'] is None
    result = client.post(path + '/arrive', headers=headers[role], json={'group_size':3})
    assert result.status_code == 201
    actual = result.json()
    datetime.fromisoformat(actual['check_in_time'])
    for list_path in ('/guestlist/', f"/events/{saved['event_id']}/guestlist"):
        entry = client.get(list_path, headers=headers[role]).json()[0]
        assert entry['arrived'] is True
        assert entry['attendance_id'] == actual['attendance_id']
        assert entry['group_size'] == 3
        assert entry['check_in_time'] == actual['check_in_time']
    assert client.post(path + '/arrive', headers=headers[role], json={'group_size':2}).status_code == 409
    edit = dict(event_id=saved['event_id'], promoter_id=saved['promoter_id'], status=0)
    changed = client.put(path, headers=headers['manager'], json=edit)
    assert changed.status_code == 200
    assert changed.json()['arrived'] is True and changed.json()['group_size'] == 3
    assert changed.json()['check_in_time'] == actual['check_in_time']
    assert client.delete(path, headers=headers['manager']).status_code == 409
    db.expire_all()
    assert db.scalar(select(func.count()).select_from(Attendance)) == 1
    assert db.scalar(select(func.count()).select_from(Conversion)) == 1
    assert db.get(Guestlist,saved['entry_id']).status == 0


@pytest.mark.parametrize('status', [0,1,3,None,9])
def test_backend_rechecks_event_status_before_saving_any_attendance(registration_setup, status):
    client, db, headers, _, events, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    # Simulate the event becoming inactive after a door-staff screen loaded it.
    assert any(event['Event_id'] == events[0].Event_id for event in client.get('/guestlist/check-in/events',headers=headers['door']).json())
    events[0].status = status; db.commit()
    response = client.post(f"/guestlist/{saved['entry_id']}/arrive",headers=headers['door'],json={'group_size':2})
    assert response.status_code == 409
    assert 'Active' in response.json()['detail']
    assert db.scalar(select(func.count()).select_from(Attendance)) == 0
    assert db.scalar(select(func.count()).select_from(Conversion)) == 0


@pytest.mark.parametrize('size', [0,-1,1.5,True,'2',None,2147483648])
def test_invalid_group_sizes_never_create_attendance(registration_setup, size):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    assert client.post(f"/guestlist/{saved['entry_id']}/arrive",headers=headers['door'],json={'group_size':size}).status_code == 422
    assert db.scalar(select(func.count()).select_from(Attendance)) == 0


def test_client_cannot_supply_its_own_arrival_time_or_guest_identity(registration_setup):
    client, _, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    assert client.post(f"/guestlist/{saved['entry_id']}/arrive",headers=headers['door'],
        json={'group_size':1,'check_in_time':'2000-01-01T00:00:00','person_id':999}).status_code == 422


def test_legacy_direct_attendance_details_are_available_without_conversion(registration_setup):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    when = datetime(2026,12,13,22,15)
    attendance = Attendance(person_id=saved['person_id'],event_id=saved['event_id'],group_size=4,check_in_time=when)
    db.add(attendance);db.commit()
    entry = client.get(f"/guestlist/{saved['entry_id']}",headers=headers['door']).json()
    assert entry['arrived'] is True and entry['attendance_id'] == attendance.attendance_id
    assert entry['group_size'] == 4 and entry['check_in_time'] == when.isoformat()
    assert db.scalar(select(func.count()).select_from(Conversion)) == 0


def test_unknown_legacy_attendance_details_remain_null(registration_setup):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    db.add(Attendance(person_id=saved['person_id'],event_id=saved['event_id']))
    db.commit()
    entry = client.get(f"/guestlist/{saved['entry_id']}",headers=headers['door']).json()
    assert entry['arrived'] is True
    assert entry['group_size'] is None and entry['check_in_time'] is None


def test_explicit_conversion_supplies_details_when_legacy_person_link_is_missing(registration_setup):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    attendance = Attendance(group_size=2,check_in_time=datetime(2026,12,13,23))
    db.add(attendance);db.flush()
    db.add(Conversion(entry_id=saved['entry_id'],attendance_id=attendance.attendance_id));db.commit()
    entry = client.get(f"/guestlist/{saved['entry_id']}",headers=headers['door']).json()
    assert entry['arrived'] is True and entry['group_size'] == 2
    assert entry['attendance_id'] == attendance.attendance_id
