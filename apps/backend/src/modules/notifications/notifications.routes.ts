import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler, authenticate } from '../../middleware/auth';
import { notFound } from '../../lib/errors';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { clinicId: req.auth!.clinicId, userId: req.auth!.sub },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ notifications });
  })
);

notificationsRouter.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const existing = await prisma.notification.findFirst({
      where: {
        id: String(req.params.id),
        clinicId: req.auth!.clinicId,
        userId: req.auth!.sub,
      },
    });
    if (!existing) throw notFound('Notification not found');

    const notification = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true },
    });
    res.json({ notification });
  })
);

notificationsRouter.post(
  '/push-token',
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        platform: z.enum(['IOS', 'ANDROID', 'WEB']),
        token: z.string().min(8),
      })
      .parse(req.body);

    const record = await prisma.devicePushToken.upsert({
      where: { userId_token: { userId: req.auth!.sub, token: input.token } },
      update: { platform: input.platform },
      create: {
        userId: req.auth!.sub,
        clinicId: req.auth!.clinicId,
        platform: input.platform,
        token: input.token,
      },
    });
    res.status(201).json({ pushToken: record });
  })
);
