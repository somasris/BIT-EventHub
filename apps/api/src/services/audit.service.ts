import type { Prisma } from '../generated/prisma/client.js';

export type AuditDbHandle = {
  auditLog: {
    create: (args: {
      data: {
        actorId?: string | null;
        targetUserId?: string | null;
        action: string;
        entityType: string;
        entityId: string;
        metadata?: Prisma.InputJsonValue;
        ipAddress?: string | null;
        userAgent?: string | null;
      };
    }) => Promise<unknown>;
  };
};

export interface RecordAuditParams {
  actorId?: string | null;
  targetUserId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function recordAuditLog(db: AuditDbHandle, params: RecordAuditParams): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: params.actorId ?? null,
      targetUserId: params.targetUserId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      ...(params.metadata !== undefined ? { metadata: params.metadata } : {}),
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  });
}
