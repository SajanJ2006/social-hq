"""Guest HTTP tests use real auth and ORM transactions, with an isolated database."""
from datetime import date

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from test_auth import setup, password_hash
from database import Base
from models import Guest, Person


@pytest.fixture
def guests_setup(setup):
    client, db, add_user = setup
    Base.metadata.create_all(db.bind, tables=[Guest.__table__])
    # Mirror the unique contacts in Project DDL.sql (missing from the ORM metadata).
    db.execute(text('CREATE UNIQUE INDEX guest_test_email ON PERSON (Email COLLATE NOCASE)'))
    db.execute(text('CREATE UNIQUE INDEX guest_test_phone ON PERSON (Phone)'))
    manager = add_user()
    token = client.post('/auth/login', json={'email': manager.email, 'password': 'test-password-only'}).json()['access_token']
    headers = {'Authorization': 'Bearer ' + token}
    data = dict(fname='Jessica', lname='Smith', phone='4035550101', email='jessica@example.com',
                birthday='2003-12-18', notes='Prefers house music')
    return client, db, headers, data, add_user


def test_create_list_get_edit_and_reload_persist_both_tables(guests_setup):
    client, db, headers, data, _ = guests_setup
    assert client.get('/guests/', headers=headers).json() == []
    created = client.post('/guests/', headers=headers, json=data)
    assert created.status_code == 201
    saved = created.json()
    person_id = saved['person']['person_id']
    assert saved['person']['fname'] == 'Jessica'
    assert saved['birthday'] == data['birthday']
    assert client.get('/guests/', headers=headers).json() == [saved]
    assert client.get(f'/guests/{person_id}', headers=headers).json() == saved
    changed = {**data, 'fname': 'Jess', 'phone': '4035550199', 'notes': 'Updated note'}
    updated = client.put(f'/guests/{person_id}', headers=headers, json=changed)
    assert updated.status_code == 200
    db.expire_all()
    assert db.get(Person, person_id).fname == 'Jess'
    assert db.get(Guest, person_id).notes == 'Updated note'
    assert db.get(Guest, person_id).birthday == date(2003, 12, 18)
    assert client.get('/guests/', headers=headers).json() == [updated.json()]
    # Guest creation creates neither a login account nor a different person on edit.
    assert db.scalar(select(func.count()).select_from(Person)) == 2


def test_existing_nullable_profiles_are_readable(guests_setup):
    client, db, headers, _, _ = guests_setup
    guest = Guest(person=Person())
    db.add(guest); db.commit()
    result = client.get(f'/guests/{guest.person_id}', headers=headers)
    assert result.status_code == 200
    assert result.json()['birthday'] is None
    assert result.json()['person']['email'] is None
    assert client.get('/guests/', headers=headers).status_code == 200


@pytest.mark.parametrize('method', ['get', 'put'])
def test_missing_guest_returns_404(guests_setup, method):
    client, _, headers, data, _ = guests_setup
    kwargs = {'json': data} if method == 'put' else {}
    assert getattr(client, method)('/guests/9999', headers=headers, **kwargs).status_code == 404


@pytest.mark.parametrize('field,value', [
    ('fname', ' '), ('lname', 'x' * 51), ('phone', '123'),
    ('email', 'invalid'), ('birthday', 'not-a-date'), ('birthday', '2999-01-01'),
    ('notes', 'x' * 501), ('email', 'x' * 90 + '@example.com'),
])
def test_invalid_fields_never_insert(guests_setup, field, value):
    client, db, headers, data, _ = guests_setup
    assert client.post('/guests/', headers=headers, json={**data, field: value}).status_code == 422
    assert db.scalar(select(func.count()).select_from(Guest)) == 0


def test_client_cannot_supply_person_id(guests_setup):
    client, _, headers, data, _ = guests_setup
    assert client.post('/guests/', headers=headers, json={**data, 'person_id': 500}).status_code == 422


def test_contact_normalization_and_own_contact_update(guests_setup):
    client, _, headers, data, _ = guests_setup
    saved = client.post('/guests/', headers=headers, json={**data, 'fname': ' Jessica ',
        'email': ' JESSICA@example.com ', 'phone': '+1 (403) 555-0101'}).json()
    assert saved['person']['fname'] == 'Jessica'
    assert saved['person']['email'] == 'jessica@example.com'
    assert saved['person']['phone'] == '4035550101'
    assert client.put(f"/guests/{saved['person']['person_id']}", headers=headers, json=data).status_code == 200


@pytest.mark.parametrize('field,value', [('email', 'JESSICA@example.com'), ('phone', '4035550101')])
def test_duplicate_contacts_return_409_without_partial_writes(guests_setup, field, value):
    client, db, headers, data, _ = guests_setup
    first = client.post('/guests/', headers=headers, json=data).json()
    second_data = {**data, 'email': 'other@example.com', 'phone': '4035550102'}
    second = client.post('/guests/', headers=headers, json=second_data).json()
    assert client.post('/guests/', headers=headers, json={**second_data, field: value}).status_code == 409
    person_id = second['person']['person_id']
    assert client.put(f'/guests/{person_id}', headers=headers, json={**second_data, 'fname': 'Must not change', field: value}).status_code == 409
    db.expire_all()
    assert db.get(Person, person_id).fname == 'Jessica'
    assert db.scalar(select(func.count()).select_from(Guest)) == 2
    assert client.get(f"/guests/{first['person']['person_id']}", headers=headers).status_code == 200


