import { Router } from 'express';
import * as controller from '../controllers/config.controller.js';

const router = Router();
router.get('/', controller.show);
export default router;
