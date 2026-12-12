import type {
  AdminApproveOrRejectExperienceInput,
  AdminExperienceListQuery,
  AdminRemoveExperienceInput,
  CreateExperienceInput,
  ExperienceDto,
  MemberExperienceListQuery,
  PaginationMeta,
  PublicExperienceListQuery,
  UpdateExperienceInput,
} from '@bit-event-hub/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthenticatedContext } from '../../middleware/auth.middleware.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toExperienceDto } from '../../utils/phase6Mapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { createNotificationSafe } from '../notifications/notifications.service.js';

export const EXPERIENCE_INCLUDE = {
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
  participation: {
    select: {
      id: true,
      status: true,
      participationType: true,
    },
  },
  images: {
    include: {
      file: {
        select: {
          id: true,
          purpose: true,
          originalFilename: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
        },
      },
    },
    orderBy: { sortOrder: 'asc' as const },
  },
};

export interface ExperienceListResult {
  items: ExperienceDto[];
  pagination: PaginationMeta;
}

async function resolveEventAndSnapshot(
  db: AppDbClient,
  eventId: string | null | undefined,
  eventTitle: string | null | undefined,
): Promise<{ eventId: string | null; eventTitleSnapshot: string }> {
  if (eventId) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true },
    });
    if (!event) {
      throw new HttpError(404, 'EVENT_NOT_FOUND', 'Linked BIT Event Hub event was not found.');
    }
    return { eventId: event.id, eventTitleSnapshot: event.title };
  }

  const trimmed = eventTitle?.trim();
  if (!trimmed) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Select a BIT Event Hub event or enter an event title.',
    );
  }
  return { eventId: null, eventTitleSnapshot: trimmed };
}

async function validateParticipationLink(
  db: AppDbClient,
  userId: string,
  participationId: string | null | undefined,
  eventId: string | null,
): Promise<string | null> {
  if (!participationId) return null;

  const participation = await db.participation.findUnique({
    where: { id: participationId },
    select: { id: true, userId: true, eventId: true },
  });

  if (!participation) {
    throw new HttpError(404, 'PARTICIPATION_NOT_FOUND', 'Linked participation record not found.');
  }
  if (participation.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You can only link your own participation record to an experience.',
    );
  }
  if (eventId && participation.eventId && participation.eventId !== eventId) {
    throw new HttpError(
      400,
      'PARTICIPATION_EVENT_MISMATCH',
      'Selected participation record belongs to a different event.',
    );
  }

  return participation.id;
}

async function validateExperienceImages(
  db: AppDbClient,
  userId: string,
  imageFileIds: string[],
  currentExperienceId?: string,
): Promise<string[]> {
  const uniqueIds = [...new Set(imageFileIds)];
  for (const fileId of uniqueIds) {
    const asset = await db.uploadedAsset.findUnique({
      where: { id: fileId },
      include: {
        experienceImage: {
          select: { id: true, experienceId: true },
        },
      },
    });
    if (!asset) {
      throw new HttpError(404, 'ASSET_NOT_FOUND', 'Uploaded image was not found.');
    }
    if (asset.ownerId !== userId) {
      throw new HttpError(403, 'FORBIDDEN', 'You cannot attach another member’s uploaded image.');
    }
    if (asset.purpose !== 'EXPERIENCE_IMAGE') {
      throw new HttpError(
        400,
        'INVALID_ASSET_PURPOSE',
        'Uploaded file was not uploaded as an experience image.',
      );
    }
    if (asset.experienceImage && asset.experienceImage.experienceId !== currentExperienceId) {
      throw new HttpError(
        409,
        'ASSET_ALREADY_ATTACHED',
        'An uploaded image is already attached to another experience post.',
      );
    }
  }
  return uniqueIds;
}

