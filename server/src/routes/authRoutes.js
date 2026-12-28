import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, studentLogin, getMe, changePassword } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, studentLoginSchema } from '../utils/validators.js';
import { env } from '../config/env.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.loginRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please wait a few minutes and try again.',
  },
});

router.post('/login', loginLimiter, validateBody(loginSchema), login);
router.post('/student/login', loginLimiter, validateBody(studentLoginSchema), studentLogin);
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, changePassword);

export default router;

