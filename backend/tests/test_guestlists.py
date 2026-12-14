"""Real HTTP/ORM tests for registration permissions, persistence and arrival history."""
from datetime import date, datetime

import pytest
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from test_auth import setup, password_hash
from test_guests import guests_setup
from database import Base
from models import Person, Guest, Event, Promoter, Guestlist, Attendance, Conversion, UserAccount, Staff, DoorStaff


@pytest.fixture
def registration_setup(guests_setup):
    client, db, manager, guest_data, add_user = guests_setup
    Base.metadata.create_all(db.bind, tables=[model.__table__ for model in (Event, Guestlist, Attendance, Conversion)])
    current = db.scalar(select(Person).where(Person.phone == '4035550123'))
    current.phone = '4035550120'; db.commit()
    headers = {'manager': manager}
    promoter_ids = {}
    people = {}
    for number, role in enumerate(('promoter', 'promoter', 'door_staff'), start=1):
        person = add_user(role)
        person.phone = f'403555012{number + 4}'; db.commit()
        session = client.post('/auth/login', json={'email': person.email, 'password': 'test-password-only'}).json()
        key = f'promoter{number}' if role == 'promoter' else 'door'
        headers[key] = {'Authorization': 'Bearer ' + session['access_token']}
        promoter_ids[key] = session['promoter_id']
        people[key] = person
    events = [Event(Event_name='Friday Test', Event_date=date(2026,12,18), status=2),
              Event(Event_name='Saturday Test', Event_date=date(2026,12,19), status=2)]
    db.add_all(events); db.commit()
    data = {'guest': {'fname': 'Sarah', 'lname': 'Guest', 'phone': '4035550101'},
            'promoter_id': promoter_ids['promoter1'], 'status': 1}
    return client, db, headers, promoter_ids, events, data, guest_data, people


def create_entry(context, role='manager', data=None, event_index=0):
    client, _, headers, _, events, default, _, _ = context
    response = client.post(f'/events/{events[event_index].Event_id}/guestlist', headers=headers[role], json=data or default)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.parametrize('role', ['manager', 'promoter1'])
def test_new_guest_and_registration_persist_without_a_login_account(registration_setup, role):
    client, db, headers, _, events, _, _, _ = registration_setup
    people_before = db.scalar(select(func.count()).select_from(Person))
    accounts_before = db.scalar(select(func.count()).select_from(UserAccount))
    saved = create_entry(registration_setup, role)
    assert saved['status'] == 1 and saved['arrived'] is False
    assert saved['date_added'] == date.today().isoformat()
    assert saved['event_id'] == events[0].Event_id
    assert saved['guest_name'] == 'Sarah Guest'
    assert not {'notes', 'email', 'birthday'} & saved.keys()
    db.expire_all()
    guest = db.get(Guest, saved['person_id'])
    assert guest.person.fname == 'Sarah'
    assert guest.notes is None and guest.birthday is None and guest.person.email is None
    assert db.scalar(select(func.count()).select_from(Person)) == people_before + 1
    assert db.scalar(select(func.count()).select_from(UserAccount)) == accounts_before
    assert client.get(f"/guestlist/{saved['entry_id']}", headers=headers[role]).json() == saved
    assert client.get('/guestlist/', headers=headers[role]).json() == [saved]
    assert client.get(f"/events/{saved['event_id']}/guestlist", headers=headers[role]).json() == [saved]
    assert client.get('/guests/', headers=headers['promoter1']).status_code == 403
    assert client.put(f"/guests/{saved['person_id']}", headers=headers['promoter1'], json={}).status_code == 403


