import crypto from 'node:crypto';
import { createNotificationSafe } from '../modules/notifications/notifications.service.js';
import type { AppDbClient } from './prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const JOB_NAME = 'deadline_reminders';
const LOCK_LEASE_MS = 5 * 60 * 1000;

export type ReminderWindowKind =
  'REG_DEADLINE_7D' | 'REG_DEADLINE_3D' | 'REG_DEADLINE_1D' | 'EVENT_START_1D';

export interface ReminderJobSummary {
  acquiredLock: boolean;
  eventsScanned: number;
  remindersCreated: number;
  skippedDuplicates: number;
}

function resolveRegistrationReminderKind(
  deadline: Date,
  now: Date,
): { kind: ReminderWindowKind; label: string } | null {
  const diffMs = deadline.getTime() - now.getTime();
  if (diffMs <= 0 || diffMs > 7 * DAY_MS) {
    return null;
  }
  if (diffMs <= 1 * DAY_MS) {
    return { kind: 'REG_DEADLINE_1D', label: '1 day' };
  }
  if (diffMs <= 3 * DAY_MS) {
    return { kind: 'REG_DEADLINE_3D', label: '3 days' };
  }
  return { kind: 'REG_DEADLINE_7D', label: '7 days' };
}

function resolveEventStartReminderKind(
  eventStart: Date,
  now: Date,
): { kind: ReminderWindowKind; label: string } | null {
  const diffMs = eventStart.getTime() - now.getTime();
  if (diffMs <= 0 || diffMs > 1 * DAY_MS) {
    return null;
  }
  return { kind: 'EVENT_START_1D', label: '24 hours' };
}

function isUniqueError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if ((err as { code?: string }).code === 'P2002') return true;
  if (err instanceof Error && err.message.toLowerCase().includes('unique constraint')) return true;
  return false;
}

async function acquireSchedulerLock(
  db: AppDbClient,
  instanceId: string,
  now: Date,
): Promise<boolean> {
  const leaseUntil = new Date(now.getTime() + LOCK_LEASE_MS);
  return db.$transaction(async (tx) => {
    const existing = await tx.schedulerLock.findUnique({ where: { jobName: JOB_NAME } });
    if (!existing) {
      await tx.schedulerLock.create({
        data: {
          jobName: JOB_NAME,
          lockedBy: instanceId,
          lockedUntil: leaseUntil,
          lastRunAt: now,
        },
      });
      return true;
    }

    if (existing.lockedUntil > now && existing.lockedBy !== instanceId) {
      return false;
    }

    await tx.schedulerLock.update({
      where: { jobName: JOB_NAME },
      data: {
        lockedBy: instanceId,
        lockedUntil: leaseUntil,
        lastRunAt: now,
      },
    });
    return true;
  });
}

async function releaseSchedulerLock(db: AppDbClient, instanceId: string, now: Date): Promise<void> {
  const existing = await db.schedulerLock.findUnique({ where: { jobName: JOB_NAME } });
  if (existing && existing.lockedBy === instanceId) {
    await db.schedulerLock.update({
      where: { jobName: JOB_NAME },
      data: {
        lockedUntil: now,
      },
    });
  }
}

async function recordReminderAndNotify(
  db: AppDbClient,
  params: {
    eventId: string;
    eventTitle: string;
    eventSlug: string;
    userId: string;
    kind: ReminderWindowKind;
    targetDate: Date;
    notificationTitle: string;
    notificationMessage: string;
    notificationType: 'DEADLINE_APPROACHING' | 'EVENT_DATE_APPROACHING';
  },
): Promise<'created' | 'duplicate'> {
  const targetDateIso = params.targetDate.toISOString();

  const alreadySent = await db.deadlineReminderLog.findUnique({
    where: {
      eventId_userId_reminderKind_targetDateIso: {
        eventId: params.eventId,
        userId: params.userId,
        reminderKind: params.kind,
        targetDateIso,
      },
    },
  });

  if (alreadySent) {
    return 'duplicate';
  }

  try {
    return await db.$transaction(async (tx) => {
      await tx.deadlineReminderLog.create({
        data: {
          eventId: params.eventId,
          userId: params.userId,
          reminderKind: params.kind,
          targetDateIso,
        },
      });

      await createNotificationSafe(tx, {
        userId: params.userId,
        type: params.notificationType,
        title: params.notificationTitle,
        message: params.notificationMessage,
        entityType: 'Event',
        entityId: params.eventId,
        actionUrl: `/events/${params.eventSlug}`,
        dedupeKey: `reminder:${params.kind}:${params.eventId}:${targetDateIso}`,
      });

      return 'created' as const;
    });
  } catch (err) {
    if (isUniqueError(err)) {
      return 'duplicate';
    }
    throw err;
  }
}

