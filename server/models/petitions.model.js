import db from '../db.js';
import HttpError from '../utils/HttpError.js';

export async function list() {
  const [rows] = await db.execute(
    `SELECT p.id, p.term_id, p.subject_id, s.code AS subject_code, s.title AS subject_title, p.kind, p.status, p.min_required,
       p.created_by, COUNT(ps.id) AS signatures, p.created_at
     FROM petitions p JOIN subjects s ON s.id = p.subject_id
     LEFT JOIN petition_signatures ps ON ps.petition_id = p.id
     GROUP BY p.id ORDER BY p.created_at DESC`,
  );
  return rows;
}

export async function create(input, userId) {
  const [result] = await db.execute(
    'INSERT INTO petitions (term_id, subject_id, kind, min_required, created_by) VALUES (?, ?, ?, ?, ?)',
    [input.term_id, input.subject_id, input.kind || 'SUMMER', input.min_required || 10, userId],
  );
  return { id: result.insertId, ...input, created_by: userId, status: 'OPEN', signatures: 0 };
}

export async function sign(petitionId, userId, note) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT id, status, min_required FROM petitions WHERE id = ? FOR UPDATE', [petitionId]);
    if (!rows.length) throw new HttpError(404, 'Petition not found.', 'NOT_FOUND');
    if (!['OPEN', 'THRESHOLD_REACHED'].includes(rows[0].status)) throw new HttpError(409, 'This petition is no longer accepting signatures.', 'NOT_ACTIVE');
    await connection.execute('INSERT INTO petition_signatures (petition_id, student_id, note) VALUES (?, ?, ?)', [petitionId, userId, note || null]);
    const [count] = await connection.execute('SELECT COUNT(*) AS total FROM petition_signatures WHERE petition_id = ?', [petitionId]);
    const total = Number(count[0].total);
    const status = total >= rows[0].min_required ? 'THRESHOLD_REACHED' : 'OPEN';
    await connection.execute('UPDATE petitions SET status = ? WHERE id = ?', [status, petitionId]);
    await connection.commit();
    return { petition_id: petitionId, signatures: total, status };
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You have already signed this petition.', 'CONFLICT');
    throw error;
  } finally { connection.release(); }
}
