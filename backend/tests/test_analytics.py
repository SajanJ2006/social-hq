"""Promoter analytics read actual registration/attendance tables with real auth."""
from datetime import date, datetime

import pytest
from sqlalchemy import func, select, delete

from test_auth import setup, password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup, create_entry
from models import Person, Promoter, Guest, Guestlist, Attendance, Conversion, Staff, DoorStaff


@pytest.fixture
def performance_setup(registration_setup):
    client, db, headers, ids, events, default, guest_data, people = registration_setup
    people['promoter1'].fname, people['promoter1'].lname = 'Alice', 'Alpha'
    people['promoter2'].fname, people['promoter2'].lname = 'Bob', 'Beta'
    db.get(Promoter,ids['promoter1']).alias = 'Alpha'
    db.get(Promoter,ids['promoter2']).alias = 'Beta'
    zero = Promoter(alias='No Bookings')
    db.add(zero); db.commit()
    entries = []
    for index, (role,event_index,status,group_size) in enumerate([
        ('promoter1',0,1,3), ('promoter1',0,1,None), ('promoter1',1,0,None),
        ('promoter1',1,1,2), ('promoter2',0,1,4),
    ]):
        data = {**default, 'guest': {'fname':'Guest','lname':str(index),'phone':f'403555010{index}'},
                'promoter_id':ids[role], 'status':status}
        entry = create_entry(registration_setup,role,data,event_index)
        entries.append(entry)
        if group_size:
            assert client.post(f"/guestlist/{entry['entry_id']}/arrive",headers=headers['door'],json={'group_size':group_size}).status_code == 201
    # Cancellation after arrival retains the real attendance and promoter credit.
    arrived = entries[3]
    assert client.put(f"/guestlist/{arrived['entry_id']}",headers=headers['promoter1'],json={
        'event_id':arrived['event_id'],'promoter_id':arrived['promoter_id'],'status':0}).status_code == 200
    return registration_setup, entries, zero.promoter_id


def test_roster_counts_real_arrivals_cancellations_and_people_and_retains_zero_promoters(performance_setup):
    context, _, zero_id = performance_setup
    client, _, headers, ids, _, _, _, _ = context
    response = client.get('/analytics/promoters',headers=headers['manager'])
    assert response.status_code == 200, response.text
    rows = response.json()
    assert [row['promoter_id'] for row in rows] == [ids['promoter1'],ids['promoter2'],zero_id]
    first, second, zero = rows
    assert first['name'] == 'Alice Alpha' and first['alias'] == 'Alpha'
    assert (first['registrations'],first['arrivals'],first['attendance'],first['conversion_rate']) == (3,2,5,66.7)
    assert (second['registrations'],second['arrivals'],second['attendance'],second['conversion_rate']) == (1,1,4,100.0)
    assert (zero['registrations'],zero['arrivals'],zero['attendance'],zero['conversion_rate']) == (0,0,0,0.0)
    assert zero['name'] == 'No Bookings' and zero['email'] is None and zero['person_id'] is None
    assert not {'guest_name','notes','birthday','password_hash'} & first.keys()


def test_profile_provides_actual_event_history_with_exact_event_field_names(performance_setup):
    context, _, zero_id = performance_setup
    client, _, headers, ids, events, _, _, _ = context
    profile = client.get(f"/analytics/promoters/{ids['promoter1']}",headers=headers['manager'])
    assert profile.status_code == 200
    data = profile.json()
    assert [event['Event_id'] for event in data['events']] == [events[1].Event_id,events[0].Event_id]
    assert data['events'][0] == dict(Event_id=events[1].Event_id,Event_name='Saturday Test',Event_date='2026-12-19',
        registrations=1,arrivals=1,attendance=2,conversion_rate=100.0)
    assert data['events'][1]['registrations'] == 2 and data['events'][1]['arrivals'] == 1
    assert data['events'][1]['attendance'] == 3 and data['events'][1]['conversion_rate'] == 50.0
    assert client.get(f'/analytics/promoters/{zero_id}',headers=headers['manager']).json()['events'] == []
    assert client.get('/analytics/promoters/9999',headers=headers['manager']).status_code == 404


