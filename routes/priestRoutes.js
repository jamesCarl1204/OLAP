import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import {
  dashboard, listApprovals, approve, reject, listRequests, calendar,
  getProfile, updateProfile, changePassword,
} from '../controllers/priestController.js';
import { getReports } from '../controllers/reportController.js';

const router = Router();
router.use(requireAuth, requireRole('priest', 'admin'));

router.get('/dashboard', dashboard);
router.get('/approvals', listApprovals);
router.post('/approvals/:kind/:id/approve', approve);
router.post('/approvals/:kind/:id/reject', reject);
router.get('/requests', listRequests);
router.get('/calendar', calendar);
router.get('/reports', getReports);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/profile/password', changePassword);

export default router;