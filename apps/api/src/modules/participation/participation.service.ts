import type {
  AdminCorrectParticipationInput,
  AdminParticipationListQuery,
  AdminParticipationSummaryDto,
  CreateParticipationInput,
  MemberParticipationListQuery,
  PaginationMeta,
  ParticipationDto,
  UpdateParticipationInput,
} from '@bit-event-hub/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toParticipationDto } from '../../utils/phase5Mapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { createNotificationSafe } from '../notifications/notifications.service.js';

export const PARTICIPATION_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      profile: {
        select: {
          department: true,
          yearOfStudy: true,
          skills: true,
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
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  },
  team: {
    select: {
      id: true,
      name: true,
      status: true,
    },
  },
} as const;

export interface ParticipationListResult {
  items: ParticipationDto[];
  pagination: PaginationMeta;
}

function toNullableDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  return new Date(iso);
}

async function validateTeamAssociation(
  db: AppDbClient,
  userId: string,
  eventId: string | null,
  participationType: 'INDIVIDUAL' | 'TEAM' | 'BOTH',
  teamId: string | null | undefined,
): Promise<string | null> {
  if (participationType === 'INDIVIDUAL') {
    if (teamId) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Individual participation records cannot be linked to a team.',
      );
    }
    return null;
  }

  if (!teamId) {
    return null;
  }

  const team = await db.team.findUnique({
    where: { id: teamId },
    include: { members: true },
  });

  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Associated team was not found.');
  }

  if (eventId && team.eventId !== eventId) {
    throw new HttpError(400, 'TEAM_EVENT_MISMATCH', 'Selected team does not belong to this event.');
  }

  if (!team.members.some((m) => m.userId === userId)) {
    throw new HttpError(
      403,
      'NOT_A_TEAM_MEMBER',
      'You can only associate participation with a team you belong to.',
    );
  }

  return team.id;
}

