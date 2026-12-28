import { Router } from 'express';
import {
  getSubjectSheet,
  saveSingleMark,
  bulkSaveMarks,
  recalculateSubjectMarks,
  submitSubjectMarks,
  unlockSubjectMarks,
  getStudentMarksheet,
} from '../controllers/marksController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { bulkSaveMarksSchema, saveMarkEntrySchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('admin', 'staff'));
router.get('/sheet/:subjectId', getSubjectSheet);
router.post('/entry', validateBody(saveMarkEntrySchema), saveSingleMark);
router.post('/bulk', validateBody(bulkSaveMarksSchema), bulkSaveMarks);
router.post('/calculate/:subjectId', recalculateSubjectMarks);
router.post('/submit/:subjectId', submitSubjectMarks);
router.post('/unlock/:subjectId', authorize('admin'), unlockSubjectMarks);
router.get('/marksheet/:registerNumber', getStudentMarksheet);

export default router;

