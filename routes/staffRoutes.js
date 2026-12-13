import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { listMarriages } from '../controllers/marriageController.js';
import { listRequests, listBaptisms, listMasses, searchRegistry, act, getFile, getCertificatePdf } from '../controllers/staffController.js';
import { actBaptism, actMass, actMarriage, retryEmailCtl, listRecords } from '../controllers/staffModuleController.js';
import { getReports, listPayments, createRecord } from '../controllers/reportController.js';
import { approvedIds } from '../controllers/priestController.js';

const router = Router();
router.use(requireAuth, requireRole('admin', 'staff'));

router.get('/requests', listRequests);
router.get('/baptisms', listBaptisms);
router.get('/masses', listMasses);
router.get('/registry', searchRegistry);
router.post('/registry', createRecord);
router.post('/requests/:id/:action', act);
router.get('/files/:id', getFile);
router.get('/marriages', listMarriages);
router.get('/requests/:id/certificate.pdf', getCertificatePdf);
router.post('/baptisms/:id/:action', actBaptism);
router.post('/masses/:id/:action', actMass);
router.post('/marriages/:id/:action', actMarriage);
router.post('/emails/:id/retry', retryEmailCtl);
router.get('/records', listRecords);
router.get('/reports', getReports);
router.get('/payments', listPayments);
router.get('/priest-approvals', approvedIds);
export default router;