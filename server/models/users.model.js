import db from '../db.js';
import HttpError from '../utils/HttpError.js';

const safeColumns = 'id, email, last_name, first_name, middle_name, suffix, status, profile_completed_at, created_at';

export async function findByEmail(email) {
  const [rows] = await db.execute(`SELECT ${safeColumns}, password_hash FROM users WHERE email = ? LIMIT 1`, [email]);
  return rows[0] ?? null;
}

export async function findById(id) {
  const [rows] = await db.execute(`SELECT ${safeColumns} FROM users WHERE id = ? AND status = 'ACTIVE'`, [id]);
  if (!rows.length) throw new HttpError(404, 'User not found.', 'NOT_FOUND');
  return rows[0];
}

export async function list(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, Number.parseInt(query.per_page, 10) || 20));
  const search = query.q ? `%${query.q}%` : null;
  const where = search ? 'WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ?' : '';
  const params = search ? [search, search, search] : [];
  const [count] = await db.execute(`SELECT COUNT(*) AS total FROM users ${where}`, params);
  const [rows] = await db.execute(`SELECT ${safeColumns} FROM users ${where} ORDER BY last_name, first_name LIMIT ? OFFSET ?`, [...params, perPage, (page - 1) * perPage]);
  const total = Number(count[0].total);
  return { data: rows, meta: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) } };
}

export async function rolesFor(userId) {
  const [rows] = await db.execute(
    'SELECT r.code FROM roles r INNER JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ? ORDER BY r.id',
    [userId],
  );
  return rows.map((row) => row.code);
}

export async function createStudent({ email, firstName, lastName, passwordHash }) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      'INSERT INTO users (email, first_name, last_name, password_hash) VALUES (?, ?, ?, ?)',
      [email, firstName, lastName, passwordHash],
    );
    const [[role]] = await connection.execute('SELECT id FROM roles WHERE code = ?', ['STUDENT']);
    if (!role) throw new Error('The STUDENT role is missing. Run npm run seed first.');
    await connection.execute('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [result.insertId, role.id]);
    await connection.commit();
    return findById(result.insertId);
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'This email is already registered.', 'DUPLICATE_EMAIL');
    throw error;
  } finally {
    connection.release();
  }
}
