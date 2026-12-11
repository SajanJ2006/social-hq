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
