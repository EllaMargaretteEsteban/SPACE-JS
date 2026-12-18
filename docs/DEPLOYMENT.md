# Production Deployment

## Hosting model

GitHub holds the repository and runs the deployment workflow. Render runs the Express service. A separate MySQL 8 provider hosts persistent application data. The application is not hosted by GitHub Pages; Pages serves static sites and cannot run this Express server.

The root `render.yaml` defines the Node web service, production environment keys, health check, and a pre-deploy migration command. `/.github/workflows/deploy.yml` triggers a deployment through a Render deploy hook after pushes to `main`.

## Initial setup

1. Create a GitHub repository for this project and push the project to its `main` branch.
2. Provision a MySQL 8 database with persistent storage. Ensure its network access rules allow connections from the Render service. Create a database and a least-privilege user with schema migration rights.
3. In Render, create a new Blueprint and select the GitHub repository. Review `render.yaml` and create the web service.
4. In the Render service environment, set `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, and `SCHOOL_EMAIL_DOMAIN` from the database and institution configuration. Keep the generated `SESSION_SECRET` private.
5. The Blueprint runs `npm run migrate` before deploying the app. The database and user must already exist, and the database user must be allowed to create or alter tables. Do not run the demo seed script in production.
6. In Render service settings, create a deploy hook. In GitHub repository settings, add the hook URL as the Actions secret `RENDER_DEPLOY_HOOK_URL`.
7. Push a change to `main` or run the Deploy SPACE workflow manually. Render should report the service as healthy at `/health`.
8. Configure a custom domain and verify HTTPS in Render. Test registration, login, session persistence, and core database-backed pages before sharing the URL.

## Required environment values

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `APP_ENV` | `production` |
| `AUTH_DRIVER` | `password` |
| `DB_HOST` | MySQL hostname |
| `DB_PORT` | MySQL port |
| `DB_DATABASE` | Existing application database name |
| `DB_USERNAME` | Restricted application database user |
| `DB_PASSWORD` | Secret database password |
| `DB_SSL` | `true` when the provider requires TLS; otherwise `false` |
| `SESSION_SECRET` | Unique long random secret |
| `SCHOOL_EMAIL_DOMAIN` | Institution email domain, without `@` |

The session cookie is marked Secure in production. The app trusts the Render reverse proxy so Express can detect HTTPS requests correctly.

## Operations

- Back up the MySQL database and test restoring it before using real academic records.
- The pre-deploy migration command applies pending SQL migrations before code rollout.
- Keep the deploy hook URL, database credentials, and session secret in hosting and repository secret stores only.
- Use a real domain for `SCHOOL_EMAIL_DOMAIN`; the sample `.test` domain is for development.
- Configure database TLS according to the selected MySQL provider's instructions.

## iPad workflow

Use GitHub Codespaces to edit this Node project from an iPad. Codespaces is a development environment and does not keep a production website continuously available. Push to `main` to trigger the Render deployment configured above.
