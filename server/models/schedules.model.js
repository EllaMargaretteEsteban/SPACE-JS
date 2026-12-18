import db from '../db.js';

export async function forUser(userId, roles, termId) {
  const params = [];
  const access = [];
  if (roles.includes('STUDENT') || roles.includes('MAYOR')) {
    access.push('EXISTS (SELECT 1 FROM enrollments e WHERE e.offering_id = o.id AND e.student_id = ? AND e.status = \'ACTIVE\')');
    params.push(userId);
  }
  if (roles.some((role) => ['FACULTY', 'BATCH_ADVISER', 'PROGRAM_HEAD', 'ADMIN'].includes(role))) {
    access.push('o.teacher_id = ?');
    params.push(userId);
  }
  if (!access.length) return [];
  const termClause = termId ? 'AND sec.term_id = ?' : 'AND sec.term_id = (SELECT id FROM terms WHERE is_active = 1 LIMIT 1)';
  if (termId) params.push(termId);
  const [rows] = await db.execute(
    `SELECT ms.id AS meeting_slot_id, o.id AS offering_id, sub.code AS subject_code, sub.title AS subject_title,
       sec.code AS section_code, u.id AS teacher_id, u.first_name, u.last_name,
       ms.day_of_week, TIME_FORMAT(ms.start_time,'%H:%i') AS start_time,
       TIME_FORMAT(ms.end_time,'%H:%i') AS end_time, ms.slot_type, r.code AS room_code, r.name AS room_name
     FROM meeting_slots ms
     JOIN offerings o ON o.id = ms.offering_id
     JOIN sections sec ON sec.id = o.section_id
     JOIN subjects sub ON sub.id = o.subject_id
     LEFT JOIN users u ON u.id = o.teacher_id
     LEFT JOIN rooms r ON r.id = ms.room_id
     WHERE (${access.join(' OR ')}) ${termClause}
     ORDER BY ms.day_of_week, ms.start_time`,
    params,
  );
  return rows;
}
