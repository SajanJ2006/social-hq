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

## Events 

Event model, JSON keys and UI event data use the exact DDL names: Event_id, Event_name, Event_date, Event_type, Staff_id, Venue_id, Start_time, status. Visible labels remain readable. Event_type codes are provisional: 1 Rap, 2 EDM, 3 House, 4 R&B. Status codes: 0 Canceled, 1 Scheduled, 2 Active, 3 Completed. Status is explicitly selected, not automatically inferred from the date.

GET /events/ returns a list; GET /events/{event_id} returns one event or 404. POST /events/ (201) and PUT /events/{event_id} require a manager and a full event payload excluding Event_id. All write fields are required. IDs/types/status must be integers; event names are trimmed and limited to 50 characters. Start_time is a local clock time with whole seconds, e.g. "22:00" or "22:00:00", with no timezone conversion. Referenced Venue_id and Staff_id (ADMIN) must exist. Invalid fields return 422; missing references return 404. Database write failures roll back.

No event Capacity field exists: use VENUE.Capacity. The venue list response was repaired so Events can obtain real venues/capacities. Its existing lowercase JSON field names remain compatible and are adapted to DDL names at the frontend boundary.

For the existing database, it adds nullable Start_time TIME and status INT without backfilling values. Do not run the CREATE TABLE script over the existing database. The application does not apply migrations. Existing rows with missing values remain readable; completing an edit requires supplying valid values. Existing Event_type codes are not changed by the migration: confirm their interpretation before editing historical records.

This event JSON naming change replaces the previous lowercase event contract. Deploy the matching frontend/backend together. List/get/create/update and protected deletion are connected. Registration/arrival totals are connected through /analytics/events; deletion is documented below.


## Blackbook guest profiles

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
records: registration/attendance metrics and history are marked unconnected. Protected guest
deletion is now connected as documented below. Guestlist, Check-in and promoter performance integration are documented below.
Blackbook history remains a separate connection.

Guest regression tests use isolated SQLite with the committed DDL's unique email/phone
constraints mirrored in the fixture. They verify persistence, nullable fields, conflicts,
permissions and rollback; they do not prove Sachit's live MySQL database is configured.


## Event guestlists

The Guestlists screen now uses actual guestlist entries, events and promoter options.
Managers manage all entries. Promoters create new guests during registration and manage
only their own registrations; the server rejects attempts to assign another promoter.
Blackbook listing, notes and profile editing remain manager-only. Registration lookup
and responses expose only names, phone and registration details, never private guest
notes, birthday or email. There is no automatic creation of login accounts.

### API contract

- GET /guestlist/: scoped list with contact/display names, date_added and arrived.
- GET /guestlist/promoters: manager sees all promoter choices; promoter sees their own.
- POST /guestlist/guest-lookup with {"phone":"4035550101"}: exact normalized-phone lookup,
  returning {"guest":null} or basic guest contact fields. This is not a full directory.
- GET /guestlist/{entry_id}: one authorized entry, or 404/403.
- GET /events/{event_id}/guestlist and GET /promoters/{promoter_id}/guestlist: protected
  scoped aliases using the same contact-only response.
- POST /events/{event_id}/guestlist (201): guest contact details OR an existing person_id,
  promoter_id for managers (promoters may omit it), and optional status (default 1).
  Example: {"guest":{"fname":"Sarah","lname":"Guest","phone":"4035550101"},
  "promoter_id":3,"status":1,"reuse_existing_guest":false}.
- PUT /guestlist/{entry_id}: {"event_id":7,"promoter_id":3,"status":0}.
  Person identity, contact fields and registration date cannot be edited here.
- DELETE /guestlist/{entry_id}: succeeds only before any check-in; the guest profile stays.
- GET /guestlist/{entry_id}/conversion: authorized list of linked conversion records.
- POST /guestlist/{entry_id}/arrive (201): manager/door staff only, positive integer
  group_size; creates ATTENDANCE and CONVERSION atomically and rejects repeated check-in.
  The Check-in UI uses this route; only Active events (EVENT status 2) can admit guests.

Guestlist response status stays an integer. The UI displays readable labels and maps
writes to the PROVISIONAL codes 0 Cancelled / 1 Registered. These are independent of
EVENT's mapping and may be revised after the team's discussion. Unknown/NULL legacy
statuses are not backfilled or interpreted as registered; review them before use.
Date_added is assigned by the server and Entry_id comes from the database. The create
and update contracts replace the earlier broken client-supplied date/event/identity
payloads; deploy the matching frontend and backend together.

