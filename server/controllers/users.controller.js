import * as users from '../models/users.model.js';

export async function list(req, res, next) {
  try { res.json({ ok: true, ...(await users.list(req.query)) }); }
  catch (error) { next(error); }
}

export async function show(req, res, next) {
  try {
    const user = await users.findById(req.params.id);
    const roles = await users.rolesFor(user.id);
    res.json({ ok: true, data: { ...user, roles }, meta: {} });
  } catch (error) { next(error); }
}
