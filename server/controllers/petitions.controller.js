import * as petitions from '../models/petitions.model.js';
import { positiveId, requireFields } from '../utils/validate.js';

export async function list(req, res, next) {
  try { res.json({ ok: true, data: await petitions.list(), meta: {} }); }
  catch (error) { next(error); }
}
export async function create(req, res, next) {
  try {
    requireFields(req.body, ['term_id', 'subject_id']);
    if (req.body.kind && !['SUMMER', 'REGULAR'].includes(req.body.kind)) return res.status(422).json({ ok: false, error: { code: 'VALIDATION_FAILED', message: 'kind must be SUMMER or REGULAR.', fields: {} } });
    const min = Number(req.body.min_required ?? 10);
    if (!Number.isInteger(min) || min < 1 || min > 500) return res.status(422).json({ ok: false, error: { code: 'VALIDATION_FAILED', message: 'min_required must be between 1 and 500.', fields: {} } });
    const data = await petitions.create({ ...req.body, term_id: positiveId(req.body.term_id, 'term_id'), subject_id: positiveId(req.body.subject_id, 'subject_id'), min_required: min }, req.session.userId);
    return res.status(201).json({ ok: true, data, meta: {} });
  } catch (error) { return next(error); }
}
export async function sign(req, res, next) {
  try { const data = await petitions.sign(positiveId(req.params.id, 'petition_id'), req.session.userId, req.body.note); res.json({ ok: true, data, meta: {} }); }
  catch (error) { next(error); }
}
