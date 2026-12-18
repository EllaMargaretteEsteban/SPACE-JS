import * as reservations from '../models/reservations.model.js';
import * as rooms from '../models/rooms.model.js';
import HttpError from '../utils/HttpError.js';
import { requireFields, positiveId } from '../utils/validate.js';

const ownsOrAdmin = (req, reservation) => Number(reservation.requested_by) === Number(req.session.userId) || req.session.roles?.includes('ADMIN');

export async function list(req, res, next) {
  try {
    const data = await reservations.list(req.session.userId, req.session.roles?.includes('ADMIN'));
    res.json({ ok: true, data, meta: { page: 1, per_page: data.length, total: data.length, total_pages: 1 } });
  } catch (error) { next(error); }
}

export async function show(req, res, next) {
  try {
    const item = await reservations.find(positiveId(req.params.id));
    if (!ownsOrAdmin(req, item)) throw new HttpError(403, 'You cannot view this reservation.', 'FORBIDDEN');
    res.json({ ok: true, data: item, meta: {} });
  } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try {
    requireFields(req.body, ['room_id', 'type', 'date', 'start_time', 'end_time', 'purpose'], 400);
    const room = await rooms.find(positiveId(req.body.room_id, 'room id'));
    if (!['MAKEUP', 'SPECIAL', 'DEFENSE', 'REVIEW', 'ORG'].includes(req.body.type)) throw new HttpError(400, 'The given data was invalid.', 'VALIDATION_FAILED', { type: ['Choose a valid reservation type.'] });
    const dateValue = new Date(`${req.body.date}T00:00:00Z`);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      && !Number.isNaN(dateValue.valueOf())
      && dateValue.toISOString().slice(0, 10) === req.body.date;
    if (!validDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(req.body.start_time) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(req.body.end_time) || req.body.end_time <= req.body.start_time) {
      throw new HttpError(400, 'The given data was invalid.', 'VALIDATION_FAILED', { date: ['Choose a valid date and increasing time range.'] });
    }
    const data = await reservations.create({ ...req.body, room_id: room.id }, req.session.userId);
    res.status(201).json({ ok: true, data, meta: {} });
  } catch (error) { next(error); }
}

export async function update(req, res, next) {
  try {
    const item = await reservations.find(positiveId(req.params.id));
    if (!ownsOrAdmin(req, item)) throw new HttpError(403, 'You cannot update this reservation.', 'FORBIDDEN');
    res.json({ ok: true, data: await reservations.update(item.id, req.body), meta: {} });
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    const item = await reservations.find(positiveId(req.params.id));
    if (!ownsOrAdmin(req, item)) throw new HttpError(403, 'You cannot cancel this reservation.', 'FORBIDDEN');
    await reservations.remove(item.id, req.session.userId);
    res.status(204).end();
  } catch (error) { next(error); }
}