Existing guest profiles are matched by normalized 10-digit phone. If the entered name
differs, the UI asks whether to reuse the existing profile without editing it; the API
also requires reuse_existing_guest=true for that case. Existing notes/contact details
are never overwritten. A phone belonging to PERSON without GUEST returns a conflict
for a manager to resolve. Legacy phones stored in another format may need review.
The new PERSON, GUEST and GUESTLIST records save in one transaction or all roll back.

Deletion checks actual ATTENDANCE and CONVERSION records in the backend, including
legacy attendance without a conversion link. Mutation/check-in operations lock the
registration row on databases supporting row locks. Checked-in entries cannot move
to another event. Cancellation is allowed after check-in and preserves attendance;
manager credit reassignment remains available, while promoters cannot reassign credit.
Guestlists totals count registrations that are status 1 OR already arrived. Actual
arrivals stay counted after cancellation; cancelled entries without arrival are excluded.
Party size is not treated as multiple registrations. Totals refresh when loading the
page or applying its own edits; there is no cross-session live subscription.

### Database

Review sql database before live use. It adds
UNIQUE (Person_id, Event_id), also declared in the ORM and fresh DDL, to protect against
concurrent duplicate registration. Run its duplicate preflight first. Resolve existing
duplicates with the team while preserving attendance/credit; do not automatically drop
history. Omit the ALTER if an equivalent unique index already exists. No new columns or
status backfills are introduced. Do not rerun the full CREATE TABLE script on the DB.
The application does not run this migration. MySQL/schema deployment remains unverified.

Guestlist tests use an isolated relational SQLite database with real auth, queries,
foreign keys and unique constraints. They cover registration/guest persistence, ownership,
privacy, duplicate enforcement, deletion after arrival, cancellation and atomic rollback.
They do not verify MySQL concurrency or execute the migration on Sachit's database.
Promoter performance now uses the same canonical attendance rules, as documented
below. The dashboard now uses real data as documented below.


## Check-in

The existing Check-in UI now uses actual events, guestlist contacts and attendance.
Managers and door staff can use it; promoter-only accounts cannot admit guests.
GET /guestlist/check-in/events supplies only Active events (status 2), with Event_id,
Event_name, Event_date, Venue_id, Venue_name and status. Door staff do not gain general
venue-management or Blackbook access. Event status remains manually set through Events;
scheduled/completed/cancelled/unset events cannot accept check-ins, even via direct API.
The POST route rechecks and locks the event row when admitting a guest.

The screen reads GET /events/{event_id}/guestlist for the selected event. Guestlist
responses now also include attendance_id, group_size and check_in_time, all nullable
for records without known attendance details. Explicit CONVERSION links are preferred;
legacy attendance matched by guest/event is supported. If legacy data contains multiple
attendance records, the earliest recorded ID is used deterministically; review those
records rather than interpreting them as additional registrations. No missing size or
time is fabricated. Private notes/email/birthday are not exposed in these responses.

POST /guestlist/{entry_id}/arrive accepts only {"group_size":3}. It requires a strict
positive integer fitting SQL INT (maximum 2147483647). Guest/event identity comes from
the registration and the timestamp comes from the server, using the existing local
DATETIME convention without a new timezone policy. Duplicate, cancelled, unknown-status
or inactive-event admissions are rejected. ATTENDANCE and CONVERSION save atomically.

The UI retains its existing design, event picker, search/filter controls, table and
confirmation modal. Saves use the returned attendance values; repeated submissions and
closing/switching events during a save are blocked. Conflicts refresh the guestlist and
require closing the stale confirmation before retrying. A confirmed save followed by a
failed refresh is reported as saved, without silently repeating the write. The screen
refreshes on load, event selection and saves/conflicts, with no automatic live polling.

Arrivals count registered guests who checked in. People admitted sums their saved group
sizes, including the registered guest. A group of three is one arrived registration and
three people admitted. Cancellation after arrival retains both measures. Unknown legacy
sizes/times stay blank and incomplete admitted totals are shown as unavailable.

No new SQL migration is required for this slice: the attendance fields already exist.
Sachit must still verify the deployed schema and the prior event-field and guestlist
uniqueness migrations. Automated tests and browser verification use an isolated database;
live MySQL connectivity, deployed constraints and concurrent MySQL behavior remain
unverified. Promoter performance and dashboard integration are documented below; Blackbook
history UI still needs to consume its new read endpoint.