def test_exact_phone_lookup_and_confirmed_reuse_never_modify_private_profile(registration_setup):
    client, db, headers, _, events, data, guest_data, _ = registration_setup
    guest_data = {**guest_data, 'phone': data['guest']['phone'], 'notes': 'Private manager notes'}
    original = client.post('/guests/', headers=headers['manager'], json=guest_data).json()
    person_id = original['person']['person_id']
    lookup = client.post('/guestlist/guest-lookup', headers=headers['promoter1'], json={'phone': '+1 (403) 555-0101'})
    assert lookup.status_code == 200
    assert set(lookup.json()['guest']) == {'person_id', 'fname', 'lname', 'phone'}
    assert lookup.json()['guest']['fname'] == 'Jessica'
    path = f'/events/{events[0].Event_id}/guestlist'
    assert client.post(path, headers=headers['promoter1'], json=data).status_code == 409
    reused = create_entry(registration_setup, 'promoter1', {**data, 'reuse_existing_guest': True})
    assert reused['person_id'] == person_id and reused['guest_name'] == 'Jessica Smith'
    db.expire_all()
    assert db.get(Guest, person_id).notes == 'Private manager notes'
    assert db.get(Person, person_id).fname == 'Jessica'
    assert client.get(f'/guests/{person_id}', headers=headers['promoter1']).status_code == 403
    assert client.post('/guestlist/guest-lookup', headers=headers['promoter1'], json={'phone':'4035550199'}).json() == {'guest': None}


def test_existing_guest_can_register_for_another_event_without_duplication(registration_setup):
    client, db, headers, _, events, data, _, _ = registration_setup
    first = create_entry(registration_setup)
    second = create_entry(registration_setup, 'promoter1', event_index=1)
    assert first['person_id'] == second['person_id']
    assert db.scalar(select(func.count()).select_from(Guest)) == 1
    body = {'person_id': first['person_id'], 'promoter_id': first['promoter_id']}
    assert client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['manager'], json=body).status_code == 409


def test_duplicate_registration_is_blocked_even_if_cancelled_or_other_promoter(registration_setup):
    client, db, headers, ids, events, data, _, _ = registration_setup
    saved = create_entry(registration_setup)
    edit = dict(event_id=saved['event_id'], promoter_id=saved['promoter_id'], status=0)
    assert client.put(f"/guestlist/{saved['entry_id']}", headers=headers['manager'], json=edit).status_code == 200
    duplicate = client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['promoter2'],
        json={**data, 'promoter_id': ids['promoter2']})
    assert duplicate.status_code == 409
    assert db.scalar(select(func.count()).select_from(Guestlist)) == 1


def test_database_constraint_also_prevents_direct_duplicate_insertion(registration_setup):
    _, db, _, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    db.add(Guestlist(person_id=saved['person_id'], event_id=saved['event_id'], promoter_id=saved['promoter_id'], status=1))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
    assert db.scalar(select(func.count()).select_from(Guestlist)) == 1


def test_manager_sees_all_but_promoters_only_see_and_change_their_own(registration_setup):
    client, _, headers, ids, _, data, _, _ = registration_setup
    own = create_entry(registration_setup)
    other = create_entry(registration_setup, 'promoter2', {**data, 'guest': {**data['guest'], 'phone': '4035550102'}, 'promoter_id': ids['promoter2']})
    assert len(client.get('/guestlist/', headers=headers['manager']).json()) == 2
    assert client.get('/guestlist/', headers=headers['promoter1']).json() == [own]
    assert client.get(f"/events/{own['event_id']}/guestlist", headers=headers['promoter1']).json() == [own]
    assert client.get(f"/promoters/{ids['promoter1']}/guestlist", headers=headers['promoter1']).json() == [own]
    assert client.get(f"/promoters/{ids['promoter2']}/guestlist", headers=headers['promoter1']).status_code == 403
    assert client.get(f"/guestlist/{other['entry_id']}", headers=headers['promoter1']).status_code == 403
    assert client.get(f"/guestlist/{other['entry_id']}/conversion", headers=headers['promoter1']).status_code == 403
    body = dict(event_id=other['event_id'], promoter_id=other['promoter_id'], status=0)
    assert client.put(f"/guestlist/{other['entry_id']}", headers=headers['promoter1'], json=body).status_code == 403
    assert client.delete(f"/guestlist/{other['entry_id']}", headers=headers['promoter1']).status_code == 403
    assert [row['promoter_id'] for row in client.get('/guestlist/promoters', headers=headers['promoter1']).json()] == [ids['promoter1']]
    assert len(client.get('/guestlist/promoters', headers=headers['manager']).json()) == 2


