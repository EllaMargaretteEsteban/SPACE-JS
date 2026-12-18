import * as rooms from '../models/rooms.model.js';

export async function list(req, res, next) {
  try {
    const result = await rooms.list(req.query, req.session?.roles?.includes('ADMIN'));
    res.json({ ok: true, ...result });
  } catch (error) { next(error); }
}

export async function show(req, res, next) {
  try { res.json({ ok: true, data: await rooms.find(req.params.id), meta: {} }); }
  catch (error) { next(error); }
}
