import express from 'express';
import session from 'express-session';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import logger from './middleware/logger.js';
import csrf from './middleware/csrf.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';
import { authRateLimit } from './middleware/rateLimit.js';
import roomsRoutes from './routes/rooms.routes.js';
import reservationsRoutes from './routes/reservations.routes.js';
import authRoutes from './routes/auth.routes.js';
import sessionStore from './sessionStore.js';
import meRoutes from './routes/me.routes.js';
import usersRoutes from './routes/users.routes.js';
import configRoutes from './routes/config.routes.js';
import scheduleRoutes from './routes/schedule.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import petitionsRoutes from './routes/petitions.routes.js';

const app = express();
if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production.');
}
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDirectory = path.resolve(here, '../client');

app.get('/health', (req, res) => res.status(200).json({ ok: true }));
app.use(logger);
app.use(express.json({ limit: '1mb' }));
app.use(express.static(clientDirectory));
app.use(session({
  name: 'space.sid',
  secret: process.env.SESSION_SECRET || 'local-development-secret-change-before-deploy',
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8 },
}));
app.use('/api/v1/auth', authRateLimit);
app.use('/api/v1', csrf);
app.use('/api/v1/rooms', roomsRoutes);
app.use('/api/v1/reservations', reservationsRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/me', meRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/config', configRoutes);
app.use('/api/v1/me/schedule', scheduleRoutes);
app.use('/api/v1/attendance', attendanceRoutes);
app.use('/api/v1/petitions', petitionsRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
