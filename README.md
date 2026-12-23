# SOCIAL HQ

### Business operations. Centralized.

**A full-stack CRM and business operations management platform for event-driven businesses.**

SOCIAL HQ brings customer relationships, event management, registration workflows, venue operations and performance analytics into one database-backed workspace. Managers can track activity across multiple venues, review customer and promoter histories, and coordinate event arrivals through a centralized interface.

![Social HQ command center displaying upcoming events, customer totals, event performance and promoter rankings](docs/social-hq/screenshots/dashboard.webp)

> Product screenshots use a fictional demonstration dataset. They do not represent actual customers, live business activity or production usage.

## Platform capabilities

| Module | Capabilities |
|---|---|
| Command Center | Upcoming event overview, registration targets, key metrics and performance charts |
| Event Management | Create and manage events, schedules, venue assignments and event statuses |
| Customer CRM | Searchable customer directory, profiles, registration history, birthdays and repeat attendance |
| Registration | Event guestlists, promoter attribution, registration status and search |
| Check-in | Verify registrations, record group sizes and track arrivals |
| Performance Analytics | Event comparisons, promoter rankings, customer conversion and historical performance |
| Venue Management | Venue capacity, VIP table configurations and seating |
| Staff Management | Staff directory, role management and venue assignments |

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite, React Router, Recharts |
| Backend | Python, FastAPI, SQLAlchemy, Pydantic |
| Database | MySQL, relational SQL schema |
| Authentication | JWT authentication, Argon2 password hashing |
| Testing | Pytest, Vitest, React Testing Library |

## Product gallery

### Customer relationship management

The Blackbook module maintains customer profiles and connects individual customers to registrations, attendance and conversion history.

![Customer CRM directory with individual registration, arrival and conversion metrics](docs/social-hq/screenshots/customer-directory.webp)

[View individual customer profile](docs/social-hq/screenshots/customer-profile.webp)

### Event operations

Manage event schedules and registrations, with live check-in workflows that track actual attendance and group sizes.

![Event management dashboard with scheduled, active and completed events](docs/social-hq/screenshots/events.webp)

[View guestlist management](docs/social-hq/screenshots/guestlists.webp) · [View guest check-in](docs/social-hq/screenshots/check-in.webp)

### Performance analytics

Compare bookings against arrivals and evaluate promoter performance through aggregate metrics, rankings and individual histories.

![Promoter performance dashboard and leaderboard](docs/social-hq/screenshots/promoter-analytics.webp)

### Venue and staff management

Configure venue capacities and VIP tables, and organize staff assignments across multiple locations.

![Venue management directory with capacity and VIP table configurations](docs/social-hq/screenshots/venues.webp)

[View staff management](docs/social-hq/screenshots/staff.webp)

## System architecture

```mermaid
flowchart TD
    A["React + Vite<br/>Application interface"] <-->|HTTP / JSON| B["FastAPI + Python<br/>API and business logic"]
    B <-->|SQLAlchemy ORM| C[("MySQL<br/>15 relational tables")]
```

The frontend handles interactive application workflows and visualizations. FastAPI exposes the backend services and request validation, while SQLAlchemy connects the application to MySQL. Authentication and role-based access controls distinguish administrative, promoter and door-staff workflows.

### Relational database design

The database uses primary keys, foreign keys and uniqueness constraints to connect operational records rather than storing disconnected lists. The following diagram illustrates selected relationships in the implemented schema (not the complete ERD).

```mermaid
erDiagram
    PERSON ||--o| GUEST : "guest profile"
    PERSON ||--o{ PROMOTER : "promoter profile"
    PERSON ||--o{ STAFF : "staff profile"
    VENUE ||--o{ EVENT : hosts
    VENUE ||--o{ VENUE_TABLE : contains
    GUEST ||--o{ GUESTLIST : registers
    EVENT ||--o{ GUESTLIST : receives
    PROMOTER ||--o{ GUESTLIST : attributes
    GUEST ||--o{ ATTENDANCE : checks_in
    EVENT ||--o{ ATTENDANCE : records
    GUESTLIST ||--o{ CONVERSION : links
    ATTENDANCE ||--o{ CONVERSION : links
```

The full schema contains 15 relational tables, including identity and user account records, role-specific staff records, event management, guestlists, attendance, conversions, reservations and venue table configurations.

See [database schema](sql-ddl/Project%20DDL.sql) and [stored procedures](sql-ddl/stored-procedures.sql).

## Showcase dataset

The screenshots were captured using the working application with synthetic records in a separate local demonstration database.

| Entity | Demo records |
|---|---:|
| Customer profiles | 1,500 |
| Guestlist entries | 5,000 |
| Promoters | 40 |
| Events | 60 |
| Venues | 3 |
| Staff members | 24 |
| VIP tables | 60 |

The dataset includes historical and upcoming events, registration statuses, and linked attendance records for demonstrating conversion analytics. All customer and operational records are fictional; the dataset is not a claim of production scale or business results.

## Repository structure

```text
social-hq/
├── backend/             # FastAPI app, routers, models, services and tests
├── frontend/            # React application
├── sql-ddl/             # Database schema, migrations and stored procedures
├── requirements.txt     # Python dependencies
└── docs/social-hq/      # Showcase screenshots and local setup guide
```

## Run locally

Requirements: Python, Node.js/npm and MySQL.

See the [local setup guide](docs/social-hq/local-setup.md) for database initialization, environment configuration and starting both services. The [backend documentation](backend/README.md) provides additional project-specific details.

When running locally:

- Frontend: `http://localhost:5173`
- API: `http://127.0.0.1:8000`
- Interactive API documentation: `http://127.0.0.1:8000/docs`

## Project context

Developed as a collaborative CPSC 471 Database Management Systems project at the University of Calgary, Fall 2026, with the goal of translating real operational workflows into a relational database-backed application.

---

**SOCIAL HQ** — Stay Social.
