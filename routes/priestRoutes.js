import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import {
  dashboard, listApprovals, details, approve, reject, listRequests, calendar,
  getProfile, updateProfile, changePassword, getAnalytics, getPriestFile,
} from '../controllers/priestController.js';

const router = Router();
router.use(requireAuth, requireRole('priest', 'admin'));

router.get('/dashboard', dashboard);
router.get('/approvals', listApprovals);
router.get('/approvals/:kind/:id', details);
router.post('/approvals/:kind/:id/approve', approve);
router.post('/approvals/:kind/:id/reject', reject);
router.get('/requests', listRequests);
router.get('/calendar', calendar);
router.get('/reports', getAnalytics);
router.get('/files/:id', getPriestFile);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/profile/password', changePassword);

export default router;
