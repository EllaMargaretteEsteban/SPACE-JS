import session from 'express-session';
import mysqlSession from 'express-mysql-session';
import db from './db.js';

const MySQLStore = mysqlSession(session);
const sessionStore = new MySQLStore({
  clearExpired: true,
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 8 * 60 * 60 * 1000,
  schema: { tableName: 'sessions' },
}, db);

export default sessionStore;
