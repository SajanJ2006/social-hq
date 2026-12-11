"""HTTP authentication tests against an isolated, relational SQLite database.

Only get_db is overridden: routes, ORM queries, Argon2 verification, role lookup,
JWT signing and JWT verification are the real application implementations.
No connection is made to the configured MySQL database.
"""
import os
import secrets
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Test-process configuration only; do not use a real deployment secret or DB.
os.environ["JWT_SECRET_KEY"] = secrets.token_hex(32)
os.environ["DB_USER"] = "offline_test"
os.environ["DB_PASSWORD"] = "offline_test"
os.environ["DB_NAME"] = "offline_test"
os.environ["CORS_ORIGINS"] = "http://localhost:5173,http://127.0.0.1:5173"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, func, select
from sqlalchemy.orm import Session, configure_mappers
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app
from models import Person, UserAccount, Venue, Staff, Admin, Promoter, DoorStaff
from routers import auth

PASSWORD = "test-password-only"


@pytest.fixture(scope="module")
def password_hash():
    return auth.hash_password(PASSWORD)


@pytest.fixture
def setup(password_hash):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    configure_mappers()
    tables = [model.__table__ for model in (Person, Venue, Staff, Admin, Promoter, DoorStaff, UserAccount)]
    Base.metadata.create_all(engine, tables=tables)
    db = Session(engine)

    def add_user(role="manager", active=True, has_account=True, stored_hash=None):
        person = Person(fname="Test", lname="User", email=f"user{secrets.token_hex(4)}@example.com", phone="4035550123")
        db.add(person)
        db.flush()
        if role in ("manager", "door_staff"):
            staff = Staff(person_id=person.person_id)
            db.add(staff)
            db.flush()
            db.add(Admin(staff_id=staff.staff_id, admin_level=1) if role == "manager" else DoorStaff(staff_id=staff.staff_id))
        elif role == "promoter":
            db.add(Promoter(person_id=person.person_id, alias="Test promoter"))
        if has_account:
            db.add(UserAccount(person_id=person.person_id, password_hash=stored_hash if stored_hash is not None else password_hash, is_active=active))
        db.commit()
        return person

    def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    try:
        with TestClient(app) as client:
            yield client, db, add_user
    finally:
        app.dependency_overrides.pop(get_db, None)
        db.close()
        engine.dispose()


