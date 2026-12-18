import { Router } from 'express';
import * as controller from '../controllers/rooms.controller.js';

const router = Router();
router.get('/', controller.list);
router.get('/:id', controller.show);
export default router;
