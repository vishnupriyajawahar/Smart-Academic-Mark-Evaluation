import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import academicRoutes from './routes/academicRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import subjectRoutes from './routes/subjectRoutes.js';
import marksRoutes from './routes/marksRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import backupRoutes from './routes/backupRoutes.js';
import studentPortalRoutes from './routes/studentPortalRoutes.js';
import studentAccountRoutes from './routes/studentAccountRoutes.js';
import correctionRequestRoutes from './routes/correctionRequestRoutes.js';

const DEV_LOOPBACK_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const normalizedAllowedOrigins = env.clientUrls.map((u) => u.replace(/\/+$/, ''));

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (
          normalizedAllowedOrigins.includes(normalizedOrigin) ||
          normalizedAllowedOrigins.includes('*') ||
          (!env.isProd && DEV_LOOPBACK_ORIGIN_REGEX.test(normalizedOrigin))
        ) {
          return callback(null, true);
        }
        if (!env.isProd) {
          console.warn(`[CORS] Blocked origin: ${origin}`);
        }
        const err = new Error('Origin not allowed by CORS policy');
        err.statusCode = 403;
        return callback(err);
      },
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMax,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many requests. Please slow down and try again shortly.',
      },
    })
  );

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  if (!env.isProd) {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/academic', academicRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/subjects', subjectRoutes);
  app.use('/api/marks', marksRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/backup', backupRoutes);
  app.use('/api/student-portal', studentPortalRoutes);
  app.use('/api/student-accounts', studentAccountRoutes);
  app.use('/api/correction-requests', correctionRequestRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

