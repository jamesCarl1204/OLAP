import { Router } from 'express';
import { listPublic, getPublic, publicImage } from '../controllers/announcementController.js';

const router = Router();
router.get('/', listPublic);
router.get('/image/:id', publicImage);
router.get('/:id', getPublic);
export default router;