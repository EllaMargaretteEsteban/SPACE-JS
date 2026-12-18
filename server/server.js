import 'dotenv/config';
import app from './app.js';
import sessionStore from './sessionStore.js';

const port = Number(process.env.PORT) || 3000;

try {
  await sessionStore.onReady();
  const server = app.listen(port, () => console.log(`SPACE is available at http://localhost:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => server.close(async () => {
      await sessionStore.close();
      process.exit(0);
    }));
  }
} catch (error) {
  console.error('Could not start SPACE. Check MySQL settings and run npm run migrate.', error);
  process.exitCode = 1;
}
