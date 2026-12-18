import HttpError from '../utils/HttpError.js';
import db from '../db.js';

export default async function requireAuth(req, res, next) {
  try {
    if (!req.session?.userId) throw new HttpError(401, 'Please log in first.', 'UNAUTHENTICATED');
    const [rows] = await db.execute("SELECT id FROM users WHERE id = ? AND status = 'ACTIVE'", [req.session.userId]);
    if (!rows.length) {
      await new Promise((resolve) => req.session.destroy(() => resolve()));
      throw new HttpError(401, 'Please log in first.', 'UNAUTHENTICATED');
    }
    const [roleRows] = await db.execute(
      'SELECT r.code FROM roles r INNER JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ? ORDER BY r.id',
      [req.session.userId],
    );
    req.session.roles = roleRows.map((row) => row.code);
    return next();
  } catch (error) { return next(error); }
}
