import * as attendance from '../models/attendance.model.js';
import HttpError from '../utils/HttpError.js';
import { positiveId, requireFields } from '../utils/validate.js';

const isAdmin = (req) => (req.session.roles ?? []).includes('ADMIN');

export async function sessions(req, res, next) {
  try { res.json({ ok: true, data: await attendance.listSessions(req.session.userId, req.session.roles ?? []), meta: {} }); }
  catch (error) { next(error); }
}
export async function create(req, res, next) {
  try {
    requireFields(req.body, ['offering_id', 'session_date', 'start_time']);
    const data = await attendance.createSession({ ...req.body, offering_id: positiveId(req.body.offering_id, 'offering_id') }, req.session.userId, isAdmin(req));
    res.status(201).json({ ok: true, data, meta: {} });
  } catch (error) { next(error); }
}
export async function records(req, res, next) {
  try {
    const sessionId = req.query.session_id ? positiveId(req.query.session_id, 'session_id') : null;
    res.json({ ok: true, data: await attendance.listRecords(req.session.userId, req.session.roles ?? [], sessionId), meta: {} });
  } catch (error) { next(error); }
}
export async function mark(req, res, next) {
  try {
    const sessionId = positiveId(req.params.id, 'session_id');
    if (!Array.isArray(req.body.records) || !req.body.records.length) throw new HttpError(422, 'records must be a non-empty array.', 'VALIDATION_FAILED');
    const records = req.body.records.map((record) => ({ ...record, student_id: positiveId(record.student_id, 'student_id') }));
    const data = await attendance.mark(sessionId, records, req.session.userId, isAdmin(req));
    res.json({ ok: true, data, meta: {} });
  } catch (error) { next(error); }
}
