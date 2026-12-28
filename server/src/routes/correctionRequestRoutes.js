import { Router } from 'express';
import {
  createStudentCorrectionRequest,
  listMyCorrectionRequests,
  markMyRequestsSeen,
  listCorrectionRequests,
  updateCorrectionRequestStatus,
} from '../controllers/correctionRequestController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createCorrectionRequestSchema,
  updateCorrectionRequestStatusSchema,
} from '../utils/validators.js';

const router = Router();

router.use(authenticate);

// Student endpoints — strictly isolated to authenticated student's own Register Number
router.post(
  '/student',
  authorize('student'),
  validateBody(createCorrectionRequestSchema),
  createStudentCorrectionRequest
);
router.get('/student/mine', authorize('student'), listMyCorrectionRequests);
router.post('/student/mark-seen', authorize('student'), markMyRequestsSeen);

// Staff & Admin endpoints — staff scoped strictly to assigned subjects
router.get('/', authorize('admin', 'staff'), listCorrectionRequests);
router.put(
  '/:id/status',
  authorize('admin', 'staff'),
  validateBody(updateCorrectionRequestStatusSchema),
  updateCorrectionRequestStatus
);

export default router;