def test_conflict_with_non_guest_person_is_not_duplicated(guests_setup):
    client, db, headers, data, _ = guests_setup
    db.add(Person(fname='Staff', email=data['email'], phone='4035550111')); db.commit()
    assert client.post('/guests/', headers=headers, json=data).status_code == 409
    assert db.scalar(select(func.count()).select_from(Guest)) == 0


@pytest.mark.parametrize('failure,status', [(SQLAlchemyError('failed'), 500),
    (IntegrityError('unique conflict', {}, Exception('duplicate')), 409)])
@pytest.mark.parametrize('operation', ['create', 'update'])
def test_database_failure_rolls_back(guests_setup, monkeypatch, failure, status, operation):
    client, db, headers, data, _ = guests_setup
    if operation == 'update':
        saved = client.post('/guests/', headers=headers, json=data).json()
        person_id = saved['person']['person_id']
    before_people = db.scalar(select(func.count()).select_from(Person))
    before_guests = db.scalar(select(func.count()).select_from(Guest))
    original_flush = db.flush
    def fail_commit():
        original_flush()  # Simulate a database failure after both rows were flushed.
        raise failure
    monkeypatch.setattr(db, 'commit', fail_commit)
    response = client.post('/guests/', headers=headers, json=data) if operation == 'create' else client.put(
        f'/guests/{person_id}', headers=headers, json={**data, 'fname': 'Must roll back', 'notes': 'No'})
    assert response.status_code == status
    assert db.scalar(select(func.count()).select_from(Person)) == before_people
    assert db.scalar(select(func.count()).select_from(Guest)) == before_guests
    if operation == 'update':
        assert db.get(Person, person_id).fname == 'Jessica'
        assert db.get(Guest, person_id).notes == data['notes']


@pytest.mark.parametrize('role', ['promoter', 'door_staff'])
def test_guest_directory_remains_manager_only(guests_setup, role):
    client, db, headers, data, add_user = guests_setup
    person_id = client.post('/guests/', headers=headers, json=data).json()['person']['person_id']
    # The auth fixture uses one fixed phone; free it before creating another account.
    manager = db.scalar(select(Person).where(Person.phone == '4035550123'))
    manager.phone = '4035550124'; db.commit()
    user = add_user(role)
    token = client.post('/auth/login', json={'email': user.email, 'password': 'test-password-only'}).json()['access_token']
    restricted = {'Authorization': 'Bearer ' + token}
    assert client.get('/guests/', headers=restricted).status_code == 403
    assert client.get(f'/guests/{person_id}', headers=restricted).status_code == 403
    assert client.post('/guests/', headers=restricted, json=data).status_code == 403
    assert client.put(f'/guests/{person_id}', headers=restricted, json=data).status_code == 403


def test_anonymous_guest_requests_are_rejected(guests_setup):
    client, _, _, data, _ = guests_setup
    assert client.get('/guests/').status_code in (401, 403)
    assert client.post('/guests/', json=data).status_code in (401, 403)


@pytest.mark.parametrize('representation', ['omitted', None, '', '   '])
def test_optional_email_and_birthday_are_stored_as_null(guests_setup, representation):
    client, db, headers, data, _ = guests_setup
    payload = {key: value for key, value in data.items() if key not in ('email', 'birthday')}
    if representation != 'omitted':
        payload.update(email=representation, birthday=representation)
    # Multiple missing emails must remain NULL, not conflicting empty strings.
    for phone in ('4035550101', '4035550102'):
        response = client.post('/guests/', headers=headers, json={**payload, 'phone': phone})
        assert response.status_code == 201
        saved = response.json()
        assert saved['person']['email'] is None
        assert saved['birthday'] is None
        db.expire_all()
        assert db.get(Person, saved['person']['person_id']).email is None
        assert db.get(Guest, saved['person']['person_id']).birthday is None
    assert len(client.get('/guests/', headers=headers).json()) == 2


@pytest.mark.parametrize('representation', ['omitted', None, '', '   '])
def test_optional_values_can_be_cleared_and_set_again(guests_setup, representation):
    client, db, headers, data, _ = guests_setup
    person_id = client.post('/guests/', headers=headers, json=data).json()['person']['person_id']
    payload = {key: value for key, value in data.items() if key not in ('email', 'birthday')}
    if representation != 'omitted':
        payload.update(email=representation, birthday=representation)
    response = client.put(f'/guests/{person_id}', headers=headers, json=payload)
    assert response.status_code == 200
    db.expire_all()
    assert db.get(Person, person_id).email is None
    assert db.get(Guest, person_id).birthday is None
    reloaded = client.get(f'/guests/{person_id}', headers=headers).json()
    assert reloaded['person']['email'] is None and reloaded['birthday'] is None
    assert reloaded['person']['phone'] == data['phone']
    assert client.put(f'/guests/{person_id}', headers=headers, json=data).status_code == 200
    db.expire_all()
    assert db.get(Person, person_id).email == data['email']
    assert db.get(Guest, person_id).birthday == date(2003, 12, 18)


@pytest.mark.parametrize('email,birthday', [(None, '2003-12-18'), ('jessica@example.com', None)])
def test_optional_fields_are_independent(guests_setup, email, birthday):
    client, _, headers, data, _ = guests_setup
    result = client.post('/guests/', headers=headers, json={**data, 'email': email, 'birthday': birthday})
    assert result.status_code == 201
    assert result.json()['person']['email'] == email
    assert result.json()['birthday'] == birthday
