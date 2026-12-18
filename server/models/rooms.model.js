import db from '../db.js';
import HttpError from '../utils/HttpError.js';

export async function list(query = {}, canSeeHidden = false) {
  const where = [];
  const params = [];
  if (!canSeeHidden || query.include_hidden !== '1') where.push('deleted_at IS NULL');
  if (query.room_type) { where.push('room_type = ?'); params.push(query.room_type); }
  if (query.q) {
    where.push('(code LIKE ? OR name LIKE ? OR building LIKE ?)');
    const search = `%${query.q}%`;
    params.push(search, search, search);
  }
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, Number.parseInt(query.per_page, 10) || 20));
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [countRows] = await db.execute(`SELECT COUNT(*) AS total FROM rooms ${clause}`, params);
  const [rows] = await db.execute(
    `SELECT id, room_no, code, name, building, floor, capacity, room_type, is_active, notes, deleted_at, created_at, updated_at
     FROM rooms ${clause} ORDER BY code LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );
  const total = Number(countRows[0].total);
  return { data: rows, meta: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) } };
}

export async function find(id) {
  const [rows] = await db.execute('SELECT id, room_no, code, name, building, floor, capacity, room_type, is_active, notes FROM rooms WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!rows.length) throw new HttpError(404, 'That room could not be found.', 'NOT_FOUND');
  return rows[0];
}
