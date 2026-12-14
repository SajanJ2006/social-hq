"""Event APIs use real ORM queries against an isolated relational database."""
from datetime import date, time

import pytest
from sqlalchemy import select, func
from sqlalchemy.exc import SQLAlchemyError

from test_auth import setup, password_hash  # Reuse isolated auth/database fixtures.
from database import Base
from models import Event, Venue


@pytest.fixture
def events_setup(setup):
    client, db, add_user = setup
    Base.metadata.create_all(db.bind, tables=[Event.__table__])
    venue = Venue(venue_name="Test Venue", address="Example address", capacity=200)
    other = Venue(venue_name="Other Venue", address="Other address", capacity=400)
    db.add_all([venue, other])
    db.commit()
    manager = add_user()
    auth = client.post("/auth/login", json={"email": manager.email, "password": "test-password-only"}).json()
    headers = {"Authorization": "Bearer " + auth["access_token"]}
    data = {"Event_name": "Friday Night", "Event_date": "2026-12-20", "Event_type": 1,
            "Staff_id": auth["staff_id"], "Venue_id": venue.venue_id, "Start_time": "22:00", "status": 1}
    return client, db, headers, data, add_user, other


def test_create_list_get_and_update_persist_exact_ddl_names(events_setup):
    client, db, headers, data, _, other = events_setup
    assert client.get("/events/", headers=headers).json() == []
    created = client.post("/events/", headers=headers, json=data)
    assert created.status_code == 201
    saved = created.json()
    assert set(saved) == {"Event_id", "Event_name", "Event_date", "Event_type", "Staff_id", "Venue_id", "Start_time", "status"}
    assert saved["Start_time"] == "22:00:00"
    Event_id = saved["Event_id"]
    assert client.get(f"/events/{Event_id}", headers=headers).json() == saved
    assert client.get("/events/", headers=headers).json() == [saved]
    changed = {**data, "Event_name": "Updated", "Event_type": 4, "status": 0,
               "Venue_id": other.venue_id, "Start_time": "00:00:00"}
    updated = client.put(f"/events/{Event_id}", headers=headers, json=changed)
    assert updated.status_code == 200
    assert updated.json()["status"] == 0
    assert updated.json()["Start_time"] == "00:00:00"
    db.expire_all()
    row = db.get(Event, Event_id)
    assert row.Event_name == "Updated" and row.Venue_id == other.venue_id
    assert row.Start_time == time(0, 0)
    assert client.get("/events/", headers=headers).json() == [updated.json()]


@pytest.mark.parametrize("status", [0, 1, 2, 3])
@pytest.mark.parametrize("Event_type", [1, 2, 3, 4])
def test_approved_integer_mappings_are_accepted(events_setup, status, Event_type):
    client, _, headers, data, _, _ = events_setup
    result = client.post("/events/", headers=headers, json={**data, "status": status, "Event_type": Event_type})
    assert result.status_code == 201
    assert result.json()["status"] == status
    assert result.json()["Event_type"] == Event_type


@pytest.mark.parametrize("field,value", [
    ("status", -1), ("status", 4), ("status", True), ("status", "1"), ("status", None),
    ("Event_type", 0), ("Event_type", 5), ("Event_type", True), ("Event_type", "Rap"),
    ("Event_name", "   "), ("Event_name", "x" * 51),
    ("Event_date", "not-a-date"), ("Start_time", None), ("Start_time", "25:00"),
    ("Start_time", "22:00Z"), ("Start_time", 3600), ("Start_time", "22:00:00.5"),
    ("Venue_id", 0), ("Staff_id", 0),
])
def test_invalid_event_fields_are_rejected_without_inserting(events_setup, field, value):
    client, db, headers, data, _, _ = events_setup
    assert client.post("/events/", headers=headers, json={**data, field: value}).status_code == 422
    assert db.scalar(select(func.count()).select_from(Event)) == 0


@pytest.mark.parametrize("extra", [{"Capacity": 50}, {"capacity": 50}, {"Event_id": 99}, {"event_name": "old key"}])
def test_extra_event_fields_and_client_ids_are_rejected(events_setup, extra):
    client, _, headers, data, _, _ = events_setup
    assert client.post("/events/", headers=headers, json={**data, **extra}).status_code == 422


