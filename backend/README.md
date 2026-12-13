# Backend sign-in

The existing `POST /auth/login` now authenticates database accounts. No frontend files are changed by this slice. It does not register people or seed accounts.

## Configure and run

From the repository root:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp backend/.env.example backend/.env
```

Fill in `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET_KEY` in `backend/.env`. Generate a random signing secret using the command in the example. Real environment variables take precedence over backend/.env, which takes precedence over a root .env. Do not commit either .env file. The database must already exist; the API never runs DDL automatically.

```sh
uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000/docs to try the endpoint. If mysqlclient needs compilation on macOS, it needs MySQL client headers/libraries and pkg-config, or explicit MYSQLCLIENT_CFLAGS/MYSQLCLIENT_LDFLAGS from your local mysql_config. Use your platform's installed paths.

## Required existing records

A manager login requires a PERSON record, its STAFF and ADMIN records, and a USER_ACCOUNT with the same Person_id. The password must be an Argon2 hash generated with `hash_password()` in `routers/auth.py`, not plaintext. Promoters and door staff use their corresponding role records.

The ORM now matches the committed DDL: `USER_ACCOUNT.Pass_hash` and `USER_ACCOUNT.Is_active`. Confirm these names against the actual database before running; no live schema was inspected or changed. If the real schema differs, agree on a migration with the group first. An existing sign-in screen does not confirm any database account exists.

## Frontend API contract

Send `POST http://127.0.0.1:8000/auth/login` with `Content-Type: application/json`:

```json
{"email": "existing-account@example.com", "password": "existing-password"}
```

Success returns `access_token`, `token_type` (bearer), `person_id`, `name`, `email`, `roles` (an array), `promoter_id`, and `staff_id`. Tokens expire after the existing 30-minute lifetime. No password or hash is returned. Sign-in does not write a PERSON record.

Use `Authorization: Bearer <access_token>` with `GET /auth/me` and other protected endpoints. Unknown email/wrong password returns 401; disabled accounts or accounts without an application role return 403; missing/empty credentials return 422. An unusable stored password hash is rejected as invalid credentials. Expired or invalid JWTs are rejected. Account active status is checked again on authenticated requests.

CORS permits Vite's local origins (http://localhost:5173 and http://127.0.0.1:5173). Set comma-separated `CORS_ORIGINS` for any other frontend origin. No UI components or demo authentication were changed; the UI still needs to call this endpoint and handle the returned roles/token.

## Tests

```sh
pip install -r backend/requirements-test.txt
PYTHONDONTWRITEBYTECODE=1 python -m pytest -p no:cacheprovider backend/tests -q
```

Tests run the actual FastAPI application, ORM queries, password hashing/verification, role lookup and JWT handling. Only the database dependency is replaced with an isolated SQLite database. Test accounts are created only in that temporary database. These tests do not establish that a real MySQL database is configured, its schema is deployed, or a manager account exists there.

Startup repairs include router auth imports, Pydantic field/timestamp annotations and SQLAlchemy foreign-key/relationship declarations. Other unrelated endpoint issues identified in the project review remain outside this sign-in slice. Logout retains the existing stateless-token behavior; it does not revoke issued JWTs.

## Events (approved 2026-12-13)

Event model, JSON keys and UI event data use the exact DDL names: Event_id, Event_name, Event_date, Event_type, Staff_id, Venue_id, Start_time, status. Visible labels remain readable. Event_type codes are provisional: 1 Rap, 2 EDM, 3 House, 4 R&B. Status codes: 0 Canceled, 1 Scheduled, 2 Active, 3 Completed. Status is explicitly selected, not automatically inferred from the date.

GET /events/ returns a list; GET /events/{event_id} returns one event or 404. POST /events/ (201) and PUT /events/{event_id} require a manager and a full event payload excluding Event_id. All write fields are required. IDs/types/status must be integers; event names are trimmed and limited to 50 characters. Start_time is a local clock time with whole seconds, e.g. "22:00" or "22:00:00", with no timezone conversion. Referenced Venue_id and Staff_id (ADMIN) must exist. Invalid fields return 422; missing references return 404. Database write failures roll back.

No event Capacity field exists: use VENUE.Capacity. The venue list response was repaired so Events can obtain real venues/capacities. Its existing lowercase JSON field names remain compatible and are adapted to DDL names at the frontend boundary.

For Sachit's existing database, review sql-ddl/migrations/2026-12-13-event-fields.sql. It adds nullable Start_time TIME and status INT without backfilling values. Do not run the CREATE TABLE script over the existing database. The application does not apply migrations. Existing rows with missing values remain readable; completing an edit requires supplying valid values. Existing Event_type codes are not changed by the migration: confirm their interpretation before editing historical records.

This event JSON naming change replaces the previous lowercase event contract. Deploy the matching frontend/backend together. Only list/get/create/update are covered; event deletion, registration/arrival totals, and other previously identified endpoint issues are not implemented by this slice.


## Blackbook guest profiles (approved 2026-12-13)

Blackbook now uses GET /guests/, POST /guests/ (201), and PUT /guests/{person_id}.
GET /guests/{person_id} also returns a profile or 404. These routes remain manager-only.
The existing guest JSON names are unchanged: fname, lname, phone, email, birthday, notes;
responses contain birthday, notes, and a nested person with person_id and contact fields.
The frontend adapts that response to Blackbook's existing presentation fields.

First/last name and a 10-digit phone number are required. Names are trimmed and limited
to 50 characters, optional email to 100, and optional notes to 500. Phone formatting and
an initial North American country code are normalized. Invalid supplied emails, invalid
birthday dates, and future birthdays are rejected. Email and birthday are optional:
omitted values, JSON null, and blank/whitespace strings become SQL NULL. PUT replaces
the editable profile; clearing or omitting email/birthday removes their previous values.
A valid email or birthday may be set again later.

PERSON and GUEST save in one transaction. Conflicting email/phone values across PERSON
return 409; missing guests return 404; database save failures roll back. Creation does
not create a login account. No SQL migration is needed for this slice: the committed
DDL already permits NULL email and birthday. Verify the deployed MySQL schema matches.

The existing Blackbook layout, profile forms, search, grid/list views and birthday
summaries are retained. Load/save failures are shown without inventing saved guests.
Blackbook does not combine server guest IDs with the other screens' demo guestlist
records: registration/attendance metrics and history are marked unconnected, and guest
deletion is disabled until a separate implementation. Other guestlist/check-in/promoter
screens still use their existing mock data. Guestlist and analytics API repairs remain
outside this slice.

Guest regression tests use isolated SQLite with the committed DDL's unique email/phone
constraints mirrored in the fixture. They verify persistence, nullable fields, conflicts,
permissions and rollback; they do not prove Sachit's live MySQL database is configured.
