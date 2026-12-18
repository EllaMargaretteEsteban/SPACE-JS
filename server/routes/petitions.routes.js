import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import * as controller from '../controllers/petitions.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/', controller.list);
router.post('/', requireRole('STUDENT', 'MAYOR', 'ADMIN'), controller.create);
router.post('/:id/signatures', requireRole('STUDENT', 'MAYOR', 'ADMIN'), controller.sign);
export default router;
