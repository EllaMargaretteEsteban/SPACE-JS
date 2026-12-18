import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import * as controller from '../controllers/me.controller.js';

const router = Router();
router.get('/', requireAuth, controller.show);
export default router;