## Promoter performance and rankings (approved 2026-12-13)

The manager Promoters page now reads actual promoter contact records and server-computed
performance: team cards, top-five leaderboard, directory sorting/search and per-event
profile history. Its existing Add/Edit controls now call the management handlers below.
Protected deletion is connected. Promoter POST/PUT handlers are now implemented and tested; see below.

The analytics router is registered. These read-only endpoints query the existing tables
through SQLAlchemy; no installed stored procedures or new migration are required:

- GET /analytics/promoters: manager-only full directory/rankings and contact fields.
- GET /analytics/promoters/me: signed-in promoter's own all-time totals/contact fields,
  with no peer results, team counts or global rank. Manager-only accounts have no 'me'
  promoter profile unless they also have the promoter role.
- GET /analytics/promoters/{promoter_id}: manager or that promoter only, returning the
  profile totals plus events, with Event_id/Event_name/Event_date and per-event totals.
- GET /analytics/overview: ADMIN and promoter global count cards; ADMIN additionally receives
  booking/arrival totals. The dashboard cards now consume this endpoint; see below.

Promoter responses include promoter_id, person_id, name, alias, email, phone,
registrations, arrivals, attendance and conversion_rate. Attendance means people admitted,
not arrived registrations. Event history has the same performance fields and exact DDL
event names. Display names use PERSON first/last name, then alias, then the promoter ID.
Promoters with no bookings remain visible with real zeros and empty history.

All calculations share the canonical attendance projection with Check-in: one effective
attendance row per registration, preferring an explicit conversion link and supporting
legacy guest/event attendance. Multiple conversion links do not multiply registrations
or group sizes. Unknown historical party sizes return null attendance, never an invented
one-person group. Registrations count status 1 OR an actual arrival; cancelled unarrived
entries are excluded, and cancelling an arrived entry does not erase credit. Guestlist
0/1 codes remain provisional and independent of EVENT status. Counts are all-time; event
history is newest date first and does not include events with zero eligible bookings.
Conversion is arrivals/registrations * 100, displayed to one decimal; zero bookings is 0.
Rankings preserve arrivals descending, conversion descending, registrations descending,
then promoter_id ascending for deterministic ties. Equal group sizes on different bookings
are counted separately. Unknown event dates remain null.

The dashboard promoter card reads global rankings for managers and only personal totals
for promoters, labelled Your Performance/YOU with a guestlist link. It never describes
a promoter's personal card as global rank one. Data is gated to the signed-in scope so
ADMIN peer results do not linger after an account/scope change. Dashboard count/event widgets
now use the real endpoints documented below. No cross-session
live polling is introduced; revisit/reload to read changes from another staff session.

sql-ddl/stored-procedures.sql is retained and marked LEGACY: its older calculations are
not the current API source and must not be used as this feature's deployment upgrade.
The current read paths use portable table queries and need no procedure installation.
Sachit must still verify his live MySQL configuration, schema and previous migrations.
New backend tests query an isolated database with real auth/ORM data; they cover private
owner access, actual check-ins, cancellation, zero records, legacy attendance, duplicate
links, group totals, rounding and history. They do not verify Sachit's deployed MySQL.


## Protected deletion — approved 2026-12-13

Only pre-existing UI delete controls are connected. Managers can DELETE:

- /events/{event_id}: blocked by any GUESTLIST, ATTENDANCE or RESERVATION, including cancelled bookings.
- /guests/{person_id}: blocked by any registration, attendance or reservation through Booker_id.
  Removes GUEST; removes PERSON only if no STAFF, PROMOTER or USER_ACCOUNT shares it, so unused
  phone/email can be reused. Shared contact records and all accounts remain intact.
- /promoters/{promoter_id}: blocked by any registration/reservation. Removes only PROMOTER;
  preserves PERSON, all other profiles and USER_ACCOUNT. Performance history is never cascaded away.
- /staff/{staff_id}: rejects self-deletion and staff responsible for any EVENT. Removes STAFF and
  its ADMIN/DOOR_STAFF markers together; preserves PERSON, other profiles and USER_ACCOUNT.
- /venues/{venue_id}: blocked by any events, staff, VIP tables or reservations.
- /venues/{venue_id}/tables/{table_no}: blocked by reservations for that exact venue/table pair.