def test_promoter_can_read_only_own_performance_without_peer_rank_or_contacts(performance_setup):
    context, _, _ = performance_setup
    client, _, headers, ids, _, _, _, people = context
    mine = client.get('/analytics/promoters/me',headers=headers['promoter1'])
    assert mine.status_code == 200
    assert mine.json()['promoter_id'] == ids['promoter1']
    assert mine.json()['arrivals'] == 2
    assert 'rank' not in mine.json()
    assert 'Bob Beta' not in mine.text and people['promoter2'].email not in mine.text
    assert client.get(f"/analytics/promoters/{ids['promoter1']}",headers=headers['promoter1']).status_code == 200
    assert client.get(f"/analytics/promoters/{ids['promoter2']}",headers=headers['promoter1']).status_code == 403
    assert client.get('/analytics/promoters',headers=headers['promoter1']).status_code == 403
    assert client.get('/analytics/overview',headers=headers['promoter1']).status_code == 200


def test_operational_door_role_does_not_grant_peer_analytics(registration_setup):
    client, db, headers, ids, _, _, _, people = registration_setup
    staff = Staff(person_id=people['promoter1'].person_id); db.add(staff);db.flush()
    db.add(DoorStaff(staff_id=staff.staff_id));db.commit()
    assert client.get('/analytics/promoters',headers=headers['promoter1']).status_code == 403
    assert client.get(f"/analytics/promoters/{ids['promoter2']}",headers=headers['promoter1']).status_code == 403
    assert client.get('/analytics/promoters/me',headers=headers['promoter1']).status_code == 200
    for path in ('/analytics/promoters','/analytics/promoters/me',f"/analytics/promoters/{ids['promoter1']}",'/analytics/overview'):
        assert client.get(path,headers=headers['door']).status_code == 403
        assert client.get(path).status_code in (401,403)


def test_multiple_conversion_links_do_not_multiply_counts_or_group_sizes(performance_setup):
    context, entries, _ = performance_setup
    client, db, headers, ids, _, _, _, _ = context
    first = entries[0]
    extra = Attendance(person_id=first['person_id'],event_id=first['event_id'],group_size=99,check_in_time=datetime.now())
    db.add(extra);db.flush()
    db.add(Conversion(entry_id=first['entry_id'],attendance_id=extra.attendance_id));db.commit()
    row = client.get(f"/analytics/promoters/{ids['promoter1']}",headers=headers['manager']).json()
    assert (row['registrations'],row['arrivals'],row['attendance']) == (3,2,5)
    operational = client.get(f"/guestlist/{first['entry_id']}",headers=headers['manager']).json()
    assert operational['group_size'] == 3


def test_direct_legacy_attendance_matches_operational_guestlist_rules(performance_setup):
    context, entries, _ = performance_setup
    client, db, headers, ids, _, _, _, _ = context
    pending = entries[1]
    db.add(Attendance(person_id=pending['person_id'],event_id=pending['event_id'],group_size=7,check_in_time=datetime.now()))
    db.commit()
    row = client.get('/analytics/promoters/me',headers=headers['promoter1']).json()
    assert (row['registrations'],row['arrivals'],row['attendance'],row['conversion_rate']) == (3,3,12,100.0)
    assert client.get(f"/guestlist/{pending['entry_id']}",headers=headers['manager']).json()['arrived'] is True


def test_unknown_party_size_is_unavailable_rather_than_fabricated(performance_setup):
    context, entries, _ = performance_setup
    client, db, headers, ids, _, _, _, _ = context
    pending = entries[1]
    db.add(Attendance(person_id=pending['person_id'],event_id=pending['event_id'],check_in_time=datetime.now()))
    db.commit()
    row = client.get(f"/analytics/promoters/{ids['promoter1']}",headers=headers['manager']).json()
    assert row['arrivals'] == 3 and row['attendance'] is None and row['conversion_rate'] == 100.0
    assert row['events'][1]['attendance'] is None
    assert row['events'][0]['attendance'] == 2


def test_same_guest_in_two_events_and_equal_party_sizes_are_counted_separately(performance_setup):
    context, entries, _ = performance_setup
    client, _, headers, ids, events, _, _, _ = context
    result = client.post(f'/events/{events[1].Event_id}/guestlist',headers=headers['promoter1'],json={
        'person_id':entries[0]['person_id'],'promoter_id':ids['promoter1']})
    assert result.status_code == 201
    assert client.post(f"/guestlist/{result.json()['entry_id']}/arrive",headers=headers['door'],json={'group_size':3}).status_code == 201
    row = client.get('/analytics/promoters/me',headers=headers['promoter1']).json()
    assert (row['registrations'],row['arrivals'],row['attendance'],row['conversion_rate']) == (4,3,8,75.0)


