# SPACE

SPACE is a web application for academic schedules, attendance, room reservations, and petition classes for the DOrSU Information Technology Program.

## Technology

- Node.js 20 or newer with Express and ES modules
- Static HTML, CSS, and browser JavaScript modules
- MySQL 8 with `mysql2/promise`
- bcrypt password hashing and MySQL-backed Express sessions

## Run locally

1. Install Node.js 20 or newer and MySQL 8.
2. Create an empty database named `space_js` and a MySQL user with access to it.
3. Run `npm ci`.
4. Copy `.env.example` to `.env` and enter the database credentials and a private session secret.
5. Run `npm run migrate`, then `npm run seed` for a demonstration database.
6. Run `npm start` and visit `http://localhost:3000`.

Demo accounts use `SpaceDemo#2026`. They are sample accounts for local demonstration only. Do not seed or use them on a public production database.

## Publish a public demo with GitHub Pages

This repository includes a Pages workflow that publishes the browser interface at `https://ellamargaretteesteban.github.io/SPACE-JS/`. In the repository, open **Settings → Pages**, change **Build and deployment → Source** to **GitHub Actions**, and save. Push to `main` to run the workflow; the link becomes available after its Pages deployment finishes.

The Pages site is a static demo. Sign-in is simulated, and reservations are saved in the visitor's browser only. It does not use the Express API, MySQL database, or share reservations between visitors. GitHub Pages cannot run the Node/Express server.

## Deploy the full application

For server-backed accounts and shared database records, deploy the Express server separately using a Node host and MySQL-compatible database. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the optional Render and TiDB setup and its free-tier limits.

See [RUN-ON-IPAD.md](RUN-ON-IPAD.md) for the iPad workflow and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for server deployment configuration details.

## Main pages

- `/` — room directory and search
- `/app/room.html?id=3` — room details
- `/app/reservation.html` — reservation request form
- `/login.html` and `/register.html` — account access

## API

The versioned API is under `/api/v1`. It includes rooms, reservations, authentication, users, configuration, personal schedules, attendance sessions and records, and basic petition listing, creation, and signing. QR check-in, petition availability matching, faculty assignment, and final petition scheduling are not implemented.

Use `requests.http` with a local server to inspect example requests. Database-backed requests require a configured MySQL database.

## Database

`database/migrations/` contains the ordered MySQL migrations. `database/schema.sql` is a combined reference schema. Run `npm run migrate` against an existing empty database to apply migrations. Run `npm run seed` only for a local demonstration database.

## AI-use disclosure

AI tools assisted with scaffolding and selected implementation work. Project authors are responsible for reviewing and validating the submitted system.
