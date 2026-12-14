# Social HQ frontend

The React/Vite website provides role-based navigation, forms and reporting for Social HQ.
It calls the FastAPI backend for saved data and uses Recharts for dashboard charts.

## Run locally

Requirements: Node.js 22.12 or newer, npm, and a running backend.
From this folder:

```sh
npm ci
cp -n .env.example .env
npm run dev
```

Open the address printed by Vite, normally [http://localhost:5173](http://localhost:5173).
Sign in with an existing application account. See the [main setup guide](../README.md)
for database, backend and first-account setup. `cp -n` preserves an existing `.env`.

## Configuration

| Setting in `.env` | Purpose | Default |
| --- | --- | --- |
| `BACKEND_URL` | API server targeted by Vite's development proxy. | `http://127.0.0.1:8000` |
| `VITE_API_BASE_URL` | API prefix used by the browser; set before building. | `/api` |

The development proxy removes `/api` before forwarding a request. Restart Vite after
changing configuration. MySQL credentials and JWT signing secrets belong in the backend,
not in this folder. Browser-facing `VITE_` values are public build configuration.

## Navigation and source layout

- `src/pages/`: Overview, Events, Guestlists, Blackbook, Promoters, Venues, Staff and Check-in.
- `src/components/`: shared controls, tables, dialogs and forms.
- `src/api/`: API requests and response adapters.
- `src/context/`: authentication and shared application context.
- `src/config/`: role permissions and status mappings.
- `src/App.jsx`: routes; `src/App.css`: application styling.

ADMINs manage the directory and operations screens. Promoters see Overview, Events and
their own Guestlists. Door Staff use Check-in. Navigation follows account permissions;
the backend also enforces access independently.

In Guestlists, Add Guest searches the Blackbook by name or phone. Select an existing
profile, or choose Create new guest after an empty search to create and register someone
without leaving the popup. Only first name, last name and phone are required.

Authentication uses an in-memory token. Refreshing the page requires signing in again.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm test` | Run frontend tests. |
| `npm run lint` | Check JavaScript and JSX. |
| `npm run build` | Create the production bundle in `dist/`. |
| `npm run preview` | Preview the production bundle locally. |

## Production API connection

The development proxy does not ship with the build or run under `npm run preview`.
Configure the web host to forward `/api/*` to the backend while stripping `/api`, or set
`VITE_API_BASE_URL` to the API's full address before building. For a separate API origin,
include the website's origin in the backend's `CORS_ORIGINS`. The host must also serve
`index.html` for application routes such as `/guestlists`.
