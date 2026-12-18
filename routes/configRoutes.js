import { Router } from 'express';
import { publicConfig } from '../services/settingsService.js';

const router = Router();
router.get('/', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await publicConfig());
});
export default router;