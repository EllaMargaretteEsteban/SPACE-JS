# Run and deploy SPACE from an iPad

## Edit and run in Codespaces

1. Open the SPACE GitHub repository in Safari and sign in.
2. Tap **Code → Codespaces → Create codespace on main**.
3. In the terminal, run `npm ci`.
4. Set up a MySQL 8 database and `.env` using `.env.example`; the codespace needs a reachable database for sign-in and API features.
5. Run `npm run migrate`, then `npm run seed` only for a disposable demo database.
6. Run `npm start`. Open the **Ports** tab and use the browser link for port 3000.

Codespaces is for development and stops when the environment is stopped or deleted. Its forwarded URL is not the production deployment.

## Publish the live site

Follow [the production deployment guide](docs/DEPLOYMENT.md) once to connect GitHub, Render, and a persistent MySQL database. After that, commit and push changes to `main` to trigger a deployment. Configure production secrets and the domain in the hosting dashboard; never commit `.env` or real user data.
