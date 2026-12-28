import { Router } from 'express';
import {
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
} from '../controllers/subjectController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { subjectSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('admin', 'staff'));
router.get('/', listSubjects);
router.post('/', authorize('admin'), validateBody(subjectSchema), createSubject);
router.put('/:id', authorize('admin'), validateBody(subjectSchema), updateSubject);
router.delete('/:id', authorize('admin'), deleteSubject);

export default router;

