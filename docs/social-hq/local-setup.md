# Local setup

Run from a local repository clone. Use a new, empty MySQL database for this setup; do not import the schema into an existing populated database.

## 1. Install Python dependencies

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

MySQL client development libraries may be needed to build `mysqlclient` on your system.

## 2. Set up a local MySQL database

Start your MySQL server. In the MySQL monitor (`mysql -u root -p`), create a fresh database and local application account. Replace the example password with a unique strong password before executing the SQL.

```sql
CREATE DATABASE social_hq_local
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'social_hq_local_app'@'localhost'
  IDENTIFIED BY 'REPLACE_WITH_YOUR_LOCAL_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON social_hq_local.*
  TO 'social_hq_local_app'@'localhost';

EXIT;
```

From the repository root in your terminal:

```bash
mysql -u root -p social_hq_local < "sql-ddl/Project DDL.sql"
```

Refer to the existing [backend README](../../backend/README.md) for any additional migration or stored-procedure requirements for your revision.

## 3. Configure the backend

Copy the environment template if you do not already have a local configuration:

```bash
cp -n backend/.env.example backend/.env
python -c "import secrets; print(secrets.token_hex(32))"
```

Edit `backend/.env` to match your own local database. Set the JWT secret to the generated random value, not a shared example value.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=social_hq_local
DB_USER=social_hq_local_app
DB_PASSWORD="YOUR_LOCAL_PASSWORD"
JWT_SECRET_KEY=YOUR_GENERATED_RANDOM_SECRET
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Never commit the real `.env`, passwords, tokens, or database exports.

## 4. Initialize an administrator

A fresh database contains no accounts. Create a local administrator using the existing backend account-setup workflow or the following one-time bootstrap. This example uses the database schema and Argon2 password hashing. It refuses to operate on any database other than the new local database and refuses to create an account if an account already exists.

Run from the repository root with the virtual environment active:

```bash
PYTHONPATH=backend DB_NAME=social_hq_local python - <<'PY'
from datetime import date
from getpass import getpass
from pwdlib import PasswordHash
from sqlalchemy import text
from database import engine

if engine.url.database != "social_hq_local":
    raise SystemExit("Refusing to modify a different database.")

password = getpass("Choose a local admin password: ")
if not 8 <= len(password) <= 1024:
    raise SystemExit("Password must be 8–1024 characters.")
if password != getpass("Confirm password: "):
    raise SystemExit("Passwords do not match.")

with engine.begin() as conn:
    if conn.execute(text("SELECT DATABASE()")).scalar() != "social_hq_local":
        raise SystemExit("Unexpected database.")
    if conn.execute(text("SELECT COUNT(*) FROM USER_ACCOUNT")).scalar():
        raise SystemExit("An account already exists. No changes were made.")

    person = conn.execute(text("""
        INSERT INTO PERSON (Fname, Lname, Email, Phone, Created_at)
        VALUES ('Demo', 'Admin', 'admin@example.com', '0000000001', :created)
    """), {"created": date.today().isoformat()}).lastrowid

    staff = conn.execute(text("""
        INSERT INTO STAFF (Person_id, Hire_date) VALUES (:person, :hired)
    """), {"person": person, "hired": date.today()}).lastrowid

    conn.execute(text("""
        INSERT INTO `ADMIN` (Staff_id, Admin_level) VALUES (:staff, 1)
    """), {"staff": staff})

    conn.execute(text("""
        INSERT INTO USER_ACCOUNT (Person_id, Pass_hash, Is_active)
        VALUES (:person, :hash, TRUE)
    """), {"person": person, "hash": PasswordHash.recommended().hash(password)})

print("Local administrator created: admin@example.com")
PY
```

Use the email and the password you chose at the sign-in screen. This bootstrap is for local development and should not be used to provision production accounts.

## 5. Start the backend

In the first terminal, from the repository root:

```bash
source .venv/bin/activate
DB_NAME=social_hq_local uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

## 6. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite local URL printed in the terminal (normally http://localhost:5173). The backend's interactive API documentation is normally available at http://127.0.0.1:8000/docs.

## 7. Demo data

A fresh database is intentionally empty apart from the administrator. The public screenshots use a separately seeded fictional dataset, not the empty installation or production records. No database export, real customer information, password or JWT secret is included in this documentation package.

See the existing frontend and backend documentation for test and build commands specific to the repository revision.
