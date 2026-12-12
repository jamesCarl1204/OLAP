import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import * as C from '../controllers/adminController.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', C.dashboard);

router.get('/users', C.listUsers);
router.post('/users', C.createUser);
router.put('/users/:id', C.updateUser);
router.post('/users/:id/active', C.setActive);
router.post('/users/:id/password', C.resetPassword);

router.get('/account-requests', C.listAccountRequests);
router.post('/account-requests/:id/approve', C.approveRequest);
router.post('/account-requests/:id/reject', C.rejectRequest);

router.get('/permissions', C.getPermissions);
router.put('/permissions', C.setPermission);

router.get('/settings', C.getSettings);
router.put('/settings', C.updateSettings);

router.get('/logs', C.listLogs);
router.get('/reports', C.reports);

router.get('/security', C.security);
router.post('/backups', C.createBackup);
router.get('/backups/:id/download', C.downloadBackup);

export default router;
