import * as schedules from '../models/schedules.model.js';
import { positiveId } from '../utils/validate.js';

export async function mine(req, res, next) {
  try {
    const termId = req.query.term_id ? positiveId(req.query.term_id, 'term_id') : null;
    const data = await schedules.forUser(req.session.userId, req.session.roles ?? [], termId);
    res.json({ ok: true, data, meta: {} });
  } catch (error) { next(error); }
}
