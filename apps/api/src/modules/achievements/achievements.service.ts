import type {
  AchievementDto,
  ContentVisibility,
  CreateAchievementInput,
  MemberAchievementListQuery,
  PaginationMeta,
  PublicMemberProfileDto,
  UpdateAchievementInput,
} from '@bit-event-hub/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthenticatedContext } from '../../middleware/auth.middleware.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toAchievementDto, toExperienceDto } from '../../utils/phase6Mapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { EXPERIENCE_INCLUDE } from '../experiences/experiences.service.js';

export const ACHIEVEMENT_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      profile: {
        select: {
          department: true,
          yearOfStudy: true,
        },
      },
    },
  },
  event: {
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
    },
  },
  proofFile: {
    select: {
      id: true,
      purpose: true,
      originalFilename: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  },
} as const;

export interface AchievementListResult {
  items: AchievementDto[];
  pagination: PaginationMeta;
}

async function validateLinkedEvent(
  db: AppDbClient,
  eventId: string | null | undefined,
): Promise<string | null> {
  if (!eventId) return null;
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { id: true },
  });
  if (!event) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Linked BIT Event Hub event was not found.');
  }
  return event.id;
}

async function validateProofAsset(
  db: AppDbClient,
  userId: string,
  proofFileId: string | null | undefined,
  currentAchievementId?: string,
): Promise<string | null> {
  if (!proofFileId) return null;

  const asset = await db.uploadedAsset.findUnique({
    where: { id: proofFileId },
    include: {
      achievementProof: {
        select: { id: true },
      },
    },
  });

  if (!asset) {
    throw new HttpError(404, 'ASSET_NOT_FOUND', 'Uploaded certificate/proof file was not found.');
  }
  if (asset.ownerId !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'You cannot attach another member’s uploaded file.');
  }
  if (asset.purpose !== 'ACHIEVEMENT_PROOF') {
    throw new HttpError(
      400,
      'INVALID_ASSET_PURPOSE',
      'Uploaded file was not uploaded as an achievement proof.',
    );
  }
  if (asset.achievementProof && asset.achievementProof.id !== currentAchievementId) {
    throw new HttpError(
      409,
      'ASSET_ALREADY_ATTACHED',
      'This file is already attached to another achievement.',
    );
  }

  return asset.id;
}

