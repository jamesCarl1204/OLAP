import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { listRequests, listBaptisms, listMasses, searchRegistry, act, getFile, getCertificatePdf } from '../controllers/staffController.js';
import { actBaptism, actMass, retryEmailCtl, listRecords } from '../controllers/staffModuleController.js';
import { getReports, listPayments, createRecord } from '../controllers/reportController.js';
import { approvedIds } from '../controllers/priestController.js';
import { requirePermission as perm } from '../middleware/permissionMiddleware.js';
import * as N from '../controllers/announcementController.js';
import { handleAnnouncementUpload } from '../middleware/uploadProof.js';
import { listFunerals, actFuneral, staffFormPdf } from '../controllers/funeralController.js';

const router = Router();
router.use(requireAuth, requireRole('admin', 'staff'));

const manage = perm('announcements.manage');
const funerals = perm('funerals.manage');

// announcements
router.get('/announcements', manage, N.list);
router.post('/announcements', manage, handleAnnouncementUpload, N.create);
router.put('/announcements/:id', manage, handleAnnouncementUpload, N.update);
router.post('/announcements/:id/publish', manage, N.publish);
router.delete('/announcements/:id', manage, N.remove);

// lists (read)
router.get('/requests', listRequests);
router.get('/baptisms', listBaptisms);
router.get('/masses', listMasses);
router.get('/registry', searchRegistry);
router.get('/records', listRecords);
router.get('/payments', listPayments);
router.get('/priest-approvals', approvedIds);
router.get('/files/:id', getFile);
router.get('/requests/:id/certificate.pdf', getCertificatePdf);
router.get('/reports', perm('reports.view'), getReports);

// actions (write) - may permission na
router.post('/registry', perm('records.manage'), createRecord);
router.post('/requests/:id/:action', perm('requests.manage'), act);
router.post('/baptisms/:id/:action', perm('baptisms.manage'), actBaptism);
router.post('/masses/:id/:action', perm('masses.manage'), actMass);
router.post('/emails/:id/retry', perm('emails.manage'), retryEmailCtl);

// funerals
router.get('/funerals', funerals, listFunerals);
router.post('/funerals/:id/:action', funerals, actFuneral);
router.get('/funerals/:id/form.pdf', funerals, staffFormPdf);

export default router;