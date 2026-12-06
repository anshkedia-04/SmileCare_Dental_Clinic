import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4500),
  DATABASE_URL: z
    .string()
    .default('postgresql://dental_admin:dental_secret@localhost:5432/dental_saas?schema=public'),
  CORS_ORIGIN: z.string().default('*'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-dental-access-secret-key-2026'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-dental-refresh-secret-key-2026'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  OTP_PROVIDER: z.enum(['dev', 'firebase']).default('dev'),
  DEV_OTP_FIXED_CODE: z.string().default('123456'),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  LOCAL_UPLOAD_DIR: z.string().default('./uploads'),
  NOTIFICATION_PROVIDER: z.enum(['in_app', 'fcm_apns']).default('in_app'),
});

export const env = envSchema.parse(process.env);
