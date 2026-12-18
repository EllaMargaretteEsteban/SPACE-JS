import HttpError from '../utils/HttpError.js';

export default function notFound(req, res, next) {
  if (req.originalUrl.startsWith('/api/')) return next(new HttpError(404, 'The requested resource was not found.', 'NOT_FOUND'));
  return res.status(404).type('text').send('Page not found.');
}
