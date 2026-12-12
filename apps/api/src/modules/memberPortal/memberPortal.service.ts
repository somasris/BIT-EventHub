import type {
  MemberCalendarDto,
  MemberCalendarQuery,
  MemberDashboardDto,
  MemberPhase6SummaryDto,
  SavedEventDto,
} from '@bit-event-hub/shared';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toEventDto } from '../../utils/eventMapper.js';
import { toEventSuggestionDto, toSavedEventDto } from '../../utils/memberPortalMapper.js';
import { toAchievementDto, toExperienceDto } from '../../utils/phase6Mapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { ACHIEVEMENT_INCLUDE } from '../achievements/achievements.service.js';
import { ensureDefaultCategories } from '../events/categories.service.js';
import { EVENT_INCLUDE } from '../events/events.service.js';
import { EXPERIENCE_INCLUDE } from '../experiences/experiences.service.js';
import { SUGGESTION_INCLUDE } from '../suggestions/suggestions.service.js';

const SAVED_EVENT_INCLUDE = {
  event: {
    include: EVENT_INCLUDE,
  },
} as const;

export async function getMemberPhase6Summary(
  db: AppDbClient,
  userId: string,
): Promise<MemberPhase6SummaryDto> {
  const [
    totalAchievements,
    publishedExperiences,
    totalExperiences,
    totalParticipations,
    completedParticipations,
    recentAchievements,
    recentExperiences,
  ] = await Promise.all([
    db.achievement.count({ where: { userId } }),
    db.experience.count({
      where: { userId, status: 'PUBLISHED', moderationStatus: 'APPROVED' },
    }),
    db.experience.count({ where: { userId } }),
    db.participation.count({ where: { userId } }),
    db.participation.count({ where: { userId, status: 'COMPLETED' } }),
    db.achievement.findMany({
      where: { userId },
      include: ACHIEVEMENT_INCLUDE,
      orderBy: [{ achievementDate: 'desc' }, { createdAt: 'desc' }],
      take: 3,
    }),
    db.experience.findMany({
      where: { userId },
      include: EXPERIENCE_INCLUDE,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take: 3,
    }),
  ]);

  return {
    totalAchievements,
    publishedExperiences,
    totalExperiences,
    totalParticipations,
    completedParticipations,
    recentAchievements: recentAchievements.map((a) => toAchievementDto(a)),
    recentExperiences: recentExperiences.map((e) =>
      toExperienceDto(e, { includeModerationNote: true }),
    ),
  };
}

export async function getMemberDashboard(
  db: AppDbClient,
  userId: string,
): Promise<MemberDashboardDto> {
  await ensureDefaultCategories(db);
  const now = new Date();
  const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const upcomingWhere = {
    status: 'PUBLISHED' as const,
    OR: [
      { eventStartDate: { gte: now } },
      { eventStartDate: null, registrationDeadline: { gte: now } },
    ],
  };

  const [
    totalPublishedEvents,
    upcomingEventsCount,
    savedEventsCount,
    closingSoonCount,
    mySuggestionsCount,
    pendingSuggestionsCount,
    upcomingOpportunities,
    recentlyAdded,
    closingSoon,
    happeningSoon,
    recentSavedEvents,
    recentSuggestions,
    recentParticipations,
    phase6Summary,
  ] = await Promise.all([
    db.event.count({ where: { status: 'PUBLISHED' } }),
    db.event.count({ where: upcomingWhere }),
    db.savedEvent.count({ where: { userId } }),
    db.event.count({
      where: {
        status: 'PUBLISHED',
        registrationDeadline: { gte: now, lte: sevenDaysAhead },
      },
    }),
    db.eventSuggestion.count({ where: { submittedById: userId } }),
    db.eventSuggestion.count({ where: { submittedById: userId, status: 'PENDING' } }),
    db.event.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [{ registrationDeadline: { gte: now } }, { eventStartDate: { gte: now } }],
      },
      include: EVENT_INCLUDE,
      orderBy: [
        { registrationDeadline: { sort: 'asc', nulls: 'last' } },
        { eventStartDate: { sort: 'asc', nulls: 'last' } },
      ],
      take: 6,
    }),
    db.event.findMany({
      where: { status: 'PUBLISHED' },
      include: EVENT_INCLUDE,
      orderBy: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 6,
    }),
    db.event.findMany({
      where: {
        status: 'PUBLISHED',
        registrationDeadline: { gte: now, lte: sevenDaysAhead },
      },
      include: EVENT_INCLUDE,
      orderBy: [{ registrationDeadline: 'asc' }],
      take: 6,
    }),
    db.event.findMany({
      where: {
        status: 'PUBLISHED',
        eventStartDate: { gte: now, lte: fourteenDaysAhead },
      },
      include: EVENT_INCLUDE,
      orderBy: [{ eventStartDate: 'asc' }],
      take: 6,
    }),
    db.savedEvent.findMany({
      where: { userId },
      include: SAVED_EVENT_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      take: 5,
    }),
    db.eventSuggestion.findMany({
      where: { submittedById: userId },
      include: SUGGESTION_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      take: 5,
    }),
    db.participation.findMany({
      where: { userId },
      include: { event: { select: { id: true, title: true } } },
      orderBy: [{ updatedAt: 'desc' }],
      take: 5,
    }),
    getMemberPhase6Summary(db, userId),
  ]);

  return {
    counts: {
      totalPublishedEvents,
      upcomingEventsCount,
      savedEventsCount,
      closingSoonCount,
      mySuggestionsCount,
      pendingSuggestionsCount,
    },
    upcomingOpportunities: upcomingOpportunities.map(toEventDto),
    recentlyAdded: recentlyAdded.map(toEventDto),
    closingSoon: closingSoon.map(toEventDto),
    happeningSoon: happeningSoon.map(toEventDto),
    myActivity: {
      recentSavedEvents: recentSavedEvents.map(toSavedEventDto),
      recentSuggestions: recentSuggestions.map((s) => toEventSuggestionDto(s, false)),
      participationRecords: recentParticipations.map((p) => ({
        id: p.id,
        eventId: p.eventId ?? '',
        eventTitle: p.event?.title ?? p.eventTitleSnapshot,
        status: p.status,
        updatedAt: p.updatedAt.toISOString(),
      })),
    },
    phase6Summary,
  };
}

