import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler, authenticate } from '../../middleware/auth';
import { badRequest, forbidden, notFound, unauthorized } from '../../lib/errors';
import {
  normalizeMobile,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../lib/jwt';
import { otpProvider } from '../../providers/otp';
import { allocateClinicCode, serializePatientProfile } from '../../services/clinical-rules.service';
import { recordAuditLog } from '../../services/audit.service';

export const authRouter = Router();

const requestOtpSchema = z.object({
  clinicCode: z.string().min(2),
  mobileNumber: z.string().min(7),
  portalType: z.enum(['PATIENT', 'DOCTOR', 'ADMIN', 'STAFF_DOCTOR']),
});

function allowedStaffRoles(portalType: 'DOCTOR' | 'ADMIN' | 'STAFF_DOCTOR') {
  if (portalType === 'DOCTOR') return ['DENTIST'];
  if (portalType === 'ADMIN') return ['CLINIC_ADMIN', 'RECEPTION_STAFF', 'SUPER_ADMIN'];
  return ['DENTIST', 'CLINIC_ADMIN', 'RECEPTION_STAFF', 'SUPER_ADMIN'];
}

authRouter.post(
  '/otp/request',
  asyncHandler(async (req, res) => {
    const input = requestOtpSchema.parse(req.body);
    const clinic = await prisma.clinic.findUnique({
      where: { code: input.clinicCode.toUpperCase() },
    });
    if (!clinic || !clinic.isActive) {
      throw notFound('Dental clinic not found or inactive', 'CLINIC_NOT_FOUND');
    }

    const mobile = normalizeMobile(input.mobileNumber);

    if (input.portalType !== 'PATIENT') {
      const allowedRoles = allowedStaffRoles(input.portalType);
      const staffUser = await prisma.user.findUnique({
        where: { clinicId_mobileNumber: { clinicId: clinic.id, mobileNumber: mobile } },
      });
      if (!staffUser || !staffUser.isActive || !allowedRoles.includes(staffUser.role)) {
        throw forbidden(
          `No active ${input.portalType === 'STAFF_DOCTOR' ? 'staff/doctor' : input.portalType.toLowerCase()} account registered with this mobile number at ${clinic.name}`,
          'ACCOUNT_NOT_REGISTERED'
        );
      }
    }

    const otpMeta = await otpProvider.sendOtp(clinic.id, mobile);
    res.json({
      message: `OTP sent to ${mobile} for ${clinic.name}`,
      ...otpMeta,
    });
  })
);

const verifyOtpSchema = z.object({
  clinicCode: z.string().min(2),
  mobileNumber: z.string().min(7),
  otp: z.string().min(4),
  portalType: z.enum(['PATIENT', 'DOCTOR', 'ADMIN', 'STAFF_DOCTOR']),
});

authRouter.post(
  '/otp/verify',
  asyncHandler(async (req, res) => {
    const input = verifyOtpSchema.parse(req.body);
    const clinic = await prisma.clinic.findUnique({
      where: { code: input.clinicCode.toUpperCase() },
      include: { branches: { where: { isActive: true }, orderBy: { isMainBranch: 'desc' } } },
    });
    if (!clinic || !clinic.isActive) {
      throw notFound('Dental clinic not found');
    }

    const mobile = normalizeMobile(input.mobileNumber);
    await otpProvider.verifyOtp(clinic.id, mobile, input.otp);

    let user = await prisma.user.findUnique({
      where: { clinicId_mobileNumber: { clinicId: clinic.id, mobileNumber: mobile } },
    });

    let requiresProfileCompletion = false;

    if (input.portalType === 'PATIENT') {
      if (!user) {
        const mainBranch = clinic.branches[0];
        if (!mainBranch) throw badRequest('Clinic has no active branch configured');

        user = await prisma.$transaction(async (tx) => {
          const patientCode = await allocateClinicCode(tx, clinic.id, 'PATIENT');
          const createdUser = await tx.user.create({
            data: {
              clinicId: clinic.id,
              mobileNumber: mobile,
              fullName: 'New Patient',
              role: 'PATIENT',
            },
          });
          await tx.patient.create({
            data: {
              clinicId: clinic.id,
              userId: createdUser.id,
              branchId: mainBranch.id,
              patientCode,
              fullName: 'New Patient',
              mobileNumber: mobile,
              profileCompleted: false,
            },
          });
          return createdUser;
        });
        requiresProfileCompletion = true;
      } else if (user.role !== 'PATIENT') {
        throw forbidden('This mobile number belongs to clinic staff, not a patient account');
      }
    } else {
      const allowedRoles = allowedStaffRoles(input.portalType);
      if (!user || !user.isActive || !allowedRoles.includes(user.role)) {
        throw forbidden(`Mobile number is not authorized for ${input.portalType} portal`);
      }
    }

    const [patientRecord, dentistRecord] = await Promise.all([
      user.role === 'PATIENT'
        ? prisma.patient.findUnique({
            where: { userId: user.id },
            include: {
              primaryDentist: { include: { user: true } },
              consultingDentists: { where: { isActive: true }, include: { dentist: { include: { user: true } } } },
            },
          })
        : null,
      user.role === 'DENTIST'
        ? prisma.dentistProfile.findUnique({
            where: { userId: user.id },
            include: { user: true, schedules: true, leaves: true },
          })
        : null,
    ]);

    if (patientRecord && !patientRecord.profileCompleted) {
      requiresProfileCompletion = true;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const accessToken = signAccessToken({
      sub: user.id,
      clinicId: clinic.id,
      clinicCode: clinic.code,
      role: user.role,
      dentistId: dentistRecord?.id ?? null,
      patientId: patientRecord?.id ?? null,
    });

    const refreshToken = signRefreshToken(user.id, clinic.id);
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        clinicId: clinic.id,
        tokenHash: sha256(refreshToken),
        deviceInfo: req.headers['user-agent'] ?? 'unknown',
        expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      },
    });

    await recordAuditLog({
      clinicId: clinic.id,
      actorUserId: user.id,
      actorRole: user.role,
      action: 'USER_LOGIN_OTP',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({
      accessToken,
      refreshToken,
      requiresProfileCompletion,
      user: {
        id: user.id,
        clinicId: clinic.id,
        clinicCode: clinic.code,
        clinicName: clinic.name,
        mobileNumber: user.mobileNumber,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      patient: patientRecord ? serializePatientProfile(patientRecord) : null,
      dentist: dentistRecord
        ? {
            id: dentistRecord.id,
            userId: dentistRecord.userId,
            branchId: dentistRecord.branchId,
            fullName: dentistRecord.user.fullName,
            mobileNumber: dentistRecord.user.mobileNumber,
            registrationNo: dentistRecord.registrationNo,
            specialties: dentistRecord.specialties,
            consultationFeeCents: dentistRecord.consultationFeeCents,
            slotDurationMins: dentistRecord.slotDurationMins,
            isActive: dentistRecord.isActive,
            schedules: dentistRecord.schedules,
            leaves: dentistRecord.leaves.map((l) => ({
              ...l,
              startDate: l.startDate.toISOString(),
              endDate: l.endDate.toISOString(),
            })),
          }
        : null,
    });
  })
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string().min(10) }).parse(req.body);
    let payload: { sub: string; clinicId: string };
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw unauthorized('Invalid refresh token');
    }

    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
    });
    if (!tokenRecord || tokenRecord.revokedAt || tokenRecord.expiresAt < new Date()) {
      throw unauthorized('Refresh token revoked or expired');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { clinic: true, dentist: true, patient: true },
    });
    if (!user || !user.isActive) {
      throw unauthorized('User account inactive');
    }

    await prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { revokedAt: new Date() },
    });

    const newRefreshToken = signRefreshToken(user.id, user.clinicId);
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        clinicId: user.clinicId,
        tokenHash: sha256(newRefreshToken),
        expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      },
    });

    const accessToken = signAccessToken({
      sub: user.id,
      clinicId: user.clinicId,
      clinicCode: user.clinic.code,
      role: user.role,
      dentistId: user.dentist?.id ?? null,
      patientId: user.patient?.id ?? null,
    });

    res.json({ accessToken, refreshToken: newRefreshToken });
  })
);

