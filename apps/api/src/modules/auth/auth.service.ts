import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { EmailDeliveryResult, EmailService } from '../../services/email.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../utils/crypto.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { toAuthUserDto } from '../../utils/userMapper.js';
import type {
  AuthUserDto,
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@bit-event-hub/shared';

// Precomputed valid scrypt hash used for constant-time rejection when email does not exist.
const DUMMY_PASSWORD_HASH =
  'scrypt$16384$8$1$00112233445566778899aabbccddeeff$00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

export async function registerMember(
  db: AppDbClient,
  input: RegisterInput,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new HttpError(
      409,
      'EMAIL_ALREADY_EXISTS',
      'An account with this email address already exists.',
    );
  }

  const passwordHash = await hashPassword(input.password);

  const createdUser = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'MEMBER',
        status: 'PENDING_APPROVAL',
        createdVia: 'SELF_REGISTERED',
        mustChangePassword: false,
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
      include: {
        profile: true,
      },
    });

    await recordAuditLog(tx, {
      actorId: user.id,
      targetUserId: user.id,
      action: 'MEMBER_SELF_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      metadata: {
        department: input.department,
        yearOfStudy: input.yearOfStudy,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return user;
  });

  return toAuthUserDto(createdUser);
}

export interface LoginResult {
  user: AuthUserDto;
  rawSessionToken: string;
  expiresAt: Date;
}

export async function loginMember(
  db: AppDbClient,
  input: LoginInput,
  meta: RequestMeta,
): Promise<LoginResult> {
  const user = await db.user.findUnique({
    where: { email: input.email },
    include: { profile: true },
  });

  if (!user) {
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const isPasswordValid = await verifyPassword(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (user.status === 'PENDING_APPROVAL') {
    throw new HttpError(
      403,
      'ACCOUNT_PENDING_APPROVAL',
      'Your account is pending administrator approval.',
    );
  }

  if (user.status === 'REJECTED' || user.status === 'SUSPENDED') {
    throw new HttpError(
      403,
      'ACCOUNT_INACTIVE',
      'Your account is not active. Please contact an administrator.',
    );
  }

  const rawSessionToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawSessionToken);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  await db.authSession.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
  });

  return {
    user: toAuthUserDto(user),
    rawSessionToken,
    expiresAt,
  };
}

export async function logoutSession(db: AppDbClient, sessionId: string | undefined): Promise<void> {
  if (!sessionId) {
    return;
  }

  await db.authSession.updateMany({
    where: {
      id: sessionId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export interface ForgotPasswordResult {
  message: string;
  emailDelivery: EmailDeliveryResult;
}

export async function requestPasswordReset(
  db: AppDbClient,
  emailService: EmailService,
  input: ForgotPasswordInput,
): Promise<ForgotPasswordResult> {
  const genericMessage =
    'If an active account exists for that email address, password reset instructions have been prepared.';

  const user = await db.user.findUnique({ where: { email: input.email } });
  const smtpConfigured = Boolean(env.SMTP_HOST && env.SMTP_FROM);

  if (!user || user.status !== 'ACTIVE') {
    return {
      message: genericMessage,
      emailDelivery: smtpConfigured
        ? { delivered: false, mode: 'smtp' }
        : {
            delivered: false,
            mode: 'unconfigured',
            reason: 'SMTP_HOST / SMTP_FROM are not configured in this environment.',
          },
    };
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

  await db.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });
  });

  const resetUrl = `${env.WEB_APP_URL.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const emailDelivery = await emailService.sendPasswordResetEmail({
    to: user.email,
    recipientName: user.name,
    resetUrl,
    expiresInMinutes: env.PASSWORD_RESET_TTL_MINUTES,
  });

  return {
    message: genericMessage,
    emailDelivery,
  };
}

export async function resetPasswordWithToken(
  db: AppDbClient,
  input: ResetPasswordInput,
  meta: RequestMeta,
): Promise<void> {
  const tokenHash = hashToken(input.token);
  const now = new Date();

  const tokenRecord = await db.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !tokenRecord ||
    tokenRecord.usedAt !== null ||
    tokenRecord.expiresAt <= now ||
    tokenRecord.user.status !== 'ACTIVE'
  ) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_RESET_TOKEN',
      'This password reset token is invalid or has expired.',
    );
  }

  const newPasswordHash = await hashPassword(input.password);

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: tokenRecord.userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    });

    await tx.passwordResetToken.update({
      where: { id: tokenRecord.id },
      data: { usedAt: now },
    });

    await tx.authSession.updateMany({
      where: {
        userId: tokenRecord.userId,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });

    await recordAuditLog(tx, {
      actorId: tokenRecord.userId,
      targetUserId: tokenRecord.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: tokenRecord.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

export async function changeAuthenticatedPassword(
  db: AppDbClient,
  userId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
  meta: RequestMeta,
): Promise<AuthUserDto> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required.');
  }

  const isCurrentValid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new HttpError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
  }

  const newPasswordHash = await hashPassword(input.newPassword);
  const now = new Date();

  const updated = await db.$transaction(async (tx) => {
    const nextUser = await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
      include: { profile: true },
    });

    await tx.authSession.updateMany({
      where: {
        userId: user.id,
        id: { not: currentSessionId },
        revokedAt: null,
      },
      data: { revokedAt: now },
    });

    await recordAuditLog(tx, {
      actorId: user.id,
      targetUserId: user.id,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return nextUser;
  });

  return toAuthUserDto(updated);
}