GET /staff/ is manager-only and provides actual contact, nullable hire/venue fields and all staff
roles for the existing Staff directory. GET /venues/{venue_id}/tables now returns a list.
The imported Staff/Venues UI reads real records. Staff and venue/VIP-table create/edit
are now connected as documented below.
Guestlist entry deletion is unchanged: manager or owning promoter, blocked after arrival, and never
removes the guest profile. No new reservation, account or promoter-company deletion feature/UI was added.

These deletes lock the target and use one transaction; dependency conflicts return 409, missing records
404 and database failures roll back. Foreign keys remain restrictive, including for concurrent inserts.
No cascading deletion of bookings/attendance is introduced. Roles are read from the database on each
protected request. Removing the last role preserves the account but sign-in fails until a role is restored.
Removing staff/promoter profiles deliberately retains their contact record; account management is separate.

**Sachit: no new migration or stored-procedure installation is required for this change.** The ORM now
matches the existing Project DDL.sql: RESERVATION.Event_id, composite (Venue_id, Table_no) foreign key,
and unique GUEST/ PROMOTER_COMPANY Booker_id. If your local schema differs, compare it with the committed
DDL before testing; do not rebuild an existing database or add cascading deletes. No DDL/procedure text
was changed by this feature. The previous event-field/guestlist migrations still need verification.

Deletion tests use isolated SQLite with real foreign keys/authentication; they cover history protection,
shared-role/account preservation, unused contact cleanup, table identity, permissions and rollback.
They do not verify Sachit's live MySQL schema/connectivity or concurrent MySQL behavior.


## Venue and VIP-table creation/editing (2026-12-13)

Existing Sajan forms now save real rows. Lowercase venue/table API fields remain compatible
with existing consumers; the underlying SQL columns and IDs are unchanged. Managers can:

- POST /venues/ (201): venue_name, address, capacity. Venue_id is database-generated.
- PUT /venues/{venue_id}: the same full editable payload; the ID is unchanged.
- POST /venues/{venue_id}/tables (201): table_no, section, seats. The venue comes from the URL.
- PUT /venues/{venue_id}/tables/{table_no}: section, seats only. Venue/table identity is immutable.

Names/addresses are trimmed, required and limited to DDL lengths 50/100. Capacity, table number,
section and seats must be actual positive integers within SQL INT range; booleans, decimal numbers,
strings and client-generated venue IDs are rejected. Unknown request fields are rejected. Duplicate
venue names are checked case-insensitively by the API (no new database UNIQUE name constraint);
table identity is protected by the existing composite primary key.

VIP seating across all tables at a venue cannot exceed its capacity, including during venue edits.
Table edits exclude that table's old seats from the total. Parent venue locks and current locking
reads serialize seating changes on MySQL; actual concurrent MySQL behavior remains unverified.
A reduced seat count cannot fall below ANY saved reservation's party size, including cancelled
reservations. Unknown/invalid reservation sizes block reductions until corrected. Reservation rows
are not changed. Section-only edits do not reduce seating.

Each write flushes and commits in one transaction, with validation failures/conflicts returning
422/409, missing venues/tables 404, and database failures rolling back. Responses contain the actual
saved identity and fields. Reads preserve existing manager/promoter access; door staff are denied.
Legacy null capacity/section/seats remain readable and show as unavailable; new/full writes require
valid values. Unknown seating is not silently counted as zero. Unknown sibling seat counts block
capacity-dependent writes until corrected; multiple incomplete legacy records may require Sachit's
data cleanup before the UI can save a complete seating configuration.

**Sachit: no new SQL migration or stored-procedure change is needed.** These endpoints use existing
VENUE, VENUE_TABLE and RESERVATION fields and the composite venue/table key from Project DDL.sql.
Verify your deployed schema and previous migrations before testing; do not rebuild the database.
The application does not apply schema changes automatically. Live MySQL connectivity/data are not verified.

Isolated relational tests cover persisted CRUD, duplicate/invalid inputs, venue/table capacity,
reservation protection, shared table numbers across venues, authorization, missing IDs and rollback.


## Remaining UI backend support — current progress (2026-12-13)

Implemented without new tables/columns:

- GET /analytics/events returns one row per EVENT, its DDL-named fields, Venue_name/Capacity,
  registrations, arrivals, attendance (people admitted) and conversion_rate. Empty events return
  real zeros. Managers receive all registrations; under the existing permission contract,
  promoters receive only their credited registrations/arrivals. Door-only accounts are denied.
  Dashboard widgets and the Events Registered/Arrivals columns use these calculations.
