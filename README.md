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

## Deploy from GitHub

The application server must run on a Node hosting service; GitHub stores the source and triggers deployments. The included Render Blueprint and GitHub Actions workflow use a Render web service with an externally provisioned MySQL 8 database.

1. Push this project directory to a GitHub repository.
2. Provision a MySQL 8 database reachable by the hosting service. Keep its host, port, database name, username, and password available.
3. In Render, create a Blueprint from the GitHub repository and confirm the `render.yaml` service. Add the database credentials and a unique `SESSION_SECRET` in the service environment.
4. The Render service runs `npm run migrate` before each deployment. The configured MySQL account must have schema migration privileges. Do not run `npm run seed` on a public database.
5. Create a Render deploy hook and save its URL as the GitHub Actions repository secret `RENDER_DEPLOY_HOOK_URL`.
6. Push to `main`. The GitHub Actions workflow requests a Render deployment. Configure the production domain and HTTPS in Render.

See [RUN-ON-IPAD.md](RUN-ON-IPAD.md) for the iPad workflow and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for deployment configuration details.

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