def test_legacy_events_remain_unset_until_explicitly_updated(events_setup):
    client, db, headers, data, _, _ = events_setup
    legacy = Event(Event_name="Legacy", Event_date=date(2026, 1, 1), Event_type=9)
    db.add(legacy); db.commit()
    response = client.get("/events/", headers=headers)
    assert response.status_code == 200
    row = response.json()[0]
    assert row["Start_time"] is None and row["status"] is None
    assert row["Event_type"] == 9  # No reinterpretation/backfill of existing values.
    partial = {key: value for key, value in data.items() if key != "status"}
    assert client.put(f"/events/{legacy.Event_id}", headers=headers, json=partial).status_code == 422
    db.refresh(legacy)
    assert legacy.status is None and legacy.Start_time is None
    assert client.put(f"/events/{legacy.Event_id}", headers=headers, json=data).status_code == 200
    db.refresh(legacy)
    assert legacy.status == 1 and legacy.Start_time == time(22)


@pytest.mark.parametrize("field", ["Venue_id", "Staff_id"])
def test_missing_referenced_record_returns_404(events_setup, field):
    client, _, headers, data, _, _ = events_setup
    assert client.post("/events/", headers=headers, json={**data, field: 9999}).status_code == 404


def test_missing_event_returns_404(events_setup):
    client, _, headers, data, _, _ = events_setup
    assert client.get("/events/9999", headers=headers).status_code == 404
    assert client.put("/events/9999", headers=headers, json=data).status_code == 404


def test_name_is_trimmed(events_setup):
    client, _, headers, data, _, _ = events_setup
    assert client.post("/events/", headers=headers, json={**data, "Event_name": " Friday "}).json()["Event_name"] == "Friday"


@pytest.mark.parametrize("role", ["promoter", "door_staff"])
def test_only_managers_can_create_or_edit(events_setup, role):
    client, _, headers, data, add_user, _ = events_setup
    Event_id = client.post("/events/", headers=headers, json=data).json()["Event_id"]
    person = add_user(role)
    token = client.post("/auth/login", json={"email": person.email, "password": "test-password-only"}).json()["access_token"]
    restricted = {"Authorization": "Bearer " + token}
    assert client.post("/events/", headers=restricted, json=data).status_code == 403
    assert client.put(f"/events/{Event_id}", headers=restricted, json=data).status_code == 403


def test_anonymous_requests_are_rejected(events_setup):
    client, _, _, data, _, _ = events_setup
    assert client.get("/events/").status_code in (401, 403)
    assert client.post("/events/", json=data).status_code in (401, 403)


def test_capacity_is_owned_by_venue_not_event(events_setup):
    client, db, headers, data, _, _ = events_setup
    saved = client.post("/events/", headers=headers, json=data).json()
    assert "Capacity" not in saved and "capacity" not in saved
    assert "Capacity" not in Event.__table__.columns and "capacity" not in Event.__table__.columns
    venues = client.get("/venues/", headers=headers)
    assert venues.status_code == 200
    assert venues.json()[0]["capacity"] == 200
    db.get(Venue, data["Venue_id"]).capacity = 250
    db.commit()
    assert client.get("/venues/", headers=headers).json()[0]["capacity"] == 250
    assert client.get(f"/events/{saved['Event_id']}", headers=headers).json() == saved


def test_failed_commit_rolls_back(events_setup, monkeypatch):
    client, db, headers, data, _, _ = events_setup
    def fail_commit():
        raise SQLAlchemyError("simulated write failure")
    monkeypatch.setattr(db, "commit", fail_commit)
    response = client.post("/events/", headers=headers, json=data)
    assert response.status_code == 500
    assert response.json() == {"detail": "Failed to save event"}
    assert db.scalar(select(func.count()).select_from(Event)) == 0


@pytest.mark.parametrize('role,expected',[('promoter',200),('door_staff',403)])
def test_event_management_reads_follow_final_ui_permissions(events_setup,role,expected):
    client,_,headers,data,add_user,_=events_setup
    event_id=client.post('/events/',headers=headers,json=data).json()['Event_id']
    person=add_user(role)
    token=client.post('/auth/login',json={'email':person.email,'password':'test-password-only'}).json()['access_token']
    restricted={'Authorization':'Bearer '+token}
    assert client.get('/events/',headers=restricted).status_code==expected
    assert client.get(f'/events/{event_id}',headers=restricted).status_code==expected
