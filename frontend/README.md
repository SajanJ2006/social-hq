# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## API sign-in integration

Sign-in now calls `POST /auth/login`; demoUsers.js is no longer used for authentication. Sajan's layout/styles are retained. Dashboard cards and event widgets now use real data; see below.

From this folder:

```sh
npm ci
cp .env.example .env
npm run dev
```

Set `BACKEND_URL` in frontend/.env to the reachable **API server** address (default http://127.0.0.1:8000). Do not put MySQL credentials here. The browser calls /api/auth/login and Vite forwards it to /auth/login. Restart Vite after changing configuration. A remote MySQL database alone is insufficient: a reachable backend must connect to it.

The existing account must have a PERSON row, USER_ACCOUNT credentials, and an application role. There is no public signup; ADMIN staff creation now creates the staff sign-in account. A failed login preserves the entered fields and displays the API error. Network/server errors are distinct from invalid credentials. Submissions are disabled while waiting, with a 15-second timeout and no automatic retry.

The JWT is held in memory, not browser storage. This preserves the existing UI behavior: refreshing the page requires signing in again. Sign Out clears the in-memory session; the backend's stateless JWT is not revoked. `useAuth().request(path, options)` attaches the token for protected JSON API calls and clears the session after a 401 response. All returned roles are used for navigation permissions. The existing manager/promoter/door-staff order determines the header's display role. Managers/promoters land on Overview; door staff land on Check-in.

Checks: `npm test`, `npm run lint`, `npm run build`. Tests simulate HTTP responses and exercise the real form/context/routing. Actual database verification requires Sachit's API, its configured database, and a known valid account.

For deployment, Vite's development proxy does not ship with the build. Configure the host to forward /api/* to the API (stripping /api), or set VITE_API_BASE_URL to the full API address before building and allow your frontend origin in backend CORS. Only connect credentials to a trusted API; use HTTPS outside a trusted local development environment.

## Event management (approved 2026-12-13)

Events now loads /events/ and /venues/ using the signed-in request helper. Create and Edit send the exact DDL event field names to POST /events/ and PUT /events/{Event_id}. The form retains readable labels and existing styling. Staff_id is filled from the signed-in manager for creation; editing preserves the existing responsible manager when available. There is no event-capacity input: Venue Capacity is read from the selected venue.

Status values: 0 Canceled, 1 Scheduled, 2 Active, 3 Completed. Event_type labels are provisional: 1 Rap, 2 EDM, 3 House, 4 R&B. Legacy null status/time values display as not set; edits require explicit valid values. No missing values are invented. The required database migration is documented in backend/README.md and must be reviewed/applied by Sachit before using this code with his database.

The screen no longer uses mockEvents or pretends a failed save succeeded. API failures retain the open form and its inputs. Protected event deletion is connected through the existing confirmation dialog; linked bookings/attendance prevent deletion. Registered/Arrivals columns use /analytics/events, with ADMIN-all/promoter-own counts. The dashboard is connected as documented below.


## Guestlists (approved 2026-12-13)

The existing Guestlists page now reads GET /guestlist/, GET /events/, and
GET /guestlist/promoters through the authenticated request helper. It no longer uses
DataProvider's mock guestlists/guests/events. Its layout, forms, search, filters and
confirmation dialogs are retained. Create/edit/delete operations update the screen only
after a successful API response; errors preserve entered data, and pending operations
prevent repeated submissions.

New registrations use real event/promoter IDs. Promoter accounts are locked to their
own ID and see their own entries; managers can choose among actual promoters. The form
can create a new guest using name and phone, or reuse a guest by phone without changing
their profile. A different name requires confirmation. Manager-only Blackbook remains
the place for profile editing and private notes.

Readable Registered/Cancelled values map to PROVISIONAL guestlist integers 1/0 in
src/config/guestlists.js; EVENT status is separate. Cancellation remains available after
arrival. Delete is disabled after arrival and the backend independently enforces this.
Actual arrivals remain counted after cancellation; cancelled unarrived entries do not
contribute to conversion totals. Group size is a separate attendance measure. Page
statistics refresh on loading and successful writes, without live polling.

Backend routes and Sachit's duplicate-prevention migration are documented in
backend/README.md. The new migration adds no columns and rewrites no statuses.
Promoter performance and the dashboard promoter card are documented below.
Dashboard widgets now use the real endpoints documented below.
Check-in integration is documented below. Blackbook's attendance/history connection is documented below. Creating a guest
through registration makes it visible when Blackbook next loads from the API.


## Check-in (approved 2026-12-13)

Check-in no longer uses DataProvider's mock events/guests/guestlists. It loads operational
active-event metadata from /guestlist/check-in/events, then the selected event's real
registrations from /events/{event_id}/guestlist. Managers and door staff have access;
door staff do not need venue-management or Blackbook permissions.

The existing design and controls are retained. Confirm Arrival posts a numeric group_size
to /guestlist/{entry_id}/arrive and displays the saved group size and server timestamp.
Backend validation also enforces Active-only events (status 2) and rejects duplicate or
cancelled registrations. Group size includes the registered guest. Arrivals/conversion
count registrations, while admitted people sum actual group sizes; cancellation after
check-in does not erase those results. Missing historical sizes/times are not fabricated.

Loading/saving/error states do not fall back to mock data. A pending confirmation prevents
duplicate submissions, event switching and closing the modal. Conflict/uncertain results
reload server state without automatic write retries. A successful arrival whose refresh
fails is explicitly reported as saved. Reloading the browser still requires signing in
again, after which saved arrivals reload. Event switching reloads its guestlist; there is
no cross-session live polling. No active events produces an empty-state message.

No new migration is introduced here; verify the previous migrations with Sachit. Promoter performance and dashboard integration are documented below. Blackbook
attendance/history UI connections are documented below.


## Promoter performance and rankings (approved 2026-12-13)

The manager Promoters page now loads /analytics/promoters and lazily loads profile/event
history from /analytics/promoters/{promoter_id}. Sajan's layout, leaderboard, sorting,
search, cards and profile table are retained. Counts come from the backend, including
zero-booking promoters; client code no longer calculates them from mock guestlists.
Unknown admitted totals display a dash/unavailable, and API failures show errors/retry
instead of empty history or invented zeros. Promoter Add/Edit controls remain
connected to the existing backend create/edit handlers, as documented below. Protected deletion is connected.

The dashboard Top Promoters card uses /analytics/promoters for managers. Promoters instead
request /analytics/promoters/me and see Your Performance, their own totals and a link to
their guestlist. They receive no team ranks or peer records. Cached rows are gated to the
current account scope and pending old requests are discarded. Personal results are not
labelled as global rank one. The remaining overview totals, event information and charts
now use real data as documented below.

Registrations include status 1 OR already-arrived bookings, preserving credit after
cancellation. Arrivals count registrations; attendance sums actual party sizes. Rankings
use arrivals, conversion, bookings, then stable promoter ID. Event histories use exact
Event_id/Event_name/Event_date data names and do not fabricate missing dates or party
sizes. These are all-time totals with no automatic cross-session polling.

No new migration or stored-procedure installation is needed. Refer to backend/README.md
for the current API contract and the legacy-procedure warning. Sachit's live database,
previous migrations and configuration still require verification.


## Existing delete controls (approved 2026-12-13)

Event, Blackbook guest, promoter, staff, venue and VIP-table delete buttons now make authenticated DELETE
requests. Sajan's Staff and Venues screens/components/styling have been brought in from UI, retaining
his layouts while replacing their mock directories with real API records. Staff creation/editing
including approved role/password changes is now connected below. Venue/VIP-table
creation/editing is connected. All staff roles are
preserved in the directory, including manager + door staff on the same profile. Missing hire dates
are shown as Not set.

Confirmations retain the existing ConfirmDialog design. Rows/totals change only on API success.
Failures show the server reason without removing the record. Confirmation cannot be submitted twice
or dismissed while a request is pending. Data loads have error/retry states and never fall back to mocks.
Lists on other open pages/sessions refresh when revisited/reloaded; no live polling was added.

Managers alone use these six deletion controls. Existing guestlist deletion still supports managers
and owning promoters before check-in. API checks independently protect all linked registration,
attendance and reservation history, even when UI data is stale. Venue deletion also blocks linked
staff and tables; staff cannot delete themselves or remove an event's responsible manager.

Staff/promoter deletion preserves the contact, account and other profiles. Guest deletion cleans up
PERSON only if it is no longer shared by staff, promoters or an account. An account with no remaining
role cannot sign in. This feature adds no reservation/account/promoter-company delete UI.
No new migration/procedure installation is needed; see backend/README.md for Sachit's schema checks.


## UI branch merge (2026-12-13)

Merged UI through 71ac84d, including Sajan's staff, venue and VIP-table form components,
DataProvider filename correction/data additions, door-staff home redirect, and access-denied
button styling fix. Existing API-connected event/staff/venue screens and protected deletion
were preserved during conflict resolution; incoming mock handlers do not replace them.
At the merge checkpoint, staff/venue/table and promoter create/edit integrations were unfinished.
Venue/table and full staff create/edit have since been connected below.
Promoter create/edit frontend connections have since been completed below. Only features
present on the UI branch are integration scope; absent reservation, promoter-company or
account-creation screens are not assumed to be required new UI. No new API/SQL feature
is implemented by this merge.


## Venue and VIP-table creation/editing (2026-12-13)

Sajan's existing venue/table forms, fields, layout, cards and profile dialogs are retained. Add Venue,
Edit Venue, Add Table and Edit Table now call the real API. Table number remains read-only on edit.
The API adapter sends only editable fields, takes venue/table identity from the selected record/URL,
and validates the returned saved identity. No fake IDs or local-only writes are used.

On a confirmed save, directory/profile data and capacity/table/seat totals update, and reopening
or revisiting loads the persisted data. Venue renaming preserves associated events through Venue_id.
New venues appear in Events when its venue options next load. No live cross-session polling is added.
Unknown legacy capacities/seating display dashes, and missing values become blank edit inputs.

Forms await the API, retain inputs and show server errors on failure. Pending saves disable fields,
cancel/close and repeated submission; no automatic write retry is performed. An uncertain result
asks the user to reload and check saved state before retrying. Venue/table validation and protected
seating rules are enforced independently by the backend, including reservation party-size protection.
No CSS/design changes, reservation UI, or new out-of-scope features were introduced. No new migration
or stored procedure is required; see backend/README.md for Sachit's schema/data checks.


## Staff creation/editing and ADMIN labels (2026-12-14)

Add Staff and Edit Profile use POST /staff/ and PUT /staff/{staff_id}, with server-owned IDs,
actual venue choices and the existing form design. Create requires a password and creates an
active sign-in account. Edit's optional New Password is always blank initially; leaving it
blank preserves the existing password. Passwords are sent only on create/explicit reset and
stored by the backend as Argon2 hashes in the existing USER_ACCOUNT table, never returned.
Existing disabled accounts stay disabled. API errors keep the form/inputs; pending saves
block duplicate submissions and closing. Saved rows/profile/totals use the server response.

The directory role dropdown only filters records. Edit Profile allows ADMIN/Door Staff role
changes; Promoter is not a staff choice. Unchanged selection preserves dual staff roles;
changed selection replaces staff-role markers while preserving unrelated profiles/accounts.
Self-demotion and demotion of an event's responsible ADMIN are blocked by the API.
Visible Manager labels are now ADMIN, with identical permissions; internal manager role codes
remain for compatibility. Other active sessions refresh navigation after signing in again.

## Real dashboard data (2026-12-14)

Both ADMIN and promoter overview count cards read /analytics/overview: actual guests,
promoters, venues and Scheduled-event count. Global count cards reveal no peer contact or
booking details. /analytics/dashboard supplies the next scheduled event, its registration
progress against VENUE.Capacity, the scheduled-events table and Completed-event chart.
Scheduled status (1) is authoritative; no extra today/future-date rule is added. Chart windows
select the latest 2/4/6 Completed (3) events. ADMIN sees all credited bookings; promoters see
only their own registrations/arrivals. Unknown capacity/date values are not invented.

Top Promoters still shows ADMIN rankings or only the signed-in promoter's own performance.
All dashboard widgets have loading/error/empty states, errors support retry, and previous
account data is hidden immediately on scope changes. No demo fallback or new CSS/layout was
introduced. Updates from another session require revisiting/reloading; no live polling.

## Final promoter, Events and Blackbook connections (2026-12-14)

Add Promoter/Edit Profile now save through POST /promoters/ and PUT /promoters/{id}. The
existing form layout remains; alias/phone may stay blank, while email is required. Name validation
matches PERSON's first-word/remainder limits. Saved server IDs and performance totals update
the directory/rankings; edited profiles reload real event history. Failures retain inputs and
show errors. Pending saves disable fields, close/cancel and duplicate submission. An uncertain
result asks for a directory reload before retrying; writes never retry automatically.
Creating a promoter now requires a password and creates their sign-in account; see below.

Events now reads /analytics/events with venue options. Registered/Arrivals show actual per-event
numbers, including zero; ADMIN sees all and promoters see only their own credited bookings.
Creating an event refreshes authoritative counts, while ordinary metadata edits retain the
existing counts. Read failures show retry, never demo totals. Existing DDL names, forms,
filters, venue capacity and protected deletion are retained.

Blackbook independently reads /analytics/guests for per-person counts/categories and summary
attended/returning counts. Cards/list/profile display canonical server totals, preserving
actual arrivals after cancellation. Categories follow existing thresholds: 0 New Guest,
1 First-time, 2–4 Returning, 5+ Regular. Profiles lazily load /analytics/guests/{person_id} for
actual event names, registration dates, promoter names and readable statuses. Empty history
appears only after a successful empty response. Failed reads show retry and block the Delete
Guest button until history loads; backend dependency checks remain authoritative. Contact CRUD
still works when statistics alone fail. New/deleted guests refresh summary metrics; profile
opens/edits reload detail. Account/profile changes discard stale requests and hide old data.

All three formerly pending code connections are implemented with Sajan's existing CSS/layouts.
Remaining work is local MySQL configuration, prior migrations/schema verification and a full
end-to-end test with that actual database. No new tables, fields, migrations or procedures are
introduced here. Updates from other sessions require revisiting/reloading; no live polling.


## Promoter passwords and sign-in (2026-12-14)

Add Promoter now requires email and Password (8–1024 characters). The same POST request
creates the profile and account atomically. Edit Promoter keeps email required and offers a
blank optional New Password; blank omits password from the PUT payload and preserves the
existing hash. A supplied password replaces it, or creates an account for a legacy promoter
without one. Existing disabled accounts remain disabled. Passwords are never loaded into
forms or displayed in profiles. Sajan's existing form grid/CSS and pending/error guards remain.

To enable an already-created promoter, ADMIN opens Edit Profile, supplies an email if missing,
sets New Password and saves. The promoter then signs in with that email/password and receives
the existing Overview, Events and own Guestlists permissions. Other roles and bookings are
preserved. No SQL migration or additional password field is needed in the database.


## Popup rendering (2026-12-14)

Removed the shared dialog backdrop blur after reports of slow opening animation and scrolling
in Chrome. The same dark overlay, popup dimensions, fields, animation, focus behavior and
scroll container are retained. This removes the full-page background filtering from every
form/profile/confirmation dialog. No API or database changes are involved. This is a targeted
rendering-cost reduction; Chrome responsiveness still needs comparison on the affected device.


## Password visibility in account forms (2026-12-14)

Staff (ADMIN/Door Staff) and Promoter create/edit password fields now use the same Eye/EyeOff
icons and Show/Hide Password labels as sign-in. The shared FormField password input starts
masked each time a form is opened. Its keyboard-accessible button changes visibility only,
never the entered value or submission payload, and cannot submit the form. During a pending
save, the input is masked and the toggle disabled with the other fields. Existing required
create/optional-edit rules, validation and Argon2 storage remain unchanged. No API/SQL change.
