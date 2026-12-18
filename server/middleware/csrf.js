import HttpError from '../utils/HttpError.js';

export default function csrf(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-Requested-With') !== 'XMLHttpRequest') {
    return next(new HttpError(403, 'API writes require the X-Requested-With header.', 'CSRF_INVALID'));
  }
  return next();
}
