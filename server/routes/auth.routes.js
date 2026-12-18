import { Router } from 'express';
import HttpError from '../utils/HttpError.js';
import * as controller from '../controllers/auth.controller.js';

const router = Router();

router.post('/dev-login', (req, res, next) => {
  const address = req.ip?.replace(/^::ffff:/, '');
  const isLoopback = ['127.0.0.1', '::1'].includes(address);
  if (process.env.APP_ENV !== 'local' || process.env.AUTH_DRIVER !== 'dev' || !isLoopback) {
    return next(new HttpError(404, 'The requested resource was not found.', 'NOT_FOUND'));
  }
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.userId = 1;
    req.session.roles = ['ADMIN'];
    return res.json({ ok: true, data: { user: { id: 1, email: 'admin@example.test', roles: ['ADMIN'] } }, meta: {} });
  });
});

router.post('/register', controller.register);
router.post('/login', controller.login);
router.post('/logout', controller.logout);

export default router;
