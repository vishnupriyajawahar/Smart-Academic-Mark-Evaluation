import { Router } from 'express';
import {
  listStudents,
  getStudentByRegister,
  getStudentFiltersMeta,
  createStudent,
  updateStudent,
  deleteStudent,
} from '../controllers/studentController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { studentSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('admin', 'staff'));
router.get('/', listStudents);
router.get('/meta/filters', getStudentFiltersMeta);
router.get('/register/:registerNumber', getStudentByRegister);
router.post('/', authorize('admin'), validateBody(studentSchema), createStudent);
router.put('/:id', authorize('admin'), validateBody(studentSchema), updateStudent);
router.delete('/:id', authorize('admin'), deleteStudent);

export default router;

