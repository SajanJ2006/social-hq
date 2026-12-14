# Social HQ backend

The FastAPI service handles authentication, permissions, validation and MySQL persistence
for Social HQ. It serves event and guest management, guestlists, check-in, promoters,
staff, venues, VIP tables and dashboard/attendance analytics.

## Configure and run

With Python 3.12 or newer, run from the repository root:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n backend/.env.example backend/.env
```

`cp -n` preserves an existing file. Edit `backend/.env`:

| Setting | Purpose |
| --- | --- |
| `DB_HOST`, `DB_PORT` | Address and port of the MySQL server. |
| `DB_NAME` | Existing database containing the application tables. |
| `DB_USER`, `DB_PASSWORD` | MySQL connection credentials. |
| `JWT_SECRET_KEY` | Secret used to sign authentication tokens. |
| `CORS_ORIGINS` | Comma-separated frontend origins allowed to call the API. |

Generate a signing secret with `python -c "import secrets; print(secrets.token_hex(32))"`.
Environment variables override `backend/.env`, which takes precedence over a root `.env`.
See the [main setup guide](../README.md) for schema initialization. The API does not apply
DDL or migrations automatically, and does not require the legacy stored procedures.
If `mysqlclient` fails to build, install your platform's MySQL client development
libraries and `pkg-config`, then retry dependency installation.

```sh
uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Open [API docs](http://127.0.0.1:8000/docs) for endpoint descriptions, request schemas
and interactive testing. Requests sent from these docs affect the configured database.

## First ADMIN account

A new database has no application accounts. For a fresh installation only, run the
following from the repository root with the virtual environment activated and the
backend configured. It prompts for account details and stores an Argon2 password hash.
It stops if an ADMIN already exists.

```sh
PYTHONPATH=backend python -c '
from getpass import getpass
from datetime import date
from sqlalchemy import select
from database import SessionLocal
from models import Person, Staff, Admin, UserAccount
from routers.auth import hash_password
from schemas import GuestInput

with SessionLocal.begin() as db:
    if db.scalar(select(Admin.staff_id).limit(1)) is not None:
        raise SystemExit("An ADMIN already exists. Use the existing account.")
    details = GuestInput(fname=input("First name: "), lname=input("Last name: "),
        email=input("Email: "), phone=input("Phone: "))
    if details.email is None:
        raise SystemExit("An email is required to sign in.")
    password = getpass("Password: ")
    if not 8 <= len(password) <= 1024 or password != getpass("Confirm password: "):
        raise SystemExit("Use 8-1024 characters and matching passwords.")
    person = Person(**details.model_dump(include={"fname", "lname", "email", "phone"}))
    db.add(person)
    db.flush()
    staff = Staff(person_id=person.person_id, hire_date=date.today())
    db.add(staff)
    db.flush()
    db.add_all([Admin(staff_id=staff.staff_id), UserAccount(person_id=person.person_id,
        password_hash=hash_password(password), is_active=True)])
print("ADMIN account created. Sign in through the website.")
'
```

There is no public signup. After signing in, create a venue and use Staff or Promoters
to create additional accounts. Passwords are required on creation; leaving the password
blank while editing preserves it. MySQL connection credentials are separate from these
application accounts.

## API and source navigation

- `main.py`: application startup, CORS and router registration.
- `routers/`: endpoints grouped by resource; authentication lives in `routers/auth.py`.
- `schemas.py`: request/response fields and validation; `models.py`: SQLAlchemy mappings.
- `database.py`: configuration and database sessions.
- `*_service.py`: shared registration, analytics and deletion rules.
- `tests/`: isolated API and database tests.

Use `POST /auth/login` to receive an `access_token`. In `/docs`, click Authorize and paste
that token without quotation marks. Protected requests use `Authorization: Bearer <token>`.
Tokens expire after 30 minutes. ADMIN, promoter and Door Staff access is checked on the
server; the internal API role name `manager` corresponds to the visible ADMIN role.

Guest searches return basic contact fields only. New-guest creation and event registration
save together. Registrations are unique per guest/event; check-in requires an Active event.
Cancellation preserves recorded arrivals, and deletion is blocked when linked history exists.
The interactive API docs are the reference for routes, required fields and response codes.

## Tests

From the repository root with the virtual environment activated:

```sh
python -m pip install -r backend/requirements-test.txt
python -m pytest backend/tests -q
```

Tests use isolated SQLite databases and do not connect to the configured MySQL database.
They verify application behavior; test the running app against MySQL to verify deployment
configuration and schema compatibility.
