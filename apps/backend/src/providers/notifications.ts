import { prisma } from '../lib/prisma';

export interface NotifyParams {
  clinicId: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  referenceId?: string;
}

export async function dispatchNotification(params: NotifyParams) {
  const notification = await prisma.notification.create({
    data: {
      clinicId: params.clinicId,
      userId: params.userId,
      title: params.title,
      body: params.body,
      type: params.type,
      referenceId: params.referenceId,
    },
  });

  // In production when NOTIFICATION_PROVIDER=fcm_apns, look up DevicePushToken rows
  // for params.userId and dispatch via Firebase Admin / APNs HTTP/2 client.
  return notification;
}