def test_new_check_in_changes_results_on_next_read_without_mock_or_stored_procedure(performance_setup):
    context, entries, _ = performance_setup
    client, _, headers, _, _, _, _, _ = context
    first = client.get('/analytics/promoters/me',headers=headers['promoter1']).json()
    assert first['arrivals'] == 2
    assert client.post(f"/guestlist/{entries[1]['entry_id']}/arrive",headers=headers['door'],json={'group_size':6}).status_code == 201
    second = client.get('/analytics/promoters/me',headers=headers['promoter1']).json()
    assert second['arrivals'] == 3 and second['attendance'] == 11


def test_overview_counts_real_eligible_registrations_and_arrivals(performance_setup):
    context, _, _ = performance_setup
    client, _, headers, _, _, _, _, _ = context
    result = client.get('/analytics/overview',headers=headers['manager'])
    assert result.status_code == 200
    assert result.json() == dict(total_guests=5,total_promoters=3,total_venues=0,total_events=2,
        total_check_ins=3,total_registrations=4,total_arrivals=3,total_upcoming_events=0)


def test_empty_directory_and_stable_ties_do_not_invent_performance(registration_setup):
    client, db, headers, ids, _, _, _, _ = registration_setup
    rows = client.get('/analytics/promoters',headers=headers['manager']).json()
    assert [row['promoter_id'] for row in rows] == sorted(ids[key] for key in ('promoter1','promoter2'))
    assert all(row['arrivals'] == 0 and row['attendance'] == 0 for row in rows)
    db.execute(delete(Promoter));db.commit()
    assert client.get('/analytics/promoters',headers=headers['manager']).json() == []


def test_legacy_unset_event_date_is_readable_in_history(performance_setup):
    context, _, _ = performance_setup
    client, db, headers, ids, events, _, _, _ = context
    events[1].Event_date = None;db.commit()
    history = client.get(f"/analytics/promoters/{ids['promoter1']}",headers=headers['manager']).json()['events']
    assert history[-1]['Event_id'] == events[1].Event_id and history[-1]['Event_date'] is None


def test_half_percent_rounding_uses_one_decimal_place(performance_setup):
    context, _, _ = performance_setup
    client, db, headers, ids, events, _, _, _ = context
    for number in range(15):
        guest = Guest(person=Person(fname='Extra',lname=str(number),phone=f'40355502{number:02}'))
        db.add(guest);db.flush()
        db.add(Guestlist(person_id=guest.person_id,event_id=events[0].Event_id,promoter_id=ids['promoter2'],date_added=date.today(),status=1))
    db.commit()
    row = client.get('/analytics/promoters/me',headers=headers['promoter2']).json()
    assert row['registrations'] == 16 and row['arrivals'] == 1 and row['conversion_rate'] == 6.3


def test_existing_promoter_writes_require_manager_access(registration_setup):
    client, db, headers, ids, _, _, _, people = registration_setup
    before = db.get(Promoter,ids['promoter1']).alias
    assert client.put(f"/promoters/{ids['promoter1']}",headers=headers['promoter1'],json={'alias':'Forged'}).status_code == 403
    assert client.post('/promoters/',headers=headers['promoter1'],json={'person_id':people['promoter1'].person_id,'alias':'Forged'}).status_code == 403
    assert client.put(f"/promoters/{ids['promoter1']}",json={'alias':'Forged'}).status_code in (401,403)
    db.expire_all()
    assert db.get(Promoter,ids['promoter1']).alias == before


def test_blank_legacy_name_and_alias_use_an_honest_identifier(registration_setup):
    client, db, headers, ids, _, _, _, people = registration_setup
    people['promoter1'].fname = '   '; people['promoter1'].lname = None
    db.get(Promoter,ids['promoter1']).alias = '   ';db.commit()
    row = client.get('/analytics/promoters/me',headers=headers['promoter1']).json()
    assert row['name'] == f"Promoter #{ids['promoter1']}"