- GET /analytics/guests is manager-only: summary total_guests/attended_guests/returning_guests
  plus each guest's person_id, registrations, arrivals, conversion_rate and category.
- GET /analytics/guests/{person_id} is manager-only: the same guest's metrics plus registration
  history with actual entry/event/promoter IDs/names, dates, integer status and canonical attendance.
  Unknown guests return 404. No guest notes or unrelated guest records appear in history.

All metrics reuse the operational attendance projection: conversion duplicates never fan out,
cancelled unarrived bookings are excluded from eligible totals, and cancelled actual arrivals
remain counted. Event totals group by Event_id; Blackbook totals group by Person_id. A guest's
arrivals count their event visits through registrations, not their group's headcount. Existing
UI categories are derived, not stored: New Guest (0), First-time (1), Returning (2–4), Regular (5+).

Bad legacy CONVERSION links whose attendance belongs to a different guest or event are excluded
from arrival/performance projection. They do not credit the wrong person/event. Deletion protections
remain conservative and do not erase such legacy links automatically; resolve inconsistent records
with Sachit. No valid arrival or booking is rewritten by these read-side checks.

## Staff profiles, accounts and roles (approved 2026-12-14)

POST /staff/ (201) and PUT /staff/{staff_id} require ADMIN. Both accept fname, lname,
email, phone, hire_date, venue_id and role (internal values manager/door_staff). IDs are
server-owned; unknown fields, invalid dates/contacts/roles and missing venues are rejected.
Email/phone conflicts are checked across PERSON, including guests/promoters. Shared PERSON
contact changes appear on any existing profiles using that person. Writes commit together
or roll back on failure. Staff responses never include passwords or password hashes.

Create requires password (8–1024 characters) and atomically creates PERSON, STAFF, the
selected ADMIN/DOOR_STAFF marker and an active USER_ACCOUNT. Edit optionally accepts password;
omitted/null/empty preserves the existing hash, nonempty hashes a replacement or creates an
account if missing. Resetting a password never enables a disabled account. Passwords use the
existing Argon2 helper and USER_ACCOUNT.Pass_hash, not a new field. Password reset does not
revoke an already issued JWT; existing tokens last up to 30 minutes. Roles/account status are
read from the database on every protected request, so permission changes apply immediately
on the API; other browser sessions should sign in again to refresh their navigation.

The directory role filter changes only the view. Role changes require Edit Profile and
an explicit different role selection. Unchanged selection preserves existing dual staff roles;
changed selection replaces ADMIN/DOOR_STAFF markers, preserving promoter/guest profiles,
accounts and history. Removing one's own ADMIN role is blocked, as is removing ADMIN from
staff responsible for an event (reassign the events first). New ADMINs have the same rights
as existing ADMINs; Admin_level is not read by authorization and retains its nullable DB default.
Existing levels remain intact. Promoter is deliberately absent from staff role choices.
Visible UI labels now say ADMIN; internal manager role strings retain API compatibility.

## Promoter management handlers (2026-12-14)

GET /promoters/, GET /promoters/{id}, POST /promoters/ (201) and PUT /promoters/{id}
are ADMIN-only and return the same real contact/performance shape used by the directory.
Create/edit accept name, required email, optional alias and optional phone, matching the
updated UI. Blank optional alias/phone values become NULL. Create also requires password;
edit accepts an optional replacement password, as documented below. Full Name splits its first word into Fname
and the remainder into Lname; single-word names use Lname NULL. An unchanged visible name
preserves historical first/last boundaries. Each part fits PERSON's 50-character fields.

Contact conflicts are checked across PERSON; supplied IDs/unknown fields are rejected.
Updates preserve registration history, role/profile IDs and other profiles. Create saves
PERSON, PROMOTER and USER_ACCOUNT atomically. Password handling is documented below. The existing Add/Edit UI now calls these handlers and uses server-generated IDs.

## Real dashboard events and totals (2026-12-14)

GET /analytics/overview allows ADMIN/promoter and denies door-only users. Both receive global
counts total_guests, total_promoters, total_venues and total_upcoming_events. The latter counts
status 1 (Scheduled), independently of the saved date. ADMIN additionally receives total_events,
total_check_ins (raw attendance rows), total_registrations and total_arrivals (canonical metrics).
Promoter responses expose no peer booking totals or contacts.

