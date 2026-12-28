import { Router } from 'express';
import {
  listStudentAccounts,
  createStudentAccount,
  generateDefaultStudentAccounts,
  updateStudentAccount,
  deleteStudentAccount,
} from '../controllers/studentAccountController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createStudentAccountSchema,
  updateStudentAccountSchema,
} from '../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('admin'));
router.get('/', listStudentAccounts);
router.post('/', validateBody(createStudentAccountSchema), createStudentAccount);
router.post('/generate-defaults', generateDefaultStudentAccounts);
router.put('/:id', validateBody(updateStudentAccountSchema), updateStudentAccount);
router.delete('/:id', deleteStudentAccount);

export default router;

