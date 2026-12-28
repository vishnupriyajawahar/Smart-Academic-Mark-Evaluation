import { Router } from 'express';
import {
  getSubjectReport,
  getClassReport,
  exportSubjectExcel,
  exportClassExcel,
} from '../controllers/reportController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin', 'staff'));
router.get('/subject/:subjectId', getSubjectReport);
router.get('/subject/:subjectId/excel', exportSubjectExcel);
router.get('/class', getClassReport);
router.get('/class/excel', exportClassExcel);

export default router;