def test_promoter_cannot_forge_credit_or_edit_guest_details(registration_setup):
    client, db, headers, ids, events, data, _, _ = registration_setup
    path = f'/events/{events[0].Event_id}/guestlist'
    assert client.post(path, headers=headers['promoter1'], json={**data, 'promoter_id': ids['promoter2']}).status_code == 403
    assert db.scalar(select(func.count()).select_from(Guest)) == 0
    saved = create_entry(registration_setup, 'promoter1')
    body = dict(event_id=saved['event_id'], promoter_id=ids['promoter2'], status=0)
    assert client.put(f"/guestlist/{saved['entry_id']}", headers=headers['promoter1'], json=body).status_code == 403
    body['promoter_id'] = ids['promoter1']
    assert client.put(f"/guestlist/{saved['entry_id']}", headers=headers['promoter1'], json={**body, 'person_id': 999}).status_code == 422
    assert client.put(f"/guestlist/{saved['entry_id']}", headers=headers['promoter1'], json={**body, 'fname':'Changed'}).status_code == 422
    assert client.post(path, headers=headers['promoter1'], json={**data, 'guest': {**data['guest'], 'booker_id':999}}).status_code == 422


def test_check_in_blocks_deletion_but_cancellation_preserves_actual_arrival(registration_setup):
    client, db, headers, _, events, _, _, _ = registration_setup
    saved = create_entry(registration_setup, 'promoter1')
    path = f"/guestlist/{saved['entry_id']}"
    arrived = client.post(path + '/arrive', headers=headers['door'], json={'group_size': 3})
    assert arrived.status_code == 201
    assert client.post(path + '/arrive', headers=headers['door'], json={'group_size': 1}).status_code == 409
    assert client.delete(path, headers=headers['manager']).status_code == 409
    body = dict(event_id=saved['event_id'], promoter_id=saved['promoter_id'], status=0)
    cancelled = client.put(path, headers=headers['promoter1'], json=body)
    assert cancelled.status_code == 200
    assert cancelled.json()['status'] == 0 and cancelled.json()['arrived'] is True
    assert client.delete(path, headers=headers['promoter1']).status_code == 409
    assert client.put(path, headers=headers['manager'], json={**body, 'event_id': events[1].Event_id}).status_code == 409
    assert db.scalar(select(func.count()).select_from(Attendance)) == 1
    assert db.scalar(select(func.count()).select_from(Conversion)) == 1
    assert db.get(Attendance, arrived.json()['attendance_id']).group_size == 3
    assert client.get(path + '/conversion', headers=headers['promoter1']).status_code == 200


def test_legacy_attendance_alone_also_blocks_deletion(registration_setup):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    db.add(Attendance(person_id=saved['person_id'], event_id=saved['event_id'], group_size=1, check_in_time=datetime.now()))
    db.commit()
    assert client.get(f"/guestlist/{saved['entry_id']}", headers=headers['manager']).json()['arrived'] is True
    assert client.delete(f"/guestlist/{saved['entry_id']}", headers=headers['manager']).status_code == 409


@pytest.mark.parametrize('status', [0,1])
def test_unarrived_registration_can_be_deleted_without_deleting_guest(registration_setup, status):
    client, db, headers, _, _, data, _, _ = registration_setup
    saved = create_entry(registration_setup, 'promoter1', {**data, 'status': status})
    assert client.delete(f"/guestlist/{saved['entry_id']}", headers=headers['promoter1']).status_code == 200
    assert db.get(Guest, saved['person_id']) is not None
    assert client.get('/guestlist/', headers=headers['manager']).json() == []


def test_unarrived_entry_can_move_event_and_manager_can_reassign_credit(registration_setup):
    client, _, headers, ids, events, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    body = dict(event_id=events[1].Event_id, promoter_id=ids['promoter2'], status=0)
    changed = client.put(f"/guestlist/{saved['entry_id']}", headers=headers['manager'], json=body)
    assert changed.status_code == 200
    assert changed.json()['person_id'] == saved['person_id']
    assert changed.json()['date_added'] == saved['date_added']
    assert changed.json()['event_id'] == events[1].Event_id
    assert client.get('/guestlist/', headers=headers['promoter1']).json() == []
    assert client.get('/guestlist/', headers=headers['promoter2']).json() == [changed.json()]


@pytest.mark.parametrize('status', ['1', True, None, -1, 2])
def test_status_requires_provisional_integer_codes(registration_setup, status):
    client, db, headers, _, events, data, _, _ = registration_setup
    assert client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['manager'], json={**data, 'status': status}).status_code == 422
    assert db.scalar(select(func.count()).select_from(Guest)) == 0


@pytest.mark.parametrize('body', [{}, {'guest': {'fname':'', 'lname':'Guest', 'phone':'123'}},
    {'guest': {'fname':'Sarah','lname':'Guest','phone':'4035550101'}, 'person_id':1},
    {'guest': {'fname':'Sarah','lname':'Guest','phone':'4035550101'}, 'entry_id':99}])
def test_invalid_contact_or_identity_is_rejected(registration_setup, body):
    client, _, headers, _, events, _, _, _ = registration_setup
    assert client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['manager'], json=body).status_code == 422


def test_unknown_status_is_not_silently_reinterpreted(registration_setup):
    client, db, headers, _, _, _, _, _ = registration_setup
    saved = create_entry(registration_setup)
    row = db.get(Guestlist, saved['entry_id']); row.status = 9; db.commit()
    assert client.get(f"/guestlist/{row.entry_id}", headers=headers['manager']).json()['status'] == 9
    assert client.post(f"/guestlist/{row.entry_id}/arrive", headers=headers['door'], json={'group_size':1}).status_code == 409


def test_missing_references_do_not_create_partial_guests(registration_setup):
    client, db, headers, _, events, data, _, _ = registration_setup
    assert client.post('/events/9999/guestlist', headers=headers['manager'], json=data).status_code == 404
    assert client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['manager'], json={**data,'promoter_id':9999}).status_code == 404
    assert client.get('/events/9999/guestlist', headers=headers['manager']).status_code == 404
    assert client.get('/guestlist/9999', headers=headers['manager']).status_code == 404
    assert client.delete('/guestlist/9999', headers=headers['manager']).status_code == 404
    assert db.scalar(select(func.count()).select_from(Guest)) == 0


def test_door_can_read_and_check_in_but_cannot_manage_registrations(registration_setup):
    client, _, headers, _, events, data, _, _ = registration_setup
    saved = create_entry(registration_setup)
    assert client.get('/guestlist/', headers=headers['door']).status_code == 200
    assert client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['door'], json=data).status_code == 403
    assert client.post('/guestlist/guest-lookup', headers=headers['door'], json={'phone':'4035550101'}).status_code == 403
    body = dict(event_id=saved['event_id'], promoter_id=saved['promoter_id'], status=0)
    assert client.put(f"/guestlist/{saved['entry_id']}", headers=headers['door'], json=body).status_code == 403
    assert client.delete(f"/guestlist/{saved['entry_id']}", headers=headers['door']).status_code == 403
    assert client.post(f"/guestlist/{saved['entry_id']}/arrive", headers=headers['promoter1'], json={'group_size':1}).status_code == 403
    cancelled = client.put(f"/guestlist/{saved['entry_id']}", headers=headers['manager'], json=body)
    assert cancelled.status_code == 200
    assert client.post(f"/guestlist/{saved['entry_id']}/arrive", headers=headers['door'], json={'group_size':1}).status_code == 409


def test_combined_promoter_door_roles_keep_door_permissions(registration_setup):
    client, db, headers, ids, _, data, _, people = registration_setup
    person = people['promoter1']
    staff = Staff(person_id=person.person_id); db.add(staff); db.flush()
    db.add(DoorStaff(staff_id=staff.staff_id)); db.commit()
    saved = create_entry(registration_setup, 'promoter2', {**data, 'promoter_id': ids['promoter2']})
    assert client.get(f"/guestlist/{saved['entry_id']}", headers=headers['promoter1']).status_code == 200
    assert client.post(f"/guestlist/{saved['entry_id']}/arrive", headers=headers['promoter1'], json={'group_size':1}).status_code == 201


