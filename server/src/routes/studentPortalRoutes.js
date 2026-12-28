import { Router } from 'express';
import {
  getStudentProfile,
  getStudentMarks,
  getStudentConsolidated,
  getStudentPublishedMarksheet,
} from '../controllers/studentPortalController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Strictly isolated to authenticated student accounts only
router.use(authenticate, authorize('student'));
router.get('/profile', getStudentProfile);
router.get('/marks', getStudentMarks);
router.get('/consolidated', getStudentConsolidated);
router.get('/marksheet', getStudentPublishedMarksheet);

export default router;

