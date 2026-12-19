# SPACE-JS Instructor Guide

SPACE-JS is the Node.js and Express version of SPACE for the DOrSU Information Technology Program. This guide explains what is available in the public preview, how to try the current server-backed features, and which parts of the system are still incomplete.

## Public preview

[Open the GitHub Pages preview](https://ellamargaretteesteban.github.io/SPACE-JS/)

The preview is a static website. It is available after GitHub Pages finishes publishing and while Pages is enabled for the repository. It does not need a computer or Codespace to stay running.

### Why the preview has only a few screens

The Pages workflow publishes the files in `client/`. That browser client currently has these screens:

- Room directory, room search, and room details
- Room reservation request form and request history
- Sign-in and registration forms

There are no student, faculty, adviser, program head, or administrator dashboards in the current browser client. The server has API routes for some of these areas, but an API route is not a finished screen or complete user workflow. Those features are therefore not visible in the Pages preview.

### Try the Pages preview

1. Open the preview link above and browse or search the room directory.
2. Open a room to see its details, then choose **Request a reservation**.
3. Use the sign-in or registration page to try the form. The preview accepts a demo sign-in; it does not check a real account or password.
4. Submit a sample reservation request. The preview saves it in that browser only. It is not sent to the server, shared with another visitor, or stored in the project database.

The home page also includes a short **Quick Guide** video showing the room request flow. There is no separate, complete manual for the unfinished student, faculty, adviser, program head, or admin workflows.

The Pages preview uses sample room data. Its sign-in and reservation behavior is for demonstrating the interface only. Do not enter real student information or treat a submitted request as an official booking.

## What works in the server version

When run with MySQL, the project has real account registration and password sign-in, database-backed sessions, room and reservation APIs, and API routes for personal schedules, attendance sessions and records, petitions, and administrator user lookup. The server applies role checks to protected routes.

The browser screens for those roles and workflows are not complete. QR check-in, petition availability matching, faculty assignment, final petition scheduling, full administrative management, and the planned external integrations are not implemented. The current project is a working conversion in progress, not a complete replacement for every part of the original SPACE system.

## Sample accounts for a local demonstration

The optional seed data creates placeholder accounts for these roles: Admin, Program Head, Batch Adviser, Faculty, Mayor, and Student. They are for a local demonstration database only. The default email domain is `example.test`; if `SCHOOL_EMAIL_DOMAIN` is changed in `.env`, use that domain instead.

| Role | Sample email when using the default domain |
|---|---|
| Admin | `admin@example.test` |
| Program Head | `programhead@example.test` |
| Batch Adviser | `adviser1@example.test` |
| Faculty | `faculty1@example.test` or `faculty2@example.test` |
| Mayor | `mayor1@example.test` |
| Student | `student1@example.test`, `student2@example.test`, or `student3@example.test` |

All seeded accounts use the sample password `SpaceDemo#2026`. These accounts can sign in to the local server after seeding. They do not provide role dashboards: use them only to demonstrate the account roles and the server/API behavior that is implemented. Do not use these accounts or the seed data on a public or real academic database.

Some sample users have more than one role. The sample accounts are database accounts; they are not usable on the static Pages preview, where sign-in is simulated. For the current server reservation form, use a Faculty, Mayor, Program Head, or Admin account because those roles are allowed to submit reservation requests. Student accounts can register and sign in, but the student dashboard and full student workflows are not yet available.

## Run the server-backed version locally

### Requirements

- Node.js 20 or newer and npm
- MySQL 8
- Git
- A modern browser

### 1. Get the project

```sh
git clone https://github.com/EllaMargaretteEsteban/SPACE-JS.git
cd SPACE-JS
npm ci
```

### 2. Create the database

In MySQL Workbench or the MySQL command line, create the database and a local application user. Replace the example password with a private password of your choice.

```sql
CREATE DATABASE space_js
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'space_user'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-local-password';
GRANT ALL PRIVILEGES ON space_js.* TO 'space_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

The required database name is `space_js`. To use the MySQL command line, run `mysql -u root -p`, enter your MySQL root password, and then run the SQL above.

### 3. Set the local environment

In Git Bash, copy the example file:

```sh
cp .env.example .env
```

Edit `.env` and set the database user and password to match the SQL above. The local values should look like this:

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

Keep `.env` private; it contains local credentials. Do not add it to GitHub.

### 4. Create the tables and sample records

Run migrations against the empty `space_js` database:

```sh
npm run migrate
```

For a demonstration database, load the placeholder rooms, users, schedules, reservations, and other sample records once:

```sh
npm run seed
```

Seeding creates the sample accounts listed above. Do not run it on a database with real records. `database/schema.sql` is a reference copy of the schema; do not import it in addition to running migrations.

### 5. Start and review the app

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in with one of the sample accounts to try the authentication and the currently implemented server/API behavior. The same limited set of browser screens is served locally; running Express does not add the unfinished role dashboards. `npm start` starts the server without the development file watcher.

## Other ways to view the project

### GitHub Codespaces

Codespaces can run the Express server for a temporary demonstration, but this repository does not include a MySQL server in its Codespaces setup. The Codespace needs a MySQL-compatible database it can reach, and the database connection must be entered in its `.env` file. Follow the local setup above for package installation and migrations, using the reachable database's credentials.

After starting the server on port `3000`, open the **Ports** panel and change the port visibility to **Public** if the instructor needs to open it. Share the generated `app.github.dev` address. Public means anyone with the link may be able to reach the demo, so use placeholder data only. The address works while the Codespace is running; Codespaces can stop after inactivity, and the link will stop serving the app until it is started again.

For an instructor-facing Codespaces demo, set `NODE_ENV=production`, `APP_ENV=production`, `AUTH_DRIVER=password`, and a unique `SESSION_SECRET` in the Codespace `.env`. Enter the reachable database's connection settings there as well, including `DB_SSL=true` when required by the database provider. Never publish `.env` or paste its values into a public issue or repository.

### Hosted Express server

GitHub Pages cannot run Node.js or connect to MySQL. For a hosted server version, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), which describes the optional Render and MySQL-compatible database setup. That deployment needs a configured database and private environment variables; the Pages link alone does not deploy the Express server.


## Contributors
- John Rey M. Capote (`@johnlovena24-oss`)

