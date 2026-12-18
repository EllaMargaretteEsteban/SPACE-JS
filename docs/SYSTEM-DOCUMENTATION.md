# SPACE System Documentation

## Purpose

SPACE supports class schedules, attendance, room reservations, and petition-class demand for the DOrSU Information Technology Program. Its browser client uses static HTML, CSS, and vanilla JavaScript ES modules. Express serves the client and the versioned API; MySQL stores application data.

## Users and access

The application supports Student, Mayor, Faculty, Batch Adviser, Program Head, and Admin roles. The server enforces role and ownership checks. The browser only provides user-facing feedback; it is not an authorization boundary.

## Implemented features

- Responsive room directory, search, room details, and reservation form.
- Account registration, bcrypt password hashing, login, logout, and MySQL-backed sessions.
- Reservation list/detail/create/update/cancel API with conflict checks and ownership controls.
- Personal schedule API.
- Attendance session and record APIs with assigned-teacher checks.
- Petition list/create/sign APIs with duplicate-signature and threshold handling.
- Manila-aware date/time utilities and pure schedule, attendance, and validation logic.
- Ordered MySQL migrations and sample seed data.

## Scope

QR check-in, petition availability matching, faculty assignment, and final petition-to-class scheduling are not implemented. The application also does not yet provide complete role dashboards, full administrative CRUD, or the external Google, email, holiday, captcha, import/export, and reporting integrations.

The room guide includes an 11-second campus still with WebVTT captions. It has no filmed footage or spoken narration.

## Architecture

- **Client:** HTML5, CSS3, vanilla JavaScript ES modules, Bootstrap 5, Bootstrap Icons, Chart.js, jsQR, and qrcode.
- **Server:** Node.js ES modules, Express, `express-rate-limit`, and `multer` for future upload workflows.
- **Persistence:** MySQL 8 via `mysql2/promise`; schema migrations are in `database/migrations/`.
- **Authentication:** bcrypt and MySQL-backed `express-session`; cookies use HttpOnly and SameSite=Lax settings and Secure in production.

Client reservation flow: `ReservationFormView.addHandlerSubmit` → `controlAddReservation` → `logic.hasSlotConflict` → `model.addReservation` → `ReservationListView.update`.

## API and security

API routes use `/api/v1` and JSON success/error envelopes. SQL queries use bound parameters. Mutating API requests require `X-Requested-With: XMLHttpRequest`; authentication endpoints are rate limited. Login and registration rotate the session ID. Production requires a private `SESSION_SECRET` and normal password authentication; the loopback-only development login is disabled outside local mode.

## Database setup

Create the target MySQL database and user before running `npm run migrate`. The migration runner records applied migration filenames in `schema_migrations`. Run `npm run seed` only on a disposable local demonstration database; seed accounts share the sample password `SpaceDemo#2026`.

## Design patterns

- **Creational:** `createReservationRecord` builds a validated reservation record with its initial state.
- **Structural:** Express routers compose middleware for logging, JSON parsing, static assets, sessions, rate limiting, CSRF checks, authentication, and errors.
- **Behavioral:** `transitionReservation` enforces allowed reservation status changes.

## Review

The module-boundary review is recorded in [REVIEW.md](REVIEW.md). The client uses ES-module imports and exports, `logic.js` has no DOM access, and views do not import the model.

## AI-use disclosure

AI tools assisted with scaffolding and selected implementation work. Project authors are responsible for reviewing and validating the submitted system.