export async function createParticipation(
  db: AppDbClient,
  userId: string,
  input: CreateParticipationInput,
  meta: RequestMeta,
): Promise<ParticipationDto> {
  const event = await db.event.findUnique({
    where: { id: input.eventId },
    include: { category: true },
  });

  if (!event) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (event.status !== 'PUBLISHED') {
    throw new HttpError(
      409,
      'EVENT_NOT_PUBLISHED',
      'Participation records can only be started for published events.',
    );
  }

  const participationType = input.participationType ?? 'INDIVIDUAL';
  if (participationType === 'TEAM' && event.participationType === 'INDIVIDUAL') {
    throw new HttpError(
      409,
      'INDIVIDUAL_ONLY_EVENT',
      'This event only supports individual participation.',
    );
  }

  const resolvedTeamId = await validateTeamAssociation(
    db,
    userId,
    event.id,
    participationType,
    input.teamId,
  );

  const existing = await db.participation.findUnique({
    where: {
      userId_eventId: {
        userId,
        eventId: event.id,
      },
    },
  });

  if (existing) {
    throw new HttpError(
      409,
      'PARTICIPATION_ALREADY_EXISTS',
      'You already have a participation record for this event.',
    );
  }

  const created = await db.$transaction(async (tx) => {
    const record = await tx.participation.create({
      data: {
        userId,
        eventId: event.id,
        teamId: resolvedTeamId,
        participationType,
        status: input.status ?? 'INTERESTED',
        registeredAt: toNullableDate(input.registeredAt),
        participatedAt: toNullableDate(input.participatedAt),
        outcome: input.outcome ?? null,
        notes: input.notes ?? null,
        proofReference: input.proofReference ?? null,
        eventTitleSnapshot: event.title,
        categoryNameSnapshot: event.category.name,
      },
      include: PARTICIPATION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'PARTICIPATION_CREATED',
      entityType: 'Participation',
      entityId: record.id,
      metadata: { eventId: event.id, status: record.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toParticipationDto(created, { includeNotes: true });
}

export async function listMemberParticipations(
  db: AppDbClient,
  userId: string,
  query: MemberParticipationListQuery,
): Promise<ParticipationListResult> {
  const allMine = await db.participation.findMany({
    where: {
      userId,
      ...(query.status ? { status: query.status } : {}),
    },
    include: PARTICIPATION_INCLUDE,
    orderBy: [{ updatedAt: 'desc' }],
  });

  const searchNeedle = query.search?.trim().toLowerCase();
  const filtered = allMine.filter((item) => {
    if (query.categoryId) {
      const catId = item.event?.category.id;
      if (catId !== query.categoryId) return false;
    }
    if (searchNeedle) {
      const title = (item.event?.title ?? item.eventTitleSnapshot).toLowerCase();
      const outcome = (item.outcome ?? '').toLowerCase();
      if (!title.includes(searchNeedle) && !outcome.includes(searchNeedle)) {
        return false;
      }
    }
    return true;
  });

  const totalItems = filtered.length;
  const skip = (query.page - 1) * query.pageSize;
  const paged = filtered.slice(skip, skip + query.pageSize);

  return {
    items: paged.map((r) => toParticipationDto(r, { includeNotes: true })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getMemberParticipationById(
  db: AppDbClient,
  userId: string,
  participationId: string,
): Promise<ParticipationDto> {
  const record = await db.participation.findUnique({
    where: { id: participationId },
    include: PARTICIPATION_INCLUDE,
  });

  if (!record) {
    throw new HttpError(404, 'PARTICIPATION_NOT_FOUND', 'Participation record was not found.');
  }

  if (record.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to access another member’s participation record.',
    );
  }

  return toParticipationDto(record, { includeNotes: true });
}

export async function updateMemberParticipation(
  db: AppDbClient,
  userId: string,
  participationId: string,
  input: UpdateParticipationInput,
  meta: RequestMeta,
): Promise<ParticipationDto> {
  const existing = await db.participation.findUnique({
    where: { id: participationId },
    include: { event: true },
  });

  if (!existing) {
    throw new HttpError(404, 'PARTICIPATION_NOT_FOUND', 'Participation record was not found.');
  }

  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to modify another member’s participation record.',
    );
  }

  const nextType = input.participationType ?? existing.participationType;
  if (nextType === 'TEAM' && existing.event?.participationType === 'INDIVIDUAL') {
    throw new HttpError(
      409,
      'INDIVIDUAL_ONLY_EVENT',
      'This event only supports individual participation.',
    );
  }

  const candidateTeamId =
    input.teamId !== undefined ? input.teamId : nextType === 'INDIVIDUAL' ? null : existing.teamId;

  const resolvedTeamId = await validateTeamAssociation(
    db,
    userId,
    existing.eventId,
    nextType,
    candidateTeamId,
  );

  const nextStatus = input.status ?? existing.status;

  const updated = await db.$transaction(async (tx) => {
    const record = await tx.participation.update({
      where: { id: participationId },
      data: {
        participationType: nextType,
        teamId: resolvedTeamId,
        status: nextStatus,
        ...(input.registeredAt !== undefined
          ? { registeredAt: toNullableDate(input.registeredAt) }
          : {}),
        ...(input.participatedAt !== undefined
          ? { participatedAt: toNullableDate(input.participatedAt) }
          : {}),
        ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.proofReference !== undefined ? { proofReference: input.proofReference } : {}),
      },
      include: PARTICIPATION_INCLUDE,
    });

    if (nextStatus !== existing.status) {
      await createNotificationSafe(tx, {
        userId,
        type: 'PARTICIPATION_UPDATED',
        title: `Participation status updated: ${record.eventTitleSnapshot}`,
        message: `Your participation record for "${record.eventTitleSnapshot}" is now ${nextStatus}.`,
        entityType: 'Participation',
        entityId: record.id,
        actionUrl: '/participation',
      });
    }

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'PARTICIPATION_UPDATED',
      entityType: 'Participation',
      entityId: record.id,
      metadata: {
        previousStatus: existing.status,
        newStatus: record.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toParticipationDto(updated, { includeNotes: true });
}

export async function deleteMemberParticipation(
  db: AppDbClient,
  userId: string,
  participationId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.participation.findUnique({ where: { id: participationId } });
  if (!existing) {
    throw new HttpError(404, 'PARTICIPATION_NOT_FOUND', 'Participation record was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to delete another member’s participation record.',
    );
  }

  await db.$transaction(async (tx) => {
    await tx.participation.delete({ where: { id: participationId } });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'PARTICIPATION_DELETED',
      entityType: 'Participation',
      entityId: participationId,
      metadata: { eventTitle: existing.eventTitleSnapshot },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

export async function listAdminParticipations(
  db: AppDbClient,
  query: AdminParticipationListQuery,
): Promise<ParticipationListResult> {
  const where: Prisma.ParticipationWhereInput = {
    ...(query.eventId ? { eventId: query.eventId } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.status ? { status: query.status } : {}),
  };

  const rows = await db.participation.findMany({
    where,
    include: PARTICIPATION_INCLUDE,
    orderBy: [{ updatedAt: 'desc' }],
  });

  const searchNeedle = query.search?.trim().toLowerCase();
  const filtered = rows.filter((item) => {
    if (query.categoryId && item.event?.category.id !== query.categoryId) {
      return false;
    }
    if (searchNeedle) {
      const title = (item.event?.title ?? item.eventTitleSnapshot).toLowerCase();
      const memberName = (item.user?.name ?? '').toLowerCase();
      const memberEmail = (item.user?.email ?? '').toLowerCase();
      const outcome = (item.outcome ?? '').toLowerCase();
      if (
        !title.includes(searchNeedle) &&
        !memberName.includes(searchNeedle) &&
        !memberEmail.includes(searchNeedle) &&
        !outcome.includes(searchNeedle)
      ) {
        return false;
      }
    }
    return true;
  });

  const totalItems = filtered.length;
  const skip = (query.page - 1) * query.pageSize;
  const paged = filtered.slice(skip, skip + query.pageSize);

  return {
    items: paged.map((r) => toParticipationDto(r, { includeNotes: false, includeUserEmail: true })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getAdminParticipationSummary(
  db: AppDbClient,
): Promise<AdminParticipationSummaryDto> {
  const [statusRows, eventRows] = await Promise.all([
    db.participation.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    db.participation.groupBy({
      by: ['eventId', 'eventTitleSnapshot', 'categoryNameSnapshot'],
      where: { status: { not: 'WITHDRAWN' } },
      _count: { _all: true },
    }),
  ]);

  const counts = {
    total: 0,
    INTERESTED: 0,
    REGISTERED: 0,
    PARTICIPATING: 0,
    COMPLETED: 0,
    WITHDRAWN: 0,
  };

  for (const row of statusRows) {
    const count = row._count._all;
    counts.total += count;
    counts[row.status] += count;
  }

  const eventMap = new Map<
    string,
    {
      eventId: string | null;
      eventTitle: string;
      categoryName: string | null;
      participantCount: number;
    }
  >();

  for (const row of eventRows) {
    const key = row.eventId ?? `snapshot:${row.eventTitleSnapshot}`;
    const existing = eventMap.get(key);
    if (existing) {
      existing.participantCount += row._count._all;
    } else {
      eventMap.set(key, {
        eventId: row.eventId ?? null,
        eventTitle: row.eventTitleSnapshot,
        categoryName: row.categoryNameSnapshot ?? null,
        participantCount: row._count._all,
      });
    }
  }

  const topEvents = Array.from(eventMap.values())
    .sort((a, b) => b.participantCount - a.participantCount)
    .slice(0, 10);

  return {
    counts,
    topEvents,
  };
}

export async function adminCorrectParticipation(
  db: AppDbClient,
  adminUserId: string,
  participationId: string,
  input: AdminCorrectParticipationInput,
  meta: RequestMeta,
): Promise<ParticipationDto> {
  const existing = await db.participation.findUnique({
    where: { id: participationId },
    include: PARTICIPATION_INCLUDE,
  });

  if (!existing) {
    throw new HttpError(404, 'PARTICIPATION_NOT_FOUND', 'Participation record was not found.');
  }

  const nextStatus = input.status ?? existing.status;

  const updated = await db.$transaction(async (tx) => {
    const record = await tx.participation.update({
      where: { id: participationId },
      data: {
        status: nextStatus,
        ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
        ...(input.proofReference !== undefined ? { proofReference: input.proofReference } : {}),
      },
      include: PARTICIPATION_INCLUDE,
    });

    await createNotificationSafe(tx, {
      userId: existing.userId,
      type: 'PARTICIPATION_UPDATED',
      title: `Participation updated by admin: ${existing.eventTitleSnapshot}`,
      message: `An administrator updated your participation record (${input.correctionReason}).`,
      entityType: 'Participation',
      entityId: record.id,
      actionUrl: '/participation',
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.userId,
      action: 'ADMIN_PARTICIPATION_CORRECTED',
      entityType: 'Participation',
      entityId: record.id,
      metadata: {
        previousStatus: existing.status,
        newStatus: record.status,
        correctionReason: input.correctionReason,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  });

  return toParticipationDto(updated, { includeNotes: false, includeUserEmail: true });
}
