import { Router } from 'express';
import { listStaff, createStaff, updateStaff, deleteStaff } from '../controllers/staffController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createStaffSchema, updateStaffSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate);
router.get('/', authorize('admin'), listStaff);
router.post('/', authorize('admin'), validateBody(createStaffSchema), createStaff);
router.put('/:id', authorize('admin'), validateBody(updateStaffSchema), updateStaff);
router.delete('/:id', authorize('admin'), deleteStaff);

export default router;

