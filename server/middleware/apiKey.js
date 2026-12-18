import { createHash, timingSafeEqual } from 'node:crypto';
import db from '../db.js';
import HttpError from '../utils/HttpError.js';

export default async function apiKey(req, res, next) {
  try {
    const key = req.get('X-API-Key');
    if (!key) return next(new HttpError(401, 'A valid API key is required.', 'UNAUTHENTICATED'));
    const prefix = key.slice(0, 12);
    const [rows] = await db.execute('SELECT id, user_id, key_hash, scopes FROM api_keys WHERE key_prefix = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1', [prefix]);
    if (!rows.length) return next(new HttpError(401, 'A valid API key is required.', 'UNAUTHENTICATED'));
    const supplied = Buffer.from(createHash('sha256').update(key).digest('hex'));
    const saved = Buffer.from(rows[0].key_hash);
    if (supplied.length !== saved.length || !timingSafeEqual(supplied, saved)) return next(new HttpError(401, 'A valid API key is required.', 'UNAUTHENTICATED'));
    req.apiKey = { id: rows[0].id, userId: rows[0].user_id, scopes: JSON.parse(rows[0].scopes) };
    return next();
  } catch (error) { return next(error); }
}