export async function runDeadlineReminderJob(
  db: AppDbClient,
  options: { now?: Date; instanceId?: string } = {},
): Promise<ReminderJobSummary> {
  const now = options.now ?? new Date();
  const instanceId = options.instanceId ?? crypto.randomUUID();

  const acquired = await acquireSchedulerLock(db, instanceId, now);
  if (!acquired) {
    return {
      acquiredLock: false,
      eventsScanned: 0,
      remindersCreated: 0,
      skippedDuplicates: 0,
    };
  }

  let remindersCreated = 0;
  let skippedDuplicates = 0;

  try {
    const sevenDaysAhead = new Date(now.getTime() + 7 * DAY_MS);
    const oneDayAhead = new Date(now.getTime() + 1 * DAY_MS);

    const candidateEvents = await db.event.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [
          { registrationDeadline: { gte: now, lte: sevenDaysAhead } },
          { eventStartDate: { gte: now, lte: oneDayAhead } },
        ],
      },
    });

    const eventsScanned = candidateEvents.length;

    for (const event of candidateEvents) {
      const savedRows = await db.savedEvent.findMany({
        where: { eventId: event.id },
      });
      const savedUserIds = Array.from(new Set(savedRows.map((s) => s.userId)));

      if (event.registrationDeadline) {
        const regWindow = resolveRegistrationReminderKind(event.registrationDeadline, now);
        if (regWindow && savedUserIds.length > 0) {
          for (const userId of savedUserIds) {
            const outcome = await recordReminderAndNotify(db, {
              eventId: event.id,
              eventTitle: event.title,
              eventSlug: event.slug,
              userId,
              kind: regWindow.kind,
              targetDate: event.registrationDeadline,
              notificationType: 'DEADLINE_APPROACHING',
              notificationTitle: `Registration closing in ${regWindow.label}: ${event.title}`,
              notificationMessage: `Registration for "${event.title}" closes on ${event.registrationDeadline.toUTCString()}.`,
            });
            if (outcome === 'created') remindersCreated += 1;
            else skippedDuplicates += 1;
          }
        }
      }

      if (event.eventStartDate) {
        const startWindow = resolveEventStartReminderKind(event.eventStartDate, now);
        if (startWindow) {
          const [participationRows, teamMemberRows] = await Promise.all([
            db.participation.findMany({
              where: {
                eventId: event.id,
                status: { in: ['INTERESTED', 'REGISTERED', 'PARTICIPATING'] },
              },
            }),
            db.teamMember.findMany({
              where: {
                team: { eventId: event.id, status: { not: 'DISBANDED' } },
              },
            }),
          ]);

          const recipientIds = new Set<string>(savedUserIds);
          for (const p of participationRows) recipientIds.add(p.userId);
          for (const tm of teamMemberRows) recipientIds.add(tm.userId);

          for (const userId of recipientIds) {
            const outcome = await recordReminderAndNotify(db, {
              eventId: event.id,
              eventTitle: event.title,
              eventSlug: event.slug,
              userId,
              kind: startWindow.kind,
              targetDate: event.eventStartDate,
              notificationType: 'EVENT_DATE_APPROACHING',
              notificationTitle: `Event starting soon: ${event.title}`,
              notificationMessage: `"${event.title}" begins within the next ${startWindow.label}.`,
            });
            if (outcome === 'created') remindersCreated += 1;
            else skippedDuplicates += 1;
          }
        }
      }
    }
    return {
      acquiredLock: true,
      eventsScanned,
      remindersCreated,
      skippedDuplicates,
    };
  } finally {
    await releaseSchedulerLock(db, instanceId, new Date()).catch(() => undefined);
  }
}

export function startReminderScheduler(
  getDb: () => AppDbClient,
  intervalMs = 15 * 60 * 1000,
): () => void {
  const instanceId = `api-${process.pid}-${crypto.randomUUID().slice(0, 8)}`;

  const executeTick = async () => {
    try {
      await runDeadlineReminderJob(getDb(), { instanceId });
    } catch (error) {
      console.error('[SCHEDULER] Deadline reminder job failed:', error);
    }
  };

  const initialTimer = setTimeout(() => {
    void executeTick();
  }, 5000);
  initialTimer.unref();

  const recurringTimer = setInterval(() => {
    void executeTick();
  }, intervalMs);
  recurringTimer.unref();

  return () => {
    clearTimeout(initialTimer);
    clearInterval(recurringTimer);
  };
}
