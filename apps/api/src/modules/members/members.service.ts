import type {
  AccountStatus,
  AdminCreateMemberInput,
  AdminMemberListQuery,
  AdminUpdateMemberInput,
  AuthRole,
  AuthUserDto,
  PaginationMeta,
} from '@bit-event-hub/shared';
import { env } from '../../config/env.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { EmailDeliveryResult, EmailService } from '../../services/email.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import {
  generateOpaqueToken,
  generateTemporaryPassword,
  hashPassword,
  hashToken,
} from '../../utils/crypto.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { toAuthUserDto } from '../../utils/userMapper.js';

export interface MemberStatusCounts {
  total: number;
  PENDING_APPROVAL: number;
  ACTIVE: number;
  REJECTED: number;
  SUSPENDED: number;
}

export interface AdminMemberListResult {
  items: AuthUserDto[];
  pagination: PaginationMeta;
  counts: MemberStatusCounts;
}

export interface MemberAuditEntryDto {
  id: string;
  action: string;
  actorName: string | null;
  actorEmail: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface AdminMemberDetailResult {
  member: AuthUserDto;
  auditLogs: MemberAuditEntryDto[];
}

export interface AdminCreateMemberResult {
  member: AuthUserDto;
  temporaryPassword?: string;
  emailDelivery?: EmailDeliveryResult;
}

export async function listMembers(
  db: AppDbClient,
  query: AdminMemberListQuery,
): Promise<AdminMemberListResult> {
  const where: Prisma.UserWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.role ? { role: query.role } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [users, totalItems, pendingCount, activeCount, rejectedCount, suspendedCount] =
    await Promise.all([
      db.user.findMany({
        where,
        include: { profile: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.pageSize,
      }),
      db.user.count({ where }),
      db.user.count({ where: { status: 'PENDING_APPROVAL' } }),
      db.user.count({ where: { status: 'ACTIVE' } }),
      db.user.count({ where: { status: 'REJECTED' } }),
      db.user.count({ where: { status: 'SUSPENDED' } }),
    ]);

  return {
    items: users.map(toAuthUserDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
    counts: {
      total: pendingCount + activeCount + rejectedCount + suspendedCount,
      PENDING_APPROVAL: pendingCount,
      ACTIVE: activeCount,
      REJECTED: rejectedCount,
      SUSPENDED: suspendedCount,
    },
  };
}

export async function getMemberDetail(
  db: AppDbClient,
  memberId: string,
): Promise<AdminMemberDetailResult> {
  const user = await db.user.findUnique({
    where: { id: memberId },
    include: { profile: true },
  });

  if (!user) {
    throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
  }

  const logs = await db.auditLog.findMany({
    where: { targetUserId: memberId },
    include: {
      actor: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return {
    member: toAuthUserDto(user),
    auditLogs: logs.map((entry) => ({
      id: entry.id,
      action: entry.action,
      actorName: entry.actor?.name ?? null,
      actorEmail: entry.actor?.email ?? null,
      metadata: entry.metadata ?? null,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export async function createMemberByAdmin(
  db: AppDbClient,
  emailService: EmailService,
  actorId: string,
  input: AdminCreateMemberInput,
  meta: RequestMeta,
): Promise<AdminCreateMemberResult> {
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new HttpError(
      409,
      'EMAIL_ALREADY_EXISTS',
      'An account with this email address already exists.',
    );
  }

  const temporaryPassword =
    input.credentialMode === 'TEMPORARY_PASSWORD' ? generateTemporaryPassword() : undefined;
  const rawSetupToken =
    input.credentialMode === 'PASSWORD_SETUP_LINK' ? generateOpaqueToken(32) : undefined;

  const passwordToHash = temporaryPassword ?? generateOpaqueToken(32);
  const passwordHash = await hashPassword(passwordToHash);
  const now = new Date();
  const initialStatus: AccountStatus = input.activateImmediately ? 'ACTIVE' : 'PENDING_APPROVAL';

  const createdUser = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        status: initialStatus,
        createdVia: 'ADMIN_CREATED',
        mustChangePassword: true,
        approvedById: input.activateImmediately ? actorId : null,
        approvedAt: input.activateImmediately ? now : null,
        profile: {
          create: {
            department: input.department,
            yearOfStudy: input.yearOfStudy,
            bio: input.bio ? input.bio : null,
            skills: input.skills,
            interests: input.interests,
          },
        },
      },
      include: { profile: true },
    });

    if (rawSetupToken) {
      const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawSetupToken),
          expiresAt,
        },
      });
    }

    await recordAuditLog(tx, {
      actorId,
      targetUserId: user.id,
      action: 'ADMIN_CREATED_MEMBER',
      entityType: 'User',
      entityId: user.id,
      metadata: {
        role: input.role,
        initialStatus,
        credentialMode: input.credentialMode,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  let emailDelivery: EmailDeliveryResult | undefined;
  if (rawSetupToken) {
    const setupUrl = `${env.WEB_APP_URL.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(rawSetupToken)}`;
    emailDelivery = await emailService.sendAccountSetupEmail({
      to: createdUser.email,
      recipientName: createdUser.name,
      setupUrl,
      expiresInMinutes: env.PASSWORD_RESET_TTL_MINUTES,
    });
  }

  return {
    member: toAuthUserDto(createdUser),
    ...(temporaryPassword ? { temporaryPassword } : {}),
    ...(emailDelivery ? { emailDelivery } : {}),
  };
}

export async function updateMemberByAdmin(
  db: AppDbClient,
  actorId: string,
  memberId: string,
  input: AdminUpdateMemberInput,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  const updated = await db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: memberId } });
    if (!existing) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }

    await tx.user.update({
      where: { id: memberId },
      data: { name: input.name },
    });

    await tx.memberProfile.upsert({
      where: { userId: memberId },
      update: {
        department: input.department,
        yearOfStudy: input.yearOfStudy,
        bio: input.bio && input.bio.length > 0 ? input.bio : null,
        skills: input.skills,
        interests: input.interests,
      },
      create: {
        userId: memberId,
        department: input.department,
        yearOfStudy: input.yearOfStudy,
        bio: input.bio && input.bio.length > 0 ? input.bio : null,
        skills: input.skills,
        interests: input.interests,
      },
    });

    await recordAuditLog(tx, {
      actorId,
      targetUserId: memberId,
      action: 'MEMBER_UPDATED_BY_ADMIN',
      entityType: 'User',
      entityId: memberId,
      metadata: {
        department: input.department,
        yearOfStudy: input.yearOfStudy,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const refreshed = await tx.user.findUnique({
      where: { id: memberId },
      include: { profile: true },
    });
    if (!refreshed) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }
    return refreshed;
  });

  return toAuthUserDto(updated);
}

export async function approveMember(
  db: AppDbClient,
  actorId: string,
  memberId: string,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  const now = new Date();

  const updated = await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: memberId } });
    if (!target) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }

    if (target.status === 'ACTIVE') {
      throw new HttpError(409, 'ALREADY_ACTIVE', 'This member account is already active.');
    }

    if (target.status === 'SUSPENDED') {
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Suspended accounts must be reactivated rather than approved.',
      );
    }

    const user = await tx.user.update({
      where: { id: memberId },
      data: {
        status: 'ACTIVE',
        approvedById: actorId,
        approvedAt: now,
        rejectedReason: null,
      },
      include: { profile: true },
    });

    await recordAuditLog(tx, {
      actorId,
      targetUserId: memberId,
      action: 'MEMBER_APPROVED',
      entityType: 'User',
      entityId: memberId,
      metadata: { previousStatus: target.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  return toAuthUserDto(updated);
}

export async function rejectMember(
  db: AppDbClient,
  actorId: string,
  memberId: string,
  reason: string | undefined,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  const now = new Date();

  const updated = await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: memberId } });
    if (!target) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }

    if (target.status !== 'PENDING_APPROVAL') {
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Only pending registration requests can be rejected.',
      );
    }

    const user = await tx.user.update({
      where: { id: memberId },
      data: {
        status: 'REJECTED',
        rejectedById: actorId,
        rejectedAt: now,
        rejectedReason: reason ?? null,
      },
      include: { profile: true },
    });

    await tx.authSession.updateMany({
      where: { userId: memberId, revokedAt: null },
      data: { revokedAt: now },
    });

    await recordAuditLog(tx, {
      actorId,
      targetUserId: memberId,
      action: 'MEMBER_REJECTED',
      entityType: 'User',
      entityId: memberId,
      metadata: { reason: reason ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  return toAuthUserDto(updated);
}

export async function suspendMember(
  db: AppDbClient,
  actorId: string,
  memberId: string,
  reason: string | undefined,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  if (actorId === memberId) {
    throw new HttpError(400, 'CANNOT_SUSPEND_SELF', 'You cannot suspend your own account.');
  }

  const now = new Date();

  const updated = await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: memberId } });
    if (!target) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }

    if (target.status !== 'ACTIVE') {
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Only active accounts can be suspended.',
      );
    }

    if (target.role === 'ADMIN') {
      const activeAdmins = await tx.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdmins <= 1) {
        throw new HttpError(
          409,
          'LAST_ADMIN_PROTECTED',
          'Cannot suspend the last active administrator.',
        );
      }
    }

    const user = await tx.user.update({
      where: { id: memberId },
      data: {
        status: 'SUSPENDED',
        suspendedById: actorId,
        suspendedAt: now,
        suspendedReason: reason ?? null,
      },
      include: { profile: true },
    });

    await tx.authSession.updateMany({
      where: { userId: memberId, revokedAt: null },
      data: { revokedAt: now },
    });

    await recordAuditLog(tx, {
      actorId,
      targetUserId: memberId,
      action: 'MEMBER_SUSPENDED',
      entityType: 'User',
      entityId: memberId,
      metadata: { reason: reason ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  return toAuthUserDto(updated);
}

export async function reactivateMember(
  db: AppDbClient,
  actorId: string,
  memberId: string,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  const updated = await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: memberId } });
    if (!target) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }

    if (target.status !== 'SUSPENDED') {
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Only suspended accounts can be reactivated.',
      );
    }

    const user = await tx.user.update({
      where: { id: memberId },
      data: {
        status: 'ACTIVE',
        suspendedReason: null,
      },
      include: { profile: true },
    });

    await recordAuditLog(tx, {
      actorId,
      targetUserId: memberId,
      action: 'MEMBER_REACTIVATED',
      entityType: 'User',
      entityId: memberId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  return toAuthUserDto(updated);
}

export async function updateMemberRole(
  db: AppDbClient,
  actorId: string,
  memberId: string,
  newRole: AuthRole,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  if (actorId === memberId) {
    throw new HttpError(
      400,
      'CANNOT_CHANGE_OWN_ROLE',
      'Administrators cannot modify their own role.',
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: memberId } });
    if (!target) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
    }

    if (target.status !== 'ACTIVE') {
      throw new HttpError(
        409,
        'MEMBER_MUST_BE_ACTIVE',
        'Only active accounts can have their role modified.',
      );
    }

    if (target.role === newRole) {
      const unchanged = await tx.user.findUnique({
        where: { id: memberId },
        include: { profile: true },
      });
      return unchanged!;
    }

    if (target.role === 'ADMIN' && newRole === 'MEMBER') {
      const activeAdmins = await tx.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdmins <= 1) {
        throw new HttpError(
          409,
          'LAST_ADMIN_PROTECTED',
          'Cannot revoke ADMIN role from the last active administrator.',
        );
      }
    }

    const user = await tx.user.update({
      where: { id: memberId },
      data: { role: newRole },
      include: { profile: true },
    });

    await recordAuditLog(tx, {
      actorId,
      targetUserId: memberId,
      action: 'MEMBER_ROLE_CHANGED',
      entityType: 'User',
      entityId: memberId,
      metadata: {
        previousRole: target.role,
        newRole,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  return toAuthUserDto(updated);
}
