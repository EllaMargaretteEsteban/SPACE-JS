import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import * as controller from '../controllers/attendance.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/sessions', controller.sessions);
router.post('/sessions', controller.create);
router.get('/records', controller.records);
router.put('/sessions/:id/records', controller.mark);
export default router;
