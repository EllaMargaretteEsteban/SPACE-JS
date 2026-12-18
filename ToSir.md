# SPACE-JS: Setup and Scope

SPACE-JS is the Node.js and Express version of SPACE for the DOrSU Information Technology Program. It uses HTML, CSS, vanilla JavaScript ES modules, MySQL, `mysql2/promise`, `bcrypt`, and Express sessions.

## Requirements

- Node.js 20 or newer and npm
- MySQL 8
- Git
- A modern browser

## Run locally

### 1. Download the repository and install packages

```sh
git clone https://github.com/EllaMargaretteEsteban/SPACE-JS.git
cd SPACE-JS
npm ci
```

### 2. Create the MySQL database

In MySQL Workbench or the MySQL command line, create the database and a local application user. Replace the example password with a private password of your choice.

```sql
CREATE DATABASE space_js
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'space_user'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-local-password';
GRANT ALL PRIVILEGES ON space_js.* TO 'space_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

The required database name is `space_js`. For MySQL command-line access, run `mysql -u root -p`, enter your MySQL root password, then execute the SQL above.

### 3. Configure the application

Copy the example environment file and edit `.env` with the credentials for the database you created. In Git Bash, run:

```sh
cp .env.example .env
```

Set these local values in `.env`:

```dotenv
PORT=3000
APP_ENV=local
AUTH_DRIVER=dev
NODE_ENV=development
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=space_js
DB_USERNAME=space_user
DB_PASSWORD=replace-with-a-local-password
DB_SSL=false
SESSION_SECRET=replace-with-a-long-random-local-secret
SCHOOL_EMAIL_DOMAIN=example.test
```

Keep `.env` private and out of Git. `.env.example` is safe to commit because it contains placeholders.

### 4. Create tables and optional sample data

Run the migrations against the empty `space_js` database. The migration command applies the ordered files in `database/migrations/` and records them in `schema_migrations`.

```sh
npm run migrate
```

To load placeholder rooms, users, schedules, and other sample records, run this once on the demonstration database:

```sh
npm run seed
```

The seed script creates sample accounts with password `SpaceDemo#2026`; use them only in a local demonstration database. `database/schema.sql` is a combined reference schema. Do not import it in addition to running the migrations.

### 5. Start the app

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The `npm start` command starts the same server without the development file watcher.

## Current GitHub Pages demo

The public Pages link is [https://ellamargaretteesteban.github.io/SPACE-JS/](https://ellamargaretteesteban.github.io/SPACE-JS/). It is a static preview of part of SPACE. It shows the room directory, room details, reservation form, and login/register screens. It uses sample room data; sign-in is simulated, and reservations are kept only in the visitor's browser.

GitHub Pages does not run the Node.js/Express server or connect to MySQL. The Pages preview therefore does not provide real accounts, shared reservations, or the full SPACE feature set. The complete server-backed app must be run locally with MySQL or deployed to a Node host with a configured MySQL-compatible database.

## Scope and limitations

The converted client currently contains the room directory, room details, reservation request, login, and registration pages. The API also has server routes for several scheduling, attendance, and petition operations, but the corresponding role-specific pages and complete workflows have not all been converted. QR check-in, petition availability matching, faculty assignment, and final petition scheduling are not implemented in this version. The GitHub Pages preview should be treated as a portion of the system, not the complete application.

For hosting the Express service, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Do not use sample data or development authentication for real academic records.

## Alternatives for viewing the system

### GitHub Pages link

The Pages link remains available while GitHub Pages is enabled and its latest deployment succeeds. It serves the static preview directly from GitHub, so it does not depend on a Codespace being open. It is a convenient link to view the converted browser portion, but it is not the complete server-backed system described above.

### GitHub Codespaces for a temporary server demo

Codespaces can run the Node.js/Express app and forward its port 3000 to a browser URL. This can show the server-backed features temporarily, but it is not always-on hosting: the Codespace must be running, and it can stop after inactivity. A forwarded port is private by default. To let an instructor open it, set port 3000 to **Public** in the Codespaces **Ports** panel and share the generated `app.github.dev` link. Anyone with a public link may be able to access the app, so use demonstration data only.

The Codespace also needs access to a MySQL-compatible database. The repository does not include a MySQL server in its Codespaces configuration. Use a database reachable from the Codespace, configure its connection values in `.env`, set `AUTH_DRIVER=password` and `APP_ENV=production` for an instructor-facing login, and use a unique `SESSION_SECRET`. Do not use the local-only `AUTH_DRIVER=dev` setting for a publicly forwarded demo. Then run:

```sh
npm ci
npm run migrate
npm run dev
```

Run `npm run seed` only if the database is a disposable demonstration database. In Codespaces, open the **Ports** panel, find port `3000`, change its visibility to **Public**, then open or share its forwarded URL. When the Codespace stops, that URL will no longer serve the running app; start the Codespace again to resume the demo.

For a more persistent Express demo, follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) to deploy the server and database. Hosting availability and free-tier limits depend on those providers' current plans.
