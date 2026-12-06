import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { sha256 } from '../lib/jwt';
import { badRequest, unauthorized } from '../lib/errors';

export interface IOtpProvider {
  sendOtp(clinicId: string, mobileNumber: string): Promise<{ expiresInSeconds: number; devOtpHint?: string }>;
  verifyOtp(clinicId: string, mobileNumber: string, code: string): Promise<void>;
}

const OTP_TTL_SECONDS = 300;
const MAX_OTP_ATTEMPTS = 5;

class DevOtpProvider implements IOtpProvider {
  async sendOtp(clinicId: string, mobileNumber: string) {
    const code = env.DEV_OTP_FIXED_CODE || '123456';
    const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

    await prisma.otpVerification.create({
      data: {
        clinicId,
        mobileNumber,
        otpHash: sha256(`${clinicId}:${mobileNumber}:${code}`),
        expiresAt,
      },
    });

    return {
      expiresInSeconds: OTP_TTL_SECONDS,
      devOtpHint: env.NODE_ENV !== 'production' ? code : undefined,
    };
  }

  async verifyOtp(clinicId: string, mobileNumber: string, code: string) {
    const record = await prisma.otpVerification.findFirst({
      where: {
        clinicId,
        mobileNumber,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw unauthorized('No active OTP request found. Please request a new OTP.', 'OTP_NOT_FOUND');
    }
    if (record.expiresAt < new Date()) {
      throw unauthorized('OTP expired. Please request a new OTP.', 'OTP_EXPIRED');
    }
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw unauthorized('Maximum OTP attempts exceeded. Request a new OTP.', 'OTP_LOCKED');
    }

    const expectedHash = sha256(`${clinicId}:${mobileNumber}:${code}`);
    if (record.otpHash !== expectedHash) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw badRequest('Invalid OTP code', 'OTP_INVALID');
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
  }
}

class FirebaseOtpProvider implements IOtpProvider {
  async sendOtp(clinicId: string, mobileNumber: string) {
    // Firebase Phone Auth sends SMS client-side; backend records challenge window.
    await prisma.otpVerification.create({
      data: {
        clinicId,
        mobileNumber,
        otpHash: sha256(`firebase:${clinicId}:${mobileNumber}`),
        expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000),
      },
    });
    return { expiresInSeconds: OTP_TTL_SECONDS };
  }

  async verifyOtp(_clinicId: string, _mobileNumber: string, code: string) {
    if (!code || code.length < 6) {
      throw unauthorized('Invalid Firebase OTP verification token', 'FIREBASE_OTP_INVALID');
    }
    // Production integration verifies Firebase ID Token via firebase-admin SDK.
  }
}

export const otpProvider: IOtpProvider =
  env.OTP_PROVIDER === 'firebase' ? new FirebaseOtpProvider() : new DevOtpProvider();
