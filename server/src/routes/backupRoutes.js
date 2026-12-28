import { Router } from 'express';
import { getBackupStats, exportBackup, restoreBackup } from '../controllers/backupController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin'));
router.get('/stats', getBackupStats);
router.get('/export', exportBackup);
router.post('/restore', restoreBackup);

export default router;

