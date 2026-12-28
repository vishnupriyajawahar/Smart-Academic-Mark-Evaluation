import { Router } from 'express';
import {
  getSettings,
  getPublicCollegeInfo,
  updateSettings,
} from '../controllers/settingsController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { updateSettingsSchema } from '../utils/validators.js';

const router = Router();

router.get('/public', getPublicCollegeInfo);
router.get('/', authenticate, getSettings);
router.put('/', authenticate, authorize('admin'), validateBody(updateSettingsSchema), updateSettings);

export default router;