export async function listMemberSavedEvents(
  db: AppDbClient,
  userId: string,
): Promise<SavedEventDto[]> {
  const saved = await db.savedEvent.findMany({
    where: { userId },
    include: SAVED_EVENT_INCLUDE,
    orderBy: [{ createdAt: 'desc' }],
  });

  return saved.map(toSavedEventDto);
}

export async function saveEventForMember(
  db: AppDbClient,
  userId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<SavedEventDto> {
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: EVENT_INCLUDE,
  });

  if (!event) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (event.status !== 'PUBLISHED') {
    throw new HttpError(409, 'EVENT_NOT_PUBLISHED', 'Only published events can be saved.');
  }

  const existing = await db.savedEvent.findUnique({
    where: {
      userId_eventId: {
        userId,
        eventId,
      },
    },
  });

  if (existing) {
    throw new HttpError(409, 'ALREADY_SAVED', 'This event is already in your saved events.');
  }

  const created = await db.$transaction(async (tx) => {
    const saved = await tx.savedEvent.create({
      data: {
        userId,
        eventId,
      },
      include: SAVED_EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'EVENT_SAVED',
      entityType: 'SavedEvent',
      entityId: saved.id,
      metadata: { eventId, title: event.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return saved;
  });

  return toSavedEventDto(created);
}

export async function unsaveEventForMember(
  db: AppDbClient,
  userId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.savedEvent.findUnique({
    where: {
      userId_eventId: {
        userId,
        eventId,
      },
    },
  });

  if (!existing) {
    throw new HttpError(404, 'SAVED_EVENT_NOT_FOUND', 'Saved event was not found.');
  }

  await db.$transaction(async (tx) => {
    await tx.savedEvent.delete({
      where: { id: existing.id },
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'EVENT_UNSAVED',
      entityType: 'SavedEvent',
      entityId: existing.id,
      metadata: { eventId },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

export async function getMemberCalendar(
  db: AppDbClient,
  query: MemberCalendarQuery,
): Promise<MemberCalendarDto> {
  await ensureDefaultCategories(db);
  const now = new Date();
  const year = query.year ?? now.getUTCFullYear();
  const month = query.month ?? now.getUTCMonth() + 1;

  const monthStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  // Pad query window by 24h on each side so local-timezone month boundary events are never clipped.
  const queryStart = new Date(monthStart.getTime() - 24 * 60 * 60 * 1000);
  const queryEnd = new Date(monthEnd.getTime() + 24 * 60 * 60 * 1000);

  const [monthEvents, upcomingEvents, undatedEventsCount] = await Promise.all([
    db.event.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [
          { registrationDeadline: { gte: queryStart, lte: queryEnd } },
          { eventStartDate: { gte: queryStart, lte: queryEnd } },
          { eventEndDate: { gte: queryStart, lte: queryEnd } },
          { submissionDeadline: { gte: queryStart, lte: queryEnd } },
          {
            AND: [{ eventStartDate: { lte: queryEnd } }, { eventEndDate: { gte: queryStart } }],
          },
        ],
      },
      include: EVENT_INCLUDE,
      orderBy: [
        { eventStartDate: { sort: 'asc', nulls: 'last' } },
        { registrationDeadline: { sort: 'asc', nulls: 'last' } },
      ],
    }),
    db.event.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [
          { eventStartDate: { gte: now } },
          { eventStartDate: null, registrationDeadline: { gte: now } },
        ],
      },
      include: EVENT_INCLUDE,
      orderBy: [
        { registrationDeadline: { sort: 'asc', nulls: 'last' } },
        { eventStartDate: { sort: 'asc', nulls: 'last' } },
      ],
      take: 10,
    }),
    db.event.count({
      where: {
        status: 'PUBLISHED',
        registrationDeadline: null,
        eventStartDate: null,
        eventEndDate: null,
        submissionDeadline: null,
      },
    }),
  ]);

  return {
    year,
    month,
    events: monthEvents.map(toEventDto),
    upcomingEvents: upcomingEvents.map(toEventDto),
    undatedEventsCount,
  };
}