export async function listMemberAchievements(
  db: AppDbClient,
  userId: string,
  query: MemberAchievementListQuery,
): Promise<AchievementListResult> {
  const search = query.search?.trim();
  const where: Prisma.AchievementWhereInput = {
    userId,
    ...(query.category ? { category: query.category } : {}),
    ...(query.level ? { level: query.level } : {}),
    ...(query.visibility ? { visibility: query.visibility } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { eventName: { contains: search, mode: 'insensitive' } },
            { organizer: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, items] = await Promise.all([
    db.achievement.count({ where }),
    db.achievement.findMany({
      where,
      include: ACHIEVEMENT_INCLUDE,
      orderBy: [{ achievementDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    items: items.map((item) => toAchievementDto(item)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getMemberAchievementById(
  db: AppDbClient,
  userId: string,
  achievementId: string,
): Promise<AchievementDto> {
  const record = await db.achievement.findUnique({
    where: { id: achievementId },
    include: ACHIEVEMENT_INCLUDE,
  });

  if (!record) {
    throw new HttpError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement record was not found.');
  }
  if (record.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to access another member’s achievement.',
    );
  }

  return toAchievementDto(record);
}

export async function createAchievement(
  db: AppDbClient,
  userId: string,
  input: CreateAchievementInput,
  meta: RequestMeta,
): Promise<AchievementDto> {
  const eventId = await validateLinkedEvent(db, input.eventId);
  const proofFileId = await validateProofAsset(db, userId, input.proofFileId);

  const created = await db.$transaction(async (tx) => {
    const record = await tx.achievement.create({
      data: {
        userId,
        eventId,
        title: input.title,
        description: input.description ?? null,
        category: input.category,
        eventName: input.eventName,
        organizer: input.organizer ?? null,
        achievementDate: new Date(input.achievementDate),
        level: input.level,
        visibility: input.visibility ?? 'MEMBER',
        proofFileId,
        proofReference: input.proofReference ?? null,
      },
      include: ACHIEVEMENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'ACHIEVEMENT_CREATED',
      entityType: 'Achievement',
      entityId: record.id,
      metadata: { category: record.category, level: record.level, visibility: record.visibility },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toAchievementDto(created);
}

export async function updateAchievement(
  db: AppDbClient,
  userId: string,
  achievementId: string,
  input: UpdateAchievementInput,
  meta: RequestMeta,
): Promise<AchievementDto> {
  const existing = await db.achievement.findUnique({
    where: { id: achievementId },
  });

  if (!existing) {
    throw new HttpError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement record was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to modify another member’s achievement.',
    );
  }

  const nextEventId =
    input.eventId !== undefined ? await validateLinkedEvent(db, input.eventId) : existing.eventId;
  const nextProofFileId =
    input.proofFileId !== undefined
      ? await validateProofAsset(db, userId, input.proofFileId, existing.id)
      : existing.proofFileId;

  const updated = await db.$transaction(async (tx) => {
    const record = await tx.achievement.update({
      where: { id: achievementId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.eventName !== undefined ? { eventName: input.eventName } : {}),
        ...(input.organizer !== undefined ? { organizer: input.organizer } : {}),
        ...(input.achievementDate !== undefined
          ? { achievementDate: new Date(input.achievementDate) }
          : {}),
        ...(input.level !== undefined ? { level: input.level } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        eventId: nextEventId,
        proofFileId: nextProofFileId,
        ...(input.proofReference !== undefined ? { proofReference: input.proofReference } : {}),
      },
      include: ACHIEVEMENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'ACHIEVEMENT_UPDATED',
      entityType: 'Achievement',
      entityId: record.id,
      metadata: { category: record.category, level: record.level, visibility: record.visibility },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toAchievementDto(updated);
}

export async function deleteAchievement(
  db: AppDbClient,
  userId: string,
  achievementId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.achievement.findUnique({
    where: { id: achievementId },
  });

  if (!existing) {
    throw new HttpError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement record was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to delete another member’s achievement.',
    );
  }

  await db.$transaction(async (tx) => {
    await tx.achievement.delete({ where: { id: achievementId } });
    if (existing.proofFileId) {
      await tx.uploadedAsset.delete({ where: { id: existing.proofFileId } }).catch(() => {});
    }

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'ACHIEVEMENT_DELETED',
      entityType: 'Achievement',
      entityId: achievementId,
      metadata: { title: existing.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

export async function getMemberPublicShowcase(
  db: AppDbClient,
  targetUserId: string,
  viewer: AuthenticatedContext | undefined,
): Promise<PublicMemberProfileDto> {
  const user = await db.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      name: true,
      status: true,
      profile: {
        select: {
          department: true,
          yearOfStudy: true,
          bio: true,
          skills: true,
          interests: true,
        },
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member profile was not found.');
  }

  const isOwner = viewer?.user.id === targetUserId;
  const isAuthenticatedViewer = Boolean(viewer);

  const allowedVisibilities: ContentVisibility[] = isOwner
    ? ['PUBLIC', 'MEMBER', 'PRIVATE']
    : isAuthenticatedViewer
      ? ['PUBLIC', 'MEMBER']
      : ['PUBLIC'];

  const [achievements, experiences] = await Promise.all([
    db.achievement.findMany({
      where: {
        userId: targetUserId,
        visibility: { in: allowedVisibilities },
      },
      include: ACHIEVEMENT_INCLUDE,
      orderBy: [{ achievementDate: 'desc' }, { createdAt: 'desc' }],
    }),
    db.experience.findMany({
      where: {
        userId: targetUserId,
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
      include: EXPERIENCE_INCLUDE,
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    }),
  ]);

  return {
    id: user.id,
    name: user.name,
    department: user.profile?.department ?? null,
    yearOfStudy: user.profile?.yearOfStudy ?? null,
    bio: user.profile?.bio ?? null,
    skills: user.profile?.skills ?? [],
    interests: user.profile?.interests ?? [],
    achievements: achievements.map((a) => toAchievementDto(a)),
    experiences: experiences.map((e) => toExperienceDto(e)),
    stats: {
      visibleAchievementsCount: achievements.length,
      publishedExperiencesCount: experiences.length,
    },
  };
}
