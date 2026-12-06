import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler } from '../../middleware/auth';
import { conflict } from '../../lib/errors';
import { normalizeMobile } from '../../lib/jwt';
import { recordAuditLog } from '../../services/audit.service';

export const publicRouter = Router();

publicRouter.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const plans = await prisma.subscriptionPlan.findMany({
      orderBy: { monthlyPriceCents: 'asc' },
    });
    res.json({ plans });
  })
);

publicRouter.get(
  '/clinics',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const clinics = await prisma.clinic.findMany({
      where: {
        isActive: true,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { code: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        code: true,
        slug: true,
        name: true,
        phone: true,
        address: true,
        branches: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            code: true,
            city: true,
            address: true,
            isMainBranch: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ clinics });
  })
);

const onboardSchema = z.object({
  clinicName: z.string().min(2),
  clinicCode: z
    .string()
    .min(3)
    .max(12)
    .regex(/^[A-Z0-9]+$/i, 'Clinic code must be alphanumeric'),
  phone: z.string().min(7),
  email: z.string().email(),
  address: z.string().min(4),
  branchName: z.string().min(2).default('Main Branch'),
  branchCity: z.string().min(2).default('City Center'),
  adminName: z.string().min(2),
  adminMobile: z.string().min(7),
  planCode: z.string().default('GROWTH'),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']).default('MONTHLY'),
});

publicRouter.post(
  '/clinics/onboard',
  asyncHandler(async (req, res) => {
    const input = onboardSchema.parse(req.body);
    const upperCode = input.clinicCode.toUpperCase();
    const slug = `${upperCode.toLowerCase()}-${Date.now().toString(36).slice(-4)}`;

    const existing = await prisma.clinic.findUnique({ where: { code: upperCode } });
    if (existing) {
      throw conflict(`Clinic code ${upperCode} is already registered`, 'CLINIC_EXISTS');
    }

    const plan = await prisma.subscriptionPlan.findUnique({ where: { code: input.planCode } });
    if (!plan) {
      throw conflict('Selected SaaS subscription plan does not exist');
    }

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + (input.billingCycle === 'YEARLY' ? 12 : 1));

    const result = await prisma.$transaction(async (tx) => {
      const clinic = await tx.clinic.create({
        data: {
          code: upperCode,
          slug,
          name: input.clinicName,
          phone: normalizeMobile(input.phone),
          email: input.email,
          address: input.address,
          patientIdPrefix: upperCode,
        },
      });

      const branch = await tx.branch.create({
        data: {
          clinicId: clinic.id,
          name: input.branchName,
          code: 'MAIN',
          phone: normalizeMobile(input.phone),
          address: input.address,
          city: input.branchCity,
          isMainBranch: true,
        },
      });

      await tx.clinicSubscription.create({
        data: {
          clinicId: clinic.id,
          planId: plan.id,
          billingCycle: input.billingCycle,
          status: 'ACTIVE',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      });

      const adminUser = await tx.user.create({
        data: {
          clinicId: clinic.id,
          mobileNumber: normalizeMobile(input.adminMobile),
          fullName: input.adminName,
          email: input.email,
          role: 'CLINIC_ADMIN',
        },
      });

      return { clinic, branch, adminUser };
    });

    await recordAuditLog({
      clinicId: result.clinic.id,
      actorUserId: result.adminUser.id,
      actorRole: 'CLINIC_ADMIN',
      action: 'CLINIC_ONBOARDED',
      entityType: 'Clinic',
      entityId: result.clinic.id,
      metadata: { planCode: input.planCode, billingCycle: input.billingCycle },
      ipAddress: req.ip,
    });

    res.status(201).json(result);
  })
);
