import type {
  NotificationDto,
  NotificationListQuery,
  NotificationType,
  PaginationMeta,
} from '@bit-event-hub/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/errorHandler.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import type { EventWithRelations } from '../../utils/eventMapper.js';
import { toNotificationDto } from '../../utils/phase5Mapper.js';

export interface NotificationDbHandle {
  notification: AppDbClient['notification'];
}

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  actionUrl?: string | null;
  dedupeKey?: string | null;
}

export interface NotificationListResult {
  items: NotificationDto[];
  unreadCount: number;
  pagination: PaginationMeta;
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  if (code === 'P2002') return true;
  if (err instanceof Error && err.message.toLowerCase().includes('unique constraint')) return true;
  return false;
}

export async function createNotificationSafe(
  db: NotificationDbHandle,
  input: CreateNotificationInput,
): Promise<NotificationDto | null> {
  if (input.dedupeKey) {
    const existing = await db.notification.findUnique({
      where: {
        userId_dedupeKey: {
          userId: input.userId,
          dedupeKey: input.dedupeKey,
        },
      },
    });
    if (existing) {
      return null;
    }
  }

  try {
    const created = await db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        actionUrl: input.actionUrl ?? null,
        dedupeKey: input.dedupeKey ?? null,
      },
    });
    return toNotificationDto(created);
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return null;
    }
    throw err;
  }
}

function matchesEventInterests(
  interests: string[],
  event: Pick<EventWithRelations, 'title' | 'shortDescription' | 'category'>,
): boolean {
  const haystack = `${event.category.name} ${event.title} ${event.shortDescription}`.toLowerCase();
  return interests.some((raw) => {
    const needle = raw.trim().toLowerCase();
    return (
      needle.length > 0 &&
      (haystack.includes(needle) || event.category.name.toLowerCase().includes(needle))
    );
  });
}

export async function notifyRelevantUsersOnEventPublished(
  db: AppDbClient,
  event: EventWithRelations,
  actorId: string | null | undefined,
): Promise<number> {
  const activeUsers = await db.user.findMany({
    where: {
      status: 'ACTIVE',
      ...(actorId ? { id: { not: actorId } } : {}),
    },
    include: {
      profile: true,
    },
  });

  const hasCohortTargeting = event.eligibleYears.length > 0 || event.eligibleDepartments.length > 0;
  let sentCount = 0;

  for (const user of activeUsers) {
    const profile = user.profile;

    if (event.eligibleYears.length > 0) {
      if (!profile || !event.eligibleYears.includes(profile.yearOfStudy)) {
        continue;
      }
    }

    if (event.eligibleDepartments.length > 0) {
      const dept = profile?.department.toLowerCase();
      if (!dept || !event.eligibleDepartments.some((d) => d.toLowerCase() === dept)) {
        continue;
      }
    }

    const interests = profile?.interests ?? [];
    const relevantByInterest =
      interests.length > 0 ? matchesEventInterests(interests, event) : hasCohortTargeting;

    if (!relevantByInterest) {
      continue;
    }

    const created = await createNotificationSafe(db, {
      userId: user.id,
      type: 'NEW_EVENT_PUBLISHED',
      title: `New event: ${event.title}`,
      message: `${event.organiser} published a new ${event.category.name} event.`,
      entityType: 'Event',
      entityId: event.id,
      actionUrl: `/events/${event.slug}`,
      dedupeKey: `event-published:${event.id}`,
    });

    if (created) {
      sentCount += 1;
    }
  }

  return sentCount;
}

export async function notifyEventWatchers(
  db: AppDbClient,
  event: Pick<EventWithRelations, 'id' | 'title' | 'slug' | 'updatedAt' | 'archivedAt'>,
  kind: 'UPDATED' | 'ARCHIVED_OR_UNPUBLISHED',
  actorId: string | null | undefined,
): Promise<number> {
  const [savedRows, participationRows, teamMemberRows] = await Promise.all([
    db.savedEvent.findMany({
      where: { eventId: event.id },
    }),
    db.participation.findMany({
      where: { eventId: event.id, status: { not: 'WITHDRAWN' } },
    }),
    db.teamMember.findMany({
      where: {
        team: {
          eventId: event.id,
          status: { not: 'DISBANDED' },
        },
      },
    }),
  ]);

  const recipientIds = new Set<string>();
  for (const r of savedRows) recipientIds.add(r.userId);
  for (const r of participationRows) recipientIds.add(r.userId);
  for (const r of teamMemberRows) recipientIds.add(r.userId);
  if (actorId) recipientIds.delete(actorId);

  const stamp = (
    kind === 'ARCHIVED_OR_UNPUBLISHED' ? (event.archivedAt ?? event.updatedAt) : event.updatedAt
  ).toISOString();

  let sentCount = 0;
  for (const userId of recipientIds) {
    const created = await createNotificationSafe(db, {
      userId,
      type: kind === 'ARCHIVED_OR_UNPUBLISHED' ? 'EVENT_CANCELLED_OR_ARCHIVED' : 'EVENT_UPDATED',
      title:
        kind === 'ARCHIVED_OR_UNPUBLISHED'
          ? `Event unavailable: ${event.title}`
          : `Event updated: ${event.title}`,
      message:
        kind === 'ARCHIVED_OR_UNPUBLISHED'
          ? `"${event.title}" has been archived or unpublished by an administrator.`
          : `Important details for "${event.title}" have been updated.`,
      entityType: 'Event',
      entityId: event.id,
      actionUrl: kind === 'ARCHIVED_OR_UNPUBLISHED' ? '/saved-events' : `/events/${event.slug}`,
      dedupeKey: `event-${kind.toLowerCase()}:${event.id}:${stamp}`,
    });

    if (created) sentCount += 1;
  }

  return sentCount;
}

export async function listMemberNotifications(
  db: AppDbClient,
  userId: string,
  query: NotificationListQuery,
): Promise<NotificationListResult> {
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(query.unreadOnly ? { isRead: false } : {}),
  };
  const skip = (query.page - 1) * query.pageSize;

  const [items, totalItems, unreadCount] = await Promise.all([
    db.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
    db.notification.count({ where }),
    db.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    items: items.map(toNotificationDto),
    unreadCount,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getUnreadNotificationCount(db: AppDbClient, userId: string): Promise<number> {
  return db.notification.count({
    where: {
      userId,
      isRead: false,
    },
  });
}

export async function markNotificationRead(
  db: AppDbClient,
  userId: string,
  notificationId: string,
): Promise<NotificationDto> {
  const existing = await db.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'Notification was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to modify another member’s notification.',
    );
  }

  if (existing.isRead) {
    return toNotificationDto(existing);
  }

  const updated = await db.notification.update({
    where: { id: notificationId },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return toNotificationDto(updated);
}

export async function markAllNotificationsRead(db: AppDbClient, userId: string): Promise<number> {
  const result = await db.notification.updateMany({
    where: {
      userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return result.count;
}

export async function deleteMemberNotification(
  db: AppDbClient,
  userId: string,
  notificationId: string,
): Promise<void> {
  const existing = await db.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'Notification was not found.');
  }
  if (existing.userId !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to delete another member’s notification.',
    );
  }

  await db.notification.delete({
    where: { id: notificationId },
  });
}