@pytest.mark.parametrize('operation', ['create','update','delete','arrive'])
def test_failed_commit_rolls_back_every_related_record(registration_setup, monkeypatch, operation):
    client, db, headers, _, events, data, _, _ = registration_setup
    saved = None if operation == 'create' else create_entry(registration_setup)
    counts = [db.scalar(select(func.count()).select_from(model)) for model in (Person,Guest,Guestlist,Attendance,Conversion)]
    flush = db.flush
    def fail_commit():
        flush()
        raise SQLAlchemyError('simulated commit failure')
    monkeypatch.setattr(db,'commit',fail_commit)
    if operation == 'create':
        data = {**data, 'guest': {**data['guest'], 'email': 'rollback@example.com', 'birthday': '2000-01-01', 'notes': 'Must roll back'}}
        response = client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['manager'], json=data)
    elif operation == 'update':
        response = client.put(f"/guestlist/{saved['entry_id']}", headers=headers['manager'], json=dict(event_id=saved['event_id'],promoter_id=saved['promoter_id'],status=0))
    elif operation == 'delete':
        response = client.delete(f"/guestlist/{saved['entry_id']}", headers=headers['manager'])
    else:
        response = client.post(f"/guestlist/{saved['entry_id']}/arrive", headers=headers['door'], json={'group_size':1})
    assert response.status_code == 500
    assert [db.scalar(select(func.count()).select_from(model)) for model in (Person,Guest,Guestlist,Attendance,Conversion)] == counts
    if saved is not None:
        assert db.get(Guestlist,saved['entry_id']).status == 1


def test_guestlist_routes_require_authentication(registration_setup):
    client, _, _, _, events, data, _, _ = registration_setup
    for path in ('/guestlist/guest-search?q=Sarah','/guestlist/','/guestlist/promoters','/guestlist/1','/guestlist/1/conversion', f'/events/{events[0].Event_id}/guestlist', '/promoters/1/guestlist'):
        assert client.get(path).status_code in (401,403)
    assert client.post('/guestlist/guest-lookup',json={'phone':'4035550101'}).status_code in (401,403)


@pytest.mark.parametrize('role', ['manager', 'promoter1'])
def test_registration_search_names_phone_and_minimal_contacts(registration_setup, role):
    client, db, headers, _, _, _, guest_data, _ = registration_setup
    original = client.post('/guests/', headers=headers['manager'], json={**guest_data,
        'fname': 'Jordan', 'lname': 'Lee', 'phone': '4035550101', 'notes': 'Private notes'}).json()
    other = Guest(person=Person(fname='Jordan', lname='Lee', phone='4035550102'))
    db.add(other); db.commit()
    for query in ['jo', 'LEE', 'Jordan Le', '403555', '0101', '+1 (403) 555-0101']:
        response = client.get('/guestlist/guest-search', headers=headers[role], params={'q': query})
        assert response.status_code == 200, response.text
        rows = response.json()['guests']
        assert rows
        assert all(set(row) == {'person_id', 'fname', 'lname', 'phone'} for row in rows)
        assert rows[0]['person_id'] == original['person']['person_id']
    exact = client.get('/guestlist/guest-search', headers=headers[role], params={'q': '4035550101'}).json()
    assert len(exact['guests']) == 1 and exact['has_more'] is False
    assert client.get('/guestlist/guest-search', headers=headers[role], params={'q': 'Nobody'}).json() == {'guests': [], 'has_more': False}
    assert client.get('/guestlist/guest-search?q=Jordan', headers=headers['door']).status_code == 403
    assert client.get('/guests/', headers=headers['promoter1']).status_code == 403


