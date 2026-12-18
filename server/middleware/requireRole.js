import HttpError from '../utils/HttpError.js';

export default function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const roles = req.session?.roles ?? [];
    if (!allowedRoles.some((role) => roles.includes(role))) return next(new HttpError(403, 'Your role is not allowed to do this.', 'FORBIDDEN'));
    return next();
  };
}
