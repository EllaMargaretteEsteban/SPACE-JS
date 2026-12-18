import * as users from '../models/users.model.js';

export async function show(req, res, next) {
  try {
    const [user, roles] = await Promise.all([users.findById(req.session.userId), users.rolesFor(req.session.userId)]);
    res.json({ ok: true, data: { ...user, roles }, meta: {} });
  } catch (error) { next(error); }
}
