import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import * as controller from '../controllers/schedule.controller.js';

const router = Router();
router.get('/', requireAuth, controller.mine);
export default router;
