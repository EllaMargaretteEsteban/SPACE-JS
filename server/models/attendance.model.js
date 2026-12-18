import db from '../db.js';
import HttpError from '../utils/HttpError.js';

export async function listSessions(userId, roles) {
  const isManager = roles.includes('ADMIN') || roles.includes('PROGRAM_HEAD');
  const [rows] = isManager
    ? await db.execute('SELECT id, offering_id, DATE_FORMAT(session_date,\'%Y-%m-%d\') AS session_date, TIME_FORMAT(start_time,\'%H:%i\') AS start_time, status, topic FROM attendance_sessions ORDER BY session_date DESC')
    : await db.execute(
      `SELECT DISTINCT s.id, s.offering_id, DATE_FORMAT(s.session_date,'%Y-%m-%d') AS session_date,
         TIME_FORMAT(s.start_time,'%H:%i') AS start_time, s.status, s.topic
       FROM attendance_sessions s JOIN offerings o ON o.id = s.offering_id
       LEFT JOIN enrollments e ON e.offering_id = o.id AND e.student_id = ? AND e.status = 'ACTIVE'
       WHERE o.teacher_id = ? OR e.student_id = ? ORDER BY s.session_date DESC`,
      [userId, userId, userId],
    );
  return rows;
}

export async function createSession(input, userId, isAdmin = false) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [offerings] = await connection.execute('SELECT id, teacher_id FROM offerings WHERE id = ? FOR UPDATE', [input.offering_id]);
    if (!offerings.length) throw new HttpError(404, 'Offering not found.', 'NOT_FOUND');
    if (!isAdmin && Number(offerings[0].teacher_id) !== Number(userId)) throw new HttpError(403, 'Only the assigned teacher may take attendance.', 'FORBIDDEN');
    if (input.room_id) {
      const [rooms] = await connection.execute('SELECT id FROM rooms WHERE id = ? AND deleted_at IS NULL', [input.room_id]);
      if (!rooms.length) throw new HttpError(404, 'Room not found.', 'NOT_FOUND');
    }
    const [result] = await connection.execute(
      `INSERT INTO attendance_sessions (offering_id, meeting_slot_id, room_id, room_other, session_date, start_time, end_time, topic, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.offering_id, input.meeting_slot_id || null, input.room_id || null, input.room_other || null, input.session_date, input.start_time, input.end_time || null, input.topic || null, userId],
    );
    await connection.execute(
      `INSERT INTO attendance_records (session_id, student_id, status, marked_by)
       SELECT ?, student_id, 'PRESENT', ? FROM enrollments WHERE offering_id = ? AND status = 'ACTIVE'`,
      [result.insertId, userId, input.offering_id],
    );
    await connection.commit();
    return { id: result.insertId, ...input, status: 'OPEN' };
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Attendance was already opened for this class and time.', 'CONFLICT');
    throw error;
  } finally { connection.release(); }
}

export async function mark(sessionId, records, userId, isAdmin = false) {
  const [sessions] = await db.execute(
    `SELECT s.id, s.status, o.teacher_id FROM attendance_sessions s JOIN offerings o ON o.id = s.offering_id WHERE s.id = ?`,
    [sessionId],
  );
  if (!sessions.length) throw new HttpError(404, 'Attendance session not found.', 'NOT_FOUND');
  if (!isAdmin && Number(sessions[0].teacher_id) !== Number(userId)) throw new HttpError(403, 'Only the assigned teacher may update attendance.', 'FORBIDDEN');
  if (sessions[0].status !== 'OPEN') throw new HttpError(409, 'This attendance session is closed.', 'NOT_ACTIVE');
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    for (const record of records) {
      if (!['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].includes(record.status)) throw new HttpError(422, 'Choose a valid attendance status.', 'VALIDATION_FAILED');
      await connection.execute(
        `INSERT INTO attendance_records (session_id, student_id, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), marked_by = VALUES(marked_by)`,
        [sessionId, record.student_id, record.status, record.remarks || null, userId],
      );
    }
    await connection.commit();
    return { session_id: Number(sessionId), updated: records.length };
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}

export async function listRecords(userId, roles, sessionId) {
  const [rows] = roles.includes('ADMIN') || roles.includes('PROGRAM_HEAD')
    ? await db.execute(
      `SELECT ar.id, ar.session_id, ar.student_id, ar.status, ar.remarks, s.offering_id,
         DATE_FORMAT(s.session_date,'%Y-%m-%d') AS session_date
       FROM attendance_records ar JOIN attendance_sessions s ON s.id = ar.session_id
       WHERE (? IS NULL OR ar.session_id = ?) ORDER BY s.session_date DESC`, [sessionId, sessionId])
    : await db.execute(
      `SELECT ar.id, ar.session_id, ar.student_id, ar.status, ar.remarks, s.offering_id,
         DATE_FORMAT(s.session_date,'%Y-%m-%d') AS session_date
       FROM attendance_records ar JOIN attendance_sessions s ON s.id = ar.session_id
       WHERE ar.student_id = ? AND (? IS NULL OR ar.session_id = ?) ORDER BY s.session_date DESC`, [userId, sessionId, sessionId]);
  return rows;
}
