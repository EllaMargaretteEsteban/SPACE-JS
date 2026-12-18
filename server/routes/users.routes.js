import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import * as controller from '../controllers/users.controller.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));
router.get('/', controller.list);
router.get('/:id', controller.show);
export default router;