def test_registration_search_is_bounded_stable_and_treats_wildcards_literally(registration_setup):
    client, db, headers, _, _, _, _, _ = registration_setup
    guests = [Guest(person=Person(fname='Alex', lname='Smith', phone=f'40355502{i:02d}')) for i in range(15)]
    db.add_all(guests)
    literal = Guest(person=Person(fname='A_%', lname='Literal', phone='4035550999'))
    db.add(literal); db.commit()
    result = client.get('/guestlist/guest-search?q=Al', headers=headers['promoter1']).json()
    assert len(result['guests']) == 10 and result['has_more'] is True
    assert [row['person_id'] for row in result['guests']] == [guest.person_id for guest in guests[:10]]
    escaped = client.get('/guestlist/guest-search', headers=headers['promoter1'], params={'q': 'A_%'}).json()
    assert [row['person_id'] for row in escaped['guests']] == [literal.person_id]


@pytest.mark.parametrize('query', ['', 'a', '  ', ' a ', '123', '123456789012', 'x' * 121])
def test_registration_search_requires_a_bounded_meaningful_query(registration_setup, query):
    client, _, headers, _, _, _, _, _ = registration_setup
    assert client.get('/guestlist/guest-search', headers=headers['manager'], params={'q':query}).status_code == 422


@pytest.mark.parametrize('role', ['manager', 'promoter1'])
def test_inline_registration_saves_optional_fields_without_exposing_them(registration_setup, role):
    client, db, headers, _, _, data, _, _ = registration_setup
    saved = create_entry(registration_setup, role, {**data, 'guest': {**data['guest'],
        'email': ' SARAH@example.com ', 'birthday': '2000-01-01', 'notes': ' New guest note '}})
    db.expire_all()
    guest = db.get(Guest, saved['person_id'])
    assert guest.person.email == 'sarah@example.com'
    assert guest.birthday == date(2000, 1, 1) and guest.notes == 'New guest note'
    assert not {'email', 'birthday', 'notes'} & saved.keys()
    result = client.get('/guestlist/guest-search?q=Sarah', headers=headers[role]).json()
    assert set(result['guests'][0]) == {'person_id', 'fname', 'lname', 'phone'}


@pytest.mark.parametrize('field,value', [('email','invalid'), ('birthday','2999-01-01'), ('notes','x' * 501)])
def test_inline_registration_rejects_invalid_optional_profile_fields(registration_setup, field, value):
    client, db, headers, _, events, data, _, _ = registration_setup
    response = client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['promoter1'],
        json={**data, 'guest': {**data['guest'], field:value}})
    assert response.status_code == 422
    assert db.scalar(select(func.count()).select_from(Guest)) == 0


def test_inline_registration_duplicate_email_does_not_create_partial_records(registration_setup):
    client, db, headers, _, events, data, guest_data, _ = registration_setup
    original = client.post('/guests/', headers=headers['manager'], json=guest_data).json()
    # Different phone means a different identity: never merge just because email matches.
    data = {**data, 'guest': {**data['guest'], 'phone':'4035550199', 'email': guest_data['email'].upper()}}
    response = client.post(f'/events/{events[0].Event_id}/guestlist', headers=headers['promoter1'], json=data)
    assert response.status_code == 409
    assert db.scalar(select(func.count()).select_from(Guest)) == 1
    assert db.scalar(select(func.count()).select_from(Guestlist)) == 0
    assert db.get(Guest, original['person']['person_id']).notes == guest_data['notes']


def test_selected_guest_identity_reuses_without_overwriting_profile(registration_setup):
    client, db, headers, ids, _, _, guest_data, _ = registration_setup
    original = client.post('/guests/', headers=headers['manager'], json=guest_data).json()
    saved = create_entry(registration_setup, 'promoter1', {'person_id':original['person']['person_id'], 'promoter_id': ids['promoter1']})
    assert saved['person_id'] == original['person']['person_id']
    assert db.scalar(select(func.count()).select_from(Guest)) == 1
    db.expire_all()
    guest = db.get(Guest, saved['person_id'])
    assert guest.notes == guest_data['notes'] and guest.person.email == guest_data['email']
