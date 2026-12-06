import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middleware/auth';
import { publicRouter } from './modules/public/public.routes';
import { authRouter } from './modules/auth/auth.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { patientRouter } from './modules/patient/patient.routes';
import { doctorRouter } from './modules/doctor/doctor.routes';
import { adminRouter } from './modules/admin/admin.routes';

function resolveWebDistDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'apps/web-doctor/dist'),
    path.resolve(process.cwd(), '../web-doctor/dist'),
    path.resolve(__dirname, '../../web-doctor/dist'),
    path.resolve(__dirname, '../../../web-doctor/dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createApp() {
  const app = express();

  // Required behind Render / reverse proxies for accurate IP rate limiting
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(
    '/api/v1/auth',
    rateLimit({
      windowMs: 60 * 1000,
      limit: 60,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    })
  );

  app.use('/uploads', express.static(path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR)));

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'dental-clinic-backend',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/patient', patientRouter);
  app.use('/api/v1/doctor', doctorRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  const webDistDir = resolveWebDistDir();
  if (webDistDir) {
    app.use(express.static(webDistDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