GET /analytics/dashboard allows the same roles and returns next_event, scheduled_events and
completed_events. Scheduled events sort by date/time/ID, with unknown dates/times last; the
first is the next-event card. Completed events use status 3 only, latest six by date/ID,
returned oldest to newest for the UI's last 2/4/6 selector. No new event status is introduced.
Registration progress uses the linked VENUE.Capacity for this MVP. Unknown capacity displays
unavailable. ADMIN metrics include all bookings; promoter metrics include only their own
credited registrations/arrivals. Cancellation after arrival retains credit. Zero-data events
remain real zeros. Frontend widgets support loading, empty, error/retry and account-scope
changes without demo fallback; Sajan's layout/CSS is retained.

## Sachit's database checklist for this change

No new tables, columns, migration or stored procedures are needed for these handlers.
USER_ACCOUNT.Pass_hash already stores the Argon2 hash; has_account and guest categories are
response/calculated values, not new columns. Dashboard targets come from VENUE.Capacity.
Project DDL.sql corrects PROMOTER.Promoter_id declaration order to INT AUTO_INCREMENT for
fresh schema creation, with a Sachit comment. Do not ALTER/rebuild an existing table for this
syntax correction. Verify the prior event-field and guestlist uniqueness migrations and the
existing PERSON/STAFF/ADMIN/DOOR_STAFF/PROMOTER/USER_ACCOUNT tables before live use.
Sachit's MySQL database and concurrent MySQL behavior have not been verified.


## Final three UI connections (2026-12-14)

Promoter Add/Edit calls POST /promoters/ and PUT /promoters/{id}. Forms await confirmation,
retain values/errors on failure and block repeated saves/closing while pending. Alias and
phone remain optional; email is required and password controls now match Staff. Saved responses supply
real IDs and metrics; editing preserves identity/history, then refreshes the profile history.

Events reads /analytics/events plus the existing venue options, showing each event's real
Registered/Arrivals totals. ADMIN receives all metrics; promoters receive their own credited
metrics under the existing API policy. Creates refresh the list for authoritative new-event
counts; contact-only event edits preserve existing counts. Counts never use mock guestlists.

Blackbook reads /analytics/guests for per-person metrics and attended/returning summary counts.
Profiles lazily read /analytics/guests/{person_id}; status codes are translated only for display.
Cancelled arrivals retain credit. Real zeroes remain zero; unavailable/malformed data never
becomes zero or an empty history. History errors support retry and block deletion until history
has loaded; the backend still independently protects reservations and attendance. Guest contact
CRUD remains usable if only statistics fail. Account changes and profile switches discard stale
requests/results. Sajan's layouts/styles are retained. No new DDL/procedure/migration is needed.

All three code connections are implemented; real local MySQL setup/migration and full database
smoke testing remain necessary before claiming deployment is working. No live polling is added.


## Promoter sign-in accounts (approved 2026-12-14)

ADMIN-created promoters now require email and password (8–1024 characters). POST /promoters/
creates PERSON, PROMOTER and active USER_ACCOUNT in one transaction; any failure rolls back
all three. Full Name still uses the approved first-word/remainder mapping. Single-word names
also display correctly after sign-in. Alias/phone remain optional. New accounts receive only
the promoter role, with the existing Overview/Events/own Guestlists permissions.

PUT /promoters/{id} requires email and accepts optional password: omitted, null or empty
preserves the current hash; nonempty replaces it or creates an active account for a legacy
profile that lacks one. A reset never enables an existing disabled account. Other roles,
profile IDs and booking/attendance history are preserved. Contact edits can change the login
email; responses never include passwords/hashes. Passwords are not trimmed. Existing JWTs
remain valid until expiration (up to 30 minutes); password reset adds no token revocation.

Sajan's form grid, styles, profile flow and save/error/pending behavior are retained. Create
shows required Password; edit shows blank optional New Password. Email is required on both
forms so existing accounts retain a login identifier; legacy missing email must be supplied
when saving. For an existing promoter without an account, ADMIN can edit and set a password.

Sachit: no DDL changes, new password column, migration or stored procedure is required.
Hashes use the existing Argon2 helper and USER_ACCOUNT.Pass_hash; Is_active is preserved on
password resets. Existing profiles are not automatically assigned passwords or backfilled.
Automated verification uses an isolated database, not the user's live MySQL records.
