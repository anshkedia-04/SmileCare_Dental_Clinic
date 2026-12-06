import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export async function recordAuditLog(params: {
  clinicId: string;
  actorUserId?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  return prisma.auditLog.create({
    data: {
      clinicId: params.clinicId,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadataJson: (params.metadata ?? {}) as Prisma.InputJsonValue,
      ipAddress: params.ipAddress,
    },
  });
}