def sign_in(client, person, password=PASSWORD):
    return client.post("/auth/login", json={"email": person.email, "password": password})


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.parametrize("role", ["manager", "promoter", "door_staff"])
def test_existing_role_can_login_and_fetch_me_without_creating_a_person(setup, role):
    client, db, add_user = setup
    person = add_user(role)
    before = db.scalar(select(func.count()).select_from(Person))
    response = sign_in(client, person)
    assert response.status_code == 200
    data = response.json()
    assert data["person_id"] == person.person_id
    assert data["roles"] == [role]
    assert data["token_type"] == "bearer"
    assert "password" not in data and "password_hash" not in data and "Pass_hash" not in data
    claims = jwt.decode(data["access_token"], auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
    assert claims["sub"] == str(person.person_id)
    assert 0 < claims["exp"] - datetime.now(timezone.utc).timestamp() <= 1800
    me = client.get("/auth/me", headers=bearer(data["access_token"]))
    assert me.status_code == 200
    assert me.json() == {key: value for key, value in data.items() if key not in ("access_token", "token_type")}
    assert db.scalar(select(func.count()).select_from(Person)) == before


def test_login_returns_all_roles_for_a_person(setup):
    client, db, add_user = setup
    person = add_user("manager")
    db.add(Promoter(person_id=person.person_id, alias="Also a promoter"))
    db.commit()
    assert sign_in(client, person).json()["roles"] == ["manager", "promoter"]


def test_unknown_email_and_wrong_password_return_the_same_unauthorized_error(setup):
    client, _, add_user = setup
    person = add_user()
    wrong = sign_in(client, person, "wrong-password")
    missing = client.post("/auth/login", json={"email": "absent@example.com", "password": PASSWORD})
    assert wrong.status_code == missing.status_code == 401
    assert wrong.json() == missing.json() == {"detail": "Incorrect email or password"}


def test_person_without_login_account_cannot_sign_in(setup):
    client, _, add_user = setup
    assert sign_in(client, add_user(has_account=False)).status_code == 401


@pytest.mark.parametrize("active,role,detail", [(False, "manager", "Account is disabled"), (True, None, "User does not have an application role")])
def test_disabled_or_roleless_account_cannot_sign_in(setup, active, role, detail):
    client, _, add_user = setup
    response = sign_in(client, add_user(role, active))
    assert response.status_code == 403
    assert response.json() == {"detail": detail}
    assert "access_token" not in response.json()


@pytest.mark.parametrize("stored_hash", ["not-a-password-hash", "$argon2id$malformed"])
def test_invalid_stored_hash_rejects_login_without_server_error(setup, stored_hash):
    client, _, add_user = setup
    assert sign_in(client, add_user(stored_hash=stored_hash)).status_code == 401


@pytest.mark.parametrize("payload", [{}, {"email": "", "password": PASSWORD}, {"email": "   ", "password": PASSWORD}, {"email": "a@example.com", "password": ""}])
def test_missing_or_empty_credentials_are_rejected(setup, payload):
    client, _, _ = setup
    assert client.post("/auth/login", json=payload).status_code == 422


def test_surrounding_email_whitespace_is_ignored(setup):
    client, _, add_user = setup
    person = add_user()
    response = client.post("/auth/login", json={"email": f"  {person.email}  ", "password": PASSWORD})
    assert response.status_code == 200


@pytest.mark.parametrize("kind", ["expired", "wrong-signature", "missing-expiry", "invalid-subject"])
def test_invalid_tokens_cannot_fetch_me(setup, kind):
    client, _, add_user = setup
    person = add_user()
    claims = {"sub": str(person.person_id), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)}
    key = auth.SECRET_KEY
    if kind == "expired":
        claims["exp"] = datetime.now(timezone.utc) - timedelta(minutes=1)
    elif kind == "wrong-signature":
        key = "wrong-signing-key-that-is-only-used-in-tests"
    elif kind == "missing-expiry":
        del claims["exp"]
    else:
        claims["sub"] = "not-an-integer"
    token = jwt.encode(claims, key, algorithm=auth.ALGORITHM)
    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_disabling_account_invalidates_access_on_next_request(setup):
    client, db, add_user = setup
    person = add_user()
    token = sign_in(client, person).json()["access_token"]
    db.get(UserAccount, person.person_id).is_active = False
    db.commit()
    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_authentication_and_manager_permissions_remain_enforced(setup):
    client, _, add_user = setup
    assert client.get("/auth/me").status_code in (401, 403)
    promoter = add_user("promoter")
    token = sign_in(client, promoter).json()["access_token"]
    assert client.get("/auth/accounts", headers=bearer(token)).status_code == 403


def test_manager_can_access_accounts_without_exposing_password_hashes(setup):
    client, _, add_user = setup
    person = add_user()
    token = sign_in(client, person).json()["access_token"]
    response = client.get("/auth/accounts", headers=bearer(token))
    assert response.status_code == 200
    assert response.json() == [{"person_id": person.person_id, "is_active": True}]


def test_browser_preflight_allows_vite_and_rejects_other_origins(setup):
    client, _, _ = setup
    for origin in ("http://localhost:5173", "http://127.0.0.1:5173", "https://unapproved.example"):
        response = client.options("/auth/login", headers={"Origin": origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "Content-Type,Authorization"})
        if origin.startswith("http://"):
            assert response.status_code == 200
            assert response.headers["access-control-allow-origin"] == origin
        else:
            assert response.status_code == 400
            assert "access-control-allow-origin" not in response.headers


def test_openapi_and_account_columns_match_the_existing_contract(setup):
    client, _, _ = setup
    paths = client.get("/openapi.json").json()["paths"]
    assert "/auth/login" in paths and "/auth/me" in paths
    assert set(UserAccount.__table__.columns.keys()) == {"Person_id", "Pass_hash", "Is_active"}
