import bcrypt from 'bcrypt';
import db from '../db.js';
import * as users from '../models/users.model.js';
import HttpError from '../utils/HttpError.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const namePattern = /^[\p{L}][\p{L} .'-]*$/u;
const passwordPattern = /^(?=.{8,72}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s])\S+$/;

const validationError = (fields) => new HttpError(422, 'The given data was invalid.', 'VALIDATION_FAILED', fields);

async function startSession(req, userId, roles) {
  await new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
  req.session.userId = Number(userId);
  req.session.roles = roles;
  await new Promise((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
}

export async function login(req, res, next) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!emailPattern.test(email) || !password) throw validationError({ email: ['Enter a valid email and password.'] });
    const user = await users.findByEmail(email);
    const passwordMatches = user?.password_hash ? await bcrypt.compare(password, user.password_hash) : false;
    if (!user || user.status !== 'ACTIVE' || !passwordMatches) throw new HttpError(401, 'Wrong email or password.', 'UNAUTHENTICATED');
    const roles = await users.rolesFor(user.id);
    if (!roles.length) throw new HttpError(403, 'Your account has no role yet. Please ask the admin to assign one.', 'FORBIDDEN');
    await startSession(req, user.id, roles);
    await db.execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
    res.json({ ok: true, data: { user: { id: user.id, email: user.email, roles } }, meta: {} });
  } catch (error) { next(error); }
}

export async function register(req, res, next) {
  try {
    const firstName = typeof req.body.first_name === 'string' ? req.body.first_name.trim() : '';
    const lastName = typeof req.body.last_name === 'string' ? req.body.last_name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const passwordConfirm = typeof req.body.password_confirm === 'string' ? req.body.password_confirm : '';
    const fields = {};
    if (!firstName || firstName.length > 100 || !namePattern.test(firstName)) fields.first_name = ['Enter a valid first name.'];
    if (!lastName || lastName.length > 100 || !namePattern.test(lastName)) fields.last_name = ['Enter a valid last name.'];
    if (!emailPattern.test(email) || email.length > 254) fields.email = ['Enter a valid email address.'];
    if (!passwordPattern.test(password)) fields.password = ['Use 8–72 characters with uppercase, lowercase, a number, a symbol, and no spaces.'];
    if (passwordConfirm !== password) fields.password_confirm = ['The two passwords do not match.'];
    if (Object.keys(fields).length) throw validationError(fields);
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await users.createStudent({ email, firstName, lastName, passwordHash });
    const roles = await users.rolesFor(user.id);
    await startSession(req, user.id, roles);
    res.status(201).json({ ok: true, data: { user: { id: user.id, email: user.email, roles } }, meta: {} });
  } catch (error) { next(error); }
}

export function logout(req, res, next) {
  req.session.destroy((error) => error ? next(error) : res.json({ ok: true, data: { logged_out: true }, meta: {} }));
}