authRouter.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : null;
    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(refreshToken), userId: req.auth!.sub },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ message: 'Logged out' });
  })
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findFirst({
      where: { id: req.auth!.sub, clinicId: req.auth!.clinicId },
      include: {
        clinic: true,
        patient: {
          include: {
            primaryDentist: { include: { user: true } },
            consultingDentists: { where: { isActive: true }, include: { dentist: { include: { user: true } } } },
          },
        },
        dentist: { include: { user: true, schedules: true, leaves: true } },
      },
    });
    if (!user) throw notFound('User not found');

    res.json({
      id: user.id,
      clinicId: user.clinicId,
      clinicCode: user.clinic.code,
      clinicName: user.clinic.name,
      mobileNumber: user.mobileNumber,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      patient: user.patient ? serializePatientProfile(user.patient) : null,
      dentist: user.dentist
        ? {
            id: user.dentist.id,
            userId: user.dentist.userId,
            branchId: user.dentist.branchId,
            fullName: user.dentist.user.fullName,
            mobileNumber: user.dentist.user.mobileNumber,
            registrationNo: user.dentist.registrationNo,
            specialties: user.dentist.specialties,
            consultationFeeCents: user.dentist.consultationFeeCents,
            slotDurationMins: user.dentist.slotDurationMins,
            isActive: user.dentist.isActive,
            schedules: user.dentist.schedules,
            leaves: user.dentist.leaves,
          }
        : null,
    });
  })
);
