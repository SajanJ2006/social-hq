# Social HQ

Social HQ is a nightclub management web application for organizing events, guestlists,
guest profiles, promoters, staff, venues and VIP tables. It connects a React interface
to a FastAPI backend and a MySQL database.

## Features and access

| Role | Available features |
| --- | --- |
| ADMIN | Dashboard, event management, guestlists, Blackbook profiles and attendance history, promoter performance, staff accounts, venues, VIP tables and check-in. |
| Promoter | Dashboard, event viewing, own guestlist registrations and own performance. Can search basic Blackbook contacts and create guests while registering them. |
| Door Staff | Check-in for Active events, including recorded arrival times and group sizes. |

Guestlist registration supports searching returning guests by name or phone, or creating
a guest and registering them in the same popup. Deletion controls protect linked booking
and attendance history. Venue capacity determines event capacity.

## Project layout

- [`frontend/`](frontend/README.md): React/Vite website, pages, reusable components and API connections.
- [`backend/`](backend/README.md): FastAPI routes, validation, authentication and database operations.
- [`sql-ddl/`](sql-ddl/): database schema, migrations and reference SQL.
- [`requirements.txt`](requirements.txt): backend Python dependencies.

## Requirements

- Python 3.12 or newer.
- Node.js 22.12 or newer, with npm.
- A running MySQL server and access to create or use a database.
- A MySQL client, such as MySQL Workbench, for importing the schema.

MySQL Workbench manages connections; the MySQL server stores the data. Separate local
servers hold separate data. To share data, backend instances must connect to the same database.

## Local setup

Run the following commands from the repository root unless a step says otherwise.

### 1. Prepare the database

For a new installation, create a database, select it, and execute
[`sql-ddl/Project DDL.sql`](sql-ddl/Project%20DDL.sql) using your MySQL client. For example:

```sql
CREATE DATABASE social_hq;
USE social_hq;
```

Then run the DDL file in that selected database. The application does not create tables
automatically. For an existing database, review the applicable files in
[`sql-ddl/migrations/`](sql-ddl/migrations/) instead of rerunning the table-creation script.
The current API does not require installing `stored-procedures.sql`.

### 2. Configure the backend

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n backend/.env.example backend/.env
```

Edit `backend/.env` with your MySQL host, port, database name, username and password.
Set `JWT_SECRET_KEY` to a generated secret; you can generate one with:

```sh
python -c "import secrets; print(secrets.token_hex(32))"
```

`cp -n` preserves an existing configuration file. Database credentials belong only in the
backend configuration. See the [backend guide](backend/README.md) for configuration details
and the one-time first-ADMIN setup. There is no public signup or default login account.

### 3. Start the backend

In a terminal with the virtual environment activated:

```sh
uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

API: [http://127.0.0.1:8000](http://127.0.0.1:8000)

Interactive API documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### 4. Start the frontend

Open a second terminal at the repository root:

```sh
cd frontend
npm ci
cp -n .env.example .env
npm run dev
```

Open the address printed by Vite, normally [http://localhost:5173](http://localhost:5173),
and sign in with an application account. The default frontend configuration forwards
`/api` requests to `http://127.0.0.1:8000`. If your backend runs elsewhere, update
`BACKEND_URL` in `frontend/.env` and restart Vite.

After signing in, use the sidebar to navigate. Start with a venue, then add promoters
and events before registering guests. Check-in requires the event's status to be Active.
Refreshing the browser clears the current sign-in session.

## Checks

Backend, from the repository root with the virtual environment activated:

```sh
python -m pip install -r backend/requirements-test.txt
python -m pytest backend/tests -q
```

Frontend, from `frontend/`:

```sh
npm test
npm run lint
npm run build
```

Backend tests use an isolated SQLite database; frontend tests simulate API responses.
Test the running website with MySQL as well to verify your local configuration.

## Hosting and troubleshooting

For production, build the frontend and serve `frontend/dist/`. Configure an `/api` reverse
proxy to the backend, or set `VITE_API_BASE_URL` before building and configure backend
`CORS_ORIGINS`. The Vite development proxy is not included in the production build.

If requests fail, confirm that MySQL and the API are running, the backend configuration
matches the intended database, and the frontend points to the API address. MySQL credentials
are different from Social HQ sign-in credentials. A response from the API root confirms
the server is running; a successful authenticated database request verifies database access.