export async function listPublicExperiences(
  db: AppDbClient,
  query: PublicExperienceListQuery,
): Promise<ExperienceListResult> {
  const search = query.search?.trim();
  const where: Prisma.ExperienceWhereInput = {
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    ...(query.eventId ? { eventId: query.eventId } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { eventTitleSnapshot: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { whatLearned: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, items] = await Promise.all([
    db.experience.count({ where }),
    db.experience.findMany({
      where,
      include: EXPERIENCE_INCLUDE,
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    items: items.map((item) => toExperienceDto(item)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getPublicExperienceById(
  db: AppDbClient,
  experienceId: string,
  viewer: AuthenticatedContext | undefined,
): Promise<ExperienceDto> {
  const item = await db.experience.findUnique({
    where: { id: experienceId },
    include: EXPERIENCE_INCLUDE,
  });

  if (!item) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }

  const isPubliclyVisible = item.status === 'PUBLISHED' && item.moderationStatus === 'APPROVED';
  const isOwner = viewer?.user.id === item.userId;
  const isAdmin = viewer?.user.role === 'ADMIN';

  if (!isPubliclyVisible && !isOwner && !isAdmin) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }

  return toExperienceDto(item, { includeModerationNote: isOwner || isAdmin });
}

export async function listMemberExperiences(
  db: AppDbClient,
  userId: string,
  query: MemberExperienceListQuery,
): Promise<ExperienceListResult> {
  const search = query.search?.trim();
  const where: Prisma.ExperienceWhereInput = {
    userId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.moderationStatus ? { moderationStatus: query.moderationStatus } : {}),
    ...(query.eventId ? { eventId: query.eventId } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { eventTitleSnapshot: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, items] = await Promise.all([
    db.experience.count({ where }),
    db.experience.findMany({
      where,
      include: EXPERIENCE_INCLUDE,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    items: items.map((item) => toExperienceDto(item, { includeModerationNote: true })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getMemberExperienceById(
  db: AppDbClient,
  userId: string,
  experienceId: string,
): Promise<ExperienceDto> {
  const item = await db.experience.findUnique({
    where: { id: experienceId },
    include: EXPERIENCE_INCLUDE,
  });

  if (!item) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }
  if (item.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to access another member’s experience post.',
    );
  }

  return toExperienceDto(item, { includeModerationNote: true });
}

export async function createExperience(
  db: AppDbClient,
  userId: string,
  input: CreateExperienceInput,
  meta: RequestMeta,
): Promise<ExperienceDto> {
  const { eventId, eventTitleSnapshot } = await resolveEventAndSnapshot(
    db,
    input.eventId,
    input.eventTitle,
  );
  const participationId = await validateParticipationLink(
    db,
    userId,
    input.participationId,
    eventId,
  );
  const imageFileIds = await validateExperienceImages(db, userId, input.imageFileIds ?? []);

  const isPublished = input.status === 'PUBLISHED';

  const created = await db.$transaction(async (tx) => {
    const record = await tx.experience.create({
      data: {
        userId,
        eventId,
        participationId,
        eventTitleSnapshot,
        title: input.title,
        description: input.description,
        whatLearned: input.whatLearned ?? null,
        challengesFaced: input.challengesFaced ?? null,
        tipsForParticipants: input.tipsForParticipants ?? null,
        status: input.status,
        moderationStatus: 'PENDING',
        publishedAt: isPublished ? new Date() : null,
        images: {
          create: imageFileIds.map((fileId, idx) => ({
            fileId,
            sortOrder: idx,
          })),
        },
      },
      include: EXPERIENCE_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'EXPERIENCE_CREATED',
      entityType: 'Experience',
      entityId: record.id,
      metadata: { status: record.status, moderationStatus: record.moderationStatus },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toExperienceDto(created, { includeModerationNote: true });
}

export async function updateExperience(
  db: AppDbClient,
  userId: string,
  experienceId: string,
  input: UpdateExperienceInput,
  meta: RequestMeta,
): Promise<ExperienceDto> {
  const existing = await db.experience.findUnique({
    where: { id: experienceId },
    include: { images: true },
  });

  if (!existing) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to modify another member’s experience post.',
    );
  }

  let nextEventId = existing.eventId;
  let nextSnapshot = existing.eventTitleSnapshot;
  if (input.eventId !== undefined || input.eventTitle !== undefined) {
    const resolved = await resolveEventAndSnapshot(
      db,
      input.eventId !== undefined ? input.eventId : existing.eventId,
      input.eventTitle !== undefined ? input.eventTitle : existing.eventTitleSnapshot,
    );
    nextEventId = resolved.eventId;
    nextSnapshot = resolved.eventTitleSnapshot;
  }

  const nextParticipationId =
    input.participationId !== undefined
      ? await validateParticipationLink(db, userId, input.participationId, nextEventId)
      : existing.participationId;

  const nextImageFileIds =
    input.imageFileIds !== undefined
      ? await validateExperienceImages(db, userId, input.imageFileIds, existing.id)
      : null;

  const nextStatus = input.status ?? existing.status;

  // Resubmitting or editing a published experience sends it back to moderation queue cleanly
  const shouldResetModeration =
    nextStatus === 'PUBLISHED' &&
    (input.title !== undefined ||
      input.description !== undefined ||
      input.whatLearned !== undefined ||
      input.challengesFaced !== undefined ||
      input.tipsForParticipants !== undefined ||
      input.imageFileIds !== undefined ||
      existing.status === 'DRAFT' ||
      existing.moderationStatus === 'REJECTED' ||
      existing.moderationStatus === 'REMOVED');

  const updated = await db.$transaction(async (tx) => {
    if (nextImageFileIds !== null) {
      const removedFileIds = existing.images
        .map((img) => img.fileId)
        .filter((fid) => !nextImageFileIds.includes(fid));

      await tx.experienceImage.deleteMany({ where: { experienceId } });
      if (nextImageFileIds.length > 0) {
        await tx.experienceImage.createMany({
          data: nextImageFileIds.map((fileId, idx) => ({
            experienceId,
            fileId,
            sortOrder: idx,
          })),
        });
      }
      for (const fid of removedFileIds) {
        await tx.uploadedAsset.delete({ where: { id: fid } }).catch(() => {});
      }
    }

    const record = await tx.experience.update({
      where: { id: experienceId },
      data: {
        eventId: nextEventId,
        eventTitleSnapshot: nextSnapshot,
        participationId: nextParticipationId,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.whatLearned !== undefined ? { whatLearned: input.whatLearned } : {}),
        ...(input.challengesFaced !== undefined ? { challengesFaced: input.challengesFaced } : {}),
        ...(input.tipsForParticipants !== undefined
          ? { tipsForParticipants: input.tipsForParticipants }
          : {}),
        status: nextStatus,
        ...(nextStatus === 'PUBLISHED'
          ? { publishedAt: existing.publishedAt ?? new Date() }
          : { publishedAt: null }),
        ...(shouldResetModeration
          ? {
              moderationStatus: 'PENDING',
              moderationNote: null,
              reviewedById: null,
              reviewedAt: null,
            }
          : {}),
      },
      include: EXPERIENCE_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'EXPERIENCE_UPDATED',
      entityType: 'Experience',
      entityId: record.id,
      metadata: { status: record.status, moderationStatus: record.moderationStatus },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toExperienceDto(updated, { includeModerationNote: true });
}

export async function deleteExperience(
  db: AppDbClient,
  userId: string,
  experienceId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.experience.findUnique({
    where: { id: experienceId },
    include: { images: true },
  });

  if (!existing) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to delete another member’s experience post.',
    );
  }

  await db.$transaction(async (tx) => {
    const fileIds = existing.images.map((img) => img.fileId);
    await tx.experience.delete({ where: { id: experienceId } });
    for (const fid of fileIds) {
      await tx.uploadedAsset.delete({ where: { id: fid } }).catch(() => {});
    }

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'EXPERIENCE_DELETED',
      entityType: 'Experience',
      entityId: experienceId,
      metadata: { title: existing.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

// Admin moderation
export async function listAdminExperiences(
  db: AppDbClient,
  query: AdminExperienceListQuery,
): Promise<ExperienceListResult> {
  const search = query.search?.trim();
  const where: Prisma.ExperienceWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.moderationStatus ? { moderationStatus: query.moderationStatus } : {}),
    ...(query.eventId ? { eventId: query.eventId } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { eventTitleSnapshot: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, items] = await Promise.all([
    db.experience.count({ where }),
    db.experience.findMany({
      where,
      include: EXPERIENCE_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    items: items.map((item) => toExperienceDto(item, { includeModerationNote: true })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getAdminExperienceById(
  db: AppDbClient,
  experienceId: string,
): Promise<ExperienceDto> {
  const item = await db.experience.findUnique({
    where: { id: experienceId },
    include: EXPERIENCE_INCLUDE,
  });

  if (!item) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }

  return toExperienceDto(item, { includeModerationNote: true });
}

export async function approveExperience(
  db: AppDbClient,
  adminUserId: string,
  experienceId: string,
  input: AdminApproveOrRejectExperienceInput,
  meta: RequestMeta,
): Promise<ExperienceDto> {
  const existing = await db.experience.findUnique({
    where: { id: experienceId },
  });

  if (!existing) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }
  if (existing.status !== 'PUBLISHED') {
    throw new HttpError(
      409,
      'EXPERIENCE_IS_DRAFT',
      'Only submitted published experiences can be approved.',
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const record = await tx.experience.update({
      where: { id: experienceId },
      data: {
        moderationStatus: 'APPROVED',
        moderationNote: input.note ?? null,
        reviewedById: adminUserId,
        reviewedAt: new Date(),
        publishedAt: existing.publishedAt ?? new Date(),
      },
      include: EXPERIENCE_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.userId,
      action: 'EXPERIENCE_APPROVED',
      entityType: 'Experience',
      entityId: experienceId,
      metadata: { note: input.note ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotificationSafe(tx, {
      userId: existing.userId,
      type: 'EXPERIENCE_APPROVED',
      title: 'Experience Post Approved',
      message: `Your experience "${existing.title}" has been approved and is now visible to members and visitors.`,
      entityType: 'Experience',
      entityId: experienceId,
      actionUrl: `/experiences/${experienceId}`,
      dedupeKey: `exp-approved:${experienceId}:${record.reviewedAt?.toISOString() ?? ''}`,
    });

    return record;
  });

  return toExperienceDto(updated, { includeModerationNote: true });
}

export async function rejectExperience(
  db: AppDbClient,
  adminUserId: string,
  experienceId: string,
  input: AdminApproveOrRejectExperienceInput,
  meta: RequestMeta,
): Promise<ExperienceDto> {
  const existing = await db.experience.findUnique({
    where: { id: experienceId },
  });

  if (!existing) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }

  const updated = await db.$transaction(async (tx) => {
    const record = await tx.experience.update({
      where: { id: experienceId },
      data: {
        moderationStatus: 'REJECTED',
        moderationNote: input.note ?? null,
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
      include: EXPERIENCE_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.userId,
      action: 'EXPERIENCE_REJECTED',
      entityType: 'Experience',
      entityId: experienceId,
      metadata: { reason: input.note ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotificationSafe(tx, {
      userId: existing.userId,
      type: 'EXPERIENCE_REJECTED',
      title: 'Experience Post Needs Revision',
      message: input.note
        ? `Your experience "${existing.title}" was not approved: ${input.note}`
        : `Your experience "${existing.title}" was not approved by moderators.`,
      entityType: 'Experience',
      entityId: experienceId,
      actionUrl: `/experiences/mine`,
      dedupeKey: `exp-rejected:${experienceId}:${record.reviewedAt?.toISOString() ?? ''}`,
    });

    return record;
  });

  return toExperienceDto(updated, { includeModerationNote: true });
}

export async function removeExperienceByModerator(
  db: AppDbClient,
  adminUserId: string,
  experienceId: string,
  input: AdminRemoveExperienceInput,
  meta: RequestMeta,
): Promise<ExperienceDto> {
  const existing = await db.experience.findUnique({
    where: { id: experienceId },
  });

  if (!existing) {
    throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Experience post was not found.');
  }

  const updated = await db.$transaction(async (tx) => {
    const record = await tx.experience.update({
      where: { id: experienceId },
      data: {
        moderationStatus: 'REMOVED',
        moderationNote: input.reason,
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
      include: EXPERIENCE_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.userId,
      action: 'EXPERIENCE_REMOVED',
      entityType: 'Experience',
      entityId: experienceId,
      metadata: { reason: input.reason },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotificationSafe(tx, {
      userId: existing.userId,
      type: 'EXPERIENCE_REMOVED',
      title: 'Experience Post Removed',
      message: `Your experience "${existing.title}" was removed by an administrator: ${input.reason}`,
      entityType: 'Experience',
      entityId: experienceId,
      actionUrl: `/experiences/mine`,
      dedupeKey: `exp-removed:${experienceId}:${record.reviewedAt?.toISOString() ?? ''}`,
    });

    return record;
  });

  return toExperienceDto(updated, { includeModerationNote: true });
}
