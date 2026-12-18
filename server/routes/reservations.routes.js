import { Router } from 'express';
import * as controller from '../controllers/reservations.controller.js';
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';

const router = Router();
router.use(requireAuth);
router.get('/', controller.list);
router.post('/', requireRole('FACULTY', 'MAYOR', 'PROGRAM_HEAD', 'ADMIN'), controller.create);
router.get('/:id', controller.show);
router.patch('/:id', controller.update);
router.put('/:id', controller.update);
router.delete('/:id', controller.remove);
export default router;
