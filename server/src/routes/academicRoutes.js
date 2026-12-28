import { Router } from 'express';
import {
  listAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  deleteAcademicYear,
  listSemesters,
  createSemester,
  updateSemester,
  deleteSemester,
} from '../controllers/academicController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { academicYearSchema, semesterSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('admin', 'staff'));

// Academic years
router.get('/years', listAcademicYears);
router.post('/years', authorize('admin'), validateBody(academicYearSchema), createAcademicYear);
router.put('/years/:id', authorize('admin'), validateBody(academicYearSchema), updateAcademicYear);
router.delete('/years/:id', authorize('admin'), deleteAcademicYear);

// Semesters
router.get('/semesters', listSemesters);
router.post('/semesters', authorize('admin'), validateBody(semesterSchema), createSemester);
router.put('/semesters/:id', authorize('admin'), validateBody(semesterSchema), updateSemester);
router.delete('/semesters/:id', authorize('admin'), deleteSemester);

export default router;

