import type {
  AdminEventListQuery,
  CreateEventInput,
  EventDto,
  PaginationMeta,
  PublicEventListQuery,
  UpdateEventInput,
} from '@bit-event-hub/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toEventDto } from '../../utils/eventMapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { slugifyText } from '../../utils/slug.js';
import {
  notifyEventWatchers,
  notifyRelevantUsersOnEventPublished,
} from '../notifications/notifications.service.js';
import { ensureDefaultCategories } from './categories.service.js';

export const EVENT_INCLUDE = {
  category: true,
  createdBy: {
    select: {
      id: true,
      name: true,
    },
  },
  rounds: {
    orderBy: [{ roundOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.EventInclude;

export interface EventListResult {
  items: EventDto[];
  pagination: PaginationMeta;
}

export interface AdminEventSummaryCounts {
  total: number;
  PUBLISHED: number;
  DRAFT: number;
  ARCHIVED: number;
  upcomingDeadlines: number;
}

export interface AdminEventListResult extends EventListResult {
  counts: AdminEventSummaryCounts;
}

export interface AdminEventDashboardResult {
  counts: AdminEventSummaryCounts;
  upcomingDeadlineEvents: EventDto[];
  recentEvents: EventDto[];
}

function toNullableDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  return new Date(iso);
}

export async function resolveEventSlug(
  db: AppDbClient,
  requestedSlug: string | undefined,
  title: string,
  excludeEventId?: string,
): Promise<string> {
  if (requestedSlug) {
    const existing = await db.event.findUnique({ where: { slug: requestedSlug } });
    if (existing && existing.id !== excludeEventId) {
      throw new HttpError(409, 'SLUG_ALREADY_EXISTS', 'An event with this slug already exists.');
    }
    return requestedSlug;
  }

  const base = slugifyText(title) || 'event';
  let candidate = base;
  let suffix = 2;

  while (true) {
    const existing = await db.event.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeEventId) {
      return candidate;
    }
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

export async function listPublicEvents(
  db: AppDbClient,
  query: PublicEventListQuery,
): Promise<EventListResult> {
  await ensureDefaultCategories(db);
  const now = new Date();
  const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const andClauses: Prisma.EventWhereInput[] = [{ status: 'PUBLISHED' }];

  if (query.search) {
    andClauses.push({
      OR: [
        { title: { contains: query.search, mode: 'insensitive' } },
        { organiser: { contains: query.search, mode: 'insensitive' } },
        { shortDescription: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  if (query.category) {
    andClauses.push({
      OR: [{ categoryId: query.category }, { category: { slug: query.category } }],
    });
  }

  if (query.mode) {
    andClauses.push({ mode: query.mode });
  }

  if (query.difficulty) {
    andClauses.push({ difficultyLevel: query.difficulty });
  }

  if (query.participationType) {
    andClauses.push({ participationType: query.participationType });
  }

  if (query.eligibleYear !== undefined) {
    andClauses.push({
      OR: [{ eligibleYears: { has: query.eligibleYear } }, { eligibleYears: { isEmpty: true } }],
    });
  }

  if (query.timeline === 'UPCOMING') {
    andClauses.push({
      OR: [
        { eventStartDate: { gte: now } },
        { eventStartDate: null, registrationDeadline: { gte: now } },
      ],
    });
  } else if (query.timeline === 'CLOSING_SOON') {
    andClauses.push({
      registrationDeadline: {
        gte: now,
        lte: sevenDaysAhead,
      },
    });
  } else if (query.timeline === 'RECENTLY_PUBLISHED') {
    andClauses.push({
      publishedAt: {
        gte: fourteenDaysAgo,
      },
    });
  }

  const where: Prisma.EventWhereInput = { AND: andClauses };
  const skip = (query.page - 1) * query.pageSize;

  let orderBy: Prisma.EventOrderByWithRelationInput[];
  if (query.sortBy === 'registrationDeadline') {
    orderBy = [
      { registrationDeadline: { sort: query.sortOrder, nulls: 'last' } },
      { createdAt: 'desc' },
    ];
  } else if (query.sortBy === 'eventStartDate') {
    orderBy = [{ eventStartDate: { sort: query.sortOrder, nulls: 'last' } }, { createdAt: 'desc' }];
  } else if (query.sortBy === 'publishedAt') {
    orderBy = [{ publishedAt: { sort: query.sortOrder, nulls: 'last' } }];
  } else {
    orderBy = [{ createdAt: query.sortOrder }];
  }

  const [items, totalItems] = await Promise.all([
    db.event.findMany({
      where,
      include: EVENT_INCLUDE,
      orderBy,
      skip,
      take: query.pageSize,
    }),
    db.event.count({ where }),
  ]);

  return {
    items: items.map(toEventDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getFeaturedPublicEvents(db: AppDbClient, limit = 6): Promise<EventDto[]> {
  await ensureDefaultCategories(db);
  const events = await db.event.findMany({
    where: {
      status: 'PUBLISHED',
      featured: true,
    },
    include: EVENT_INCLUDE,
    orderBy: [
      { registrationDeadline: { sort: 'asc', nulls: 'last' } },
      { publishedAt: { sort: 'desc', nulls: 'last' } },
    ],
    take: limit,
  });

  return events.map(toEventDto);
}

export async function getPublicEventBySlug(db: AppDbClient, slug: string): Promise<EventDto> {
  const event = await db.event.findUnique({
    where: { slug },
    include: EVENT_INCLUDE,
  });

  if (!event || event.status !== 'PUBLISHED') {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Published event was not found.');
  }

  return toEventDto(event);
}

async function getAdminCounts(db: AppDbClient): Promise<AdminEventSummaryCounts> {
  const now = new Date();
  const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [published, draft, archived, upcomingDeadlines] = await Promise.all([
    db.event.count({ where: { status: 'PUBLISHED' } }),
    db.event.count({ where: { status: 'DRAFT' } }),
    db.event.count({ where: { status: 'ARCHIVED' } }),
    db.event.count({
      where: {
        status: 'PUBLISHED',
        registrationDeadline: {
          gte: now,
          lte: fourteenDaysAhead,
        },
      },
    }),
  ]);

  return {
    total: published + draft + archived,
    PUBLISHED: published,
    DRAFT: draft,
    ARCHIVED: archived,
    upcomingDeadlines,
  };
}

export async function getAdminEventDashboard(db: AppDbClient): Promise<AdminEventDashboardResult> {
  await ensureDefaultCategories(db);
  const now = new Date();
  const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [counts, upcomingDeadlineEvents, recentEvents] = await Promise.all([
    getAdminCounts(db),
    db.event.findMany({
      where: {
        status: 'PUBLISHED',
        registrationDeadline: {
          gte: now,
          lte: fourteenDaysAhead,
        },
      },
      include: EVENT_INCLUDE,
      orderBy: [{ registrationDeadline: 'asc' }],
      take: 5,
    }),
    db.event.findMany({
      include: EVENT_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      take: 5,
    }),
  ]);

  return {
    counts,
    upcomingDeadlineEvents: upcomingDeadlineEvents.map(toEventDto),
    recentEvents: recentEvents.map(toEventDto),
  };
}

export async function listAdminEvents(
  db: AppDbClient,
  query: AdminEventListQuery,
): Promise<AdminEventListResult> {
  await ensureDefaultCategories(db);

  const where: Prisma.EventWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.featured !== undefined ? { featured: query.featured } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { organiser: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  let orderBy: Prisma.EventOrderByWithRelationInput[];
  if (query.sortBy === 'registrationDeadline') {
    orderBy = [
      { registrationDeadline: { sort: query.sortOrder, nulls: 'last' } },
      { createdAt: 'desc' },
    ];
  } else if (query.sortBy === 'eventStartDate') {
    orderBy = [{ eventStartDate: { sort: query.sortOrder, nulls: 'last' } }, { createdAt: 'desc' }];
  } else if (query.sortBy === 'title') {
    orderBy = [{ title: query.sortOrder }];
  } else {
    orderBy = [{ createdAt: query.sortOrder }];
  }

  const [items, totalItems, counts] = await Promise.all([
    db.event.findMany({
      where,
      include: EVENT_INCLUDE,
      orderBy,
      skip,
      take: query.pageSize,
    }),
    db.event.count({ where }),
    getAdminCounts(db),
  ]);

  return {
    items: items.map(toEventDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
    counts,
  };
}

export async function getAdminEventById(db: AppDbClient, eventId: string): Promise<EventDto> {
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: EVENT_INCLUDE,
  });

  if (!event) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  return toEventDto(event);
}

export async function createEvent(
  db: AppDbClient,
  actorId: string,
  input: CreateEventInput,
  meta: RequestMeta,
): Promise<EventDto> {
  const category = await db.eventCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) {
    throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Selected event category does not exist.');
  }

  const slug = await resolveEventSlug(db, input.slug, input.title);
  const now = new Date();
  const initialStatus = input.status ?? 'DRAFT';
  const resolvedOfficialUrl = input.officialRegistrationUrl ?? input.registrationUrl ?? null;
  const resolvedLegacyUrl = input.registrationUrl ?? input.officialRegistrationUrl ?? null;
  const normalizedRounds = (input.rounds ?? [])
    .slice()
    .sort((a, b) => a.roundOrder - b.roundOrder)
    .map((r, index) => ({
      roundOrder: index + 1,
      name: r.name,
      roundType: r.roundType ?? null,
      beginsText: r.beginsText ?? null,
      endsText: r.endsText ?? null,
      roundDate: toNullableDate(r.roundDate),
      roundEndDate: toNullableDate(r.roundEndDate),
      submissionDeadline: toNullableDate(r.submissionDeadline),
      description: r.description ?? null,
      sourceExcerpt: r.sourceExcerpt ?? null,
      originalDateText: r.originalDateText ?? null,
      isFinale: r.isFinale ?? false,
    }));

  const created = await db.$transaction(async (tx) => {
    const event = await tx.event.create({
      data: {
        title: input.title,
        slug,
        shortDescription: input.shortDescription,
        description: input.description,
        organiser: input.organiser,
        categoryId: input.categoryId,
        eligibleYears: input.eligibleYears,
        eligibleDepartments: input.eligibleDepartments,
        eligibilityDescription: input.eligibilityDescription,
        difficultyLevel: input.difficultyLevel,
        participationType: input.participationType,
        minimumTeamSize: input.minimumTeamSize,
        maximumTeamSize: input.maximumTeamSize,
        registrationStartDate: toNullableDate(input.registrationStartDate),
        registrationDeadline: toNullableDate(input.registrationDeadline),
        eventStartDate: toNullableDate(input.eventStartDate),
        eventEndDate: toNullableDate(input.eventEndDate),
        submissionDeadline: toNullableDate(input.submissionDeadline),
        resultAnnouncementDate: toNullableDate(input.resultAnnouncementDate),
        registrationUrl: resolvedLegacyUrl,
        officialRegistrationUrl: resolvedOfficialUrl,
        collegeProofSubmissionUrl: input.collegeProofSubmissionUrl ?? null,
        registrationFee: input.registrationFee,
        registrationInstructions: input.registrationInstructions,
        mode: input.mode,
        venue: input.venue,
        prizeInformation: input.prizeInformation,
        certificateAvailable: input.certificateAvailable ?? null,
        officialWebsite: input.officialWebsite,
        status: initialStatus,
        featured: input.featured ?? false,
        createdById: actorId,
        publishedAt: initialStatus === 'PUBLISHED' ? now : null,
        archivedAt: null,
        ...(normalizedRounds.length > 0 ? { rounds: { create: normalizedRounds } } : {}),
      },
      include: EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: initialStatus === 'PUBLISHED' ? 'EVENT_CREATED_AND_PUBLISHED' : 'EVENT_CREATED',
      entityType: 'Event',
      entityId: event.id,
      metadata: { title: event.title, slug: event.slug, status: event.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return event;
  });

  if (initialStatus === 'PUBLISHED') {
    await notifyRelevantUsersOnEventPublished(db, created, actorId);
  }

  return toEventDto(created);
}

export async function updateEvent(
  db: AppDbClient,
  actorId: string,
  eventId: string,
  input: UpdateEventInput,
  meta: RequestMeta,
): Promise<EventDto> {
  const existing = await db.event.findUnique({ where: { id: eventId }, include: EVENT_INCLUDE });
  if (!existing) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  const nextCategoryId = input.categoryId ?? existing.categoryId;
  if (input.categoryId !== undefined) {
    const category = await db.eventCategory.findUnique({ where: { id: input.categoryId } });
    if (!category) {
      throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Selected event category does not exist.');
    }
  }

  const nextTitle = input.title ?? existing.title;
  const nextSlug = input.slug
    ? await resolveEventSlug(db, input.slug, nextTitle, eventId)
    : existing.slug;

  const nextMinTeam =
    input.minimumTeamSize !== undefined ? input.minimumTeamSize : existing.minimumTeamSize;
  const nextMaxTeam =
    input.maximumTeamSize !== undefined ? input.maximumTeamSize : existing.maximumTeamSize;
  if (nextMinTeam !== null && nextMaxTeam !== null && nextMinTeam > nextMaxTeam) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Maximum team size must be greater than or equal to minimum team size.',
    );
  }

  const nextRegStart =
    input.registrationStartDate !== undefined
      ? toNullableDate(input.registrationStartDate)
      : existing.registrationStartDate;
  const nextRegDeadline =
    input.registrationDeadline !== undefined
      ? toNullableDate(input.registrationDeadline)
      : existing.registrationDeadline;
  if (nextRegStart && nextRegDeadline && nextRegDeadline < nextRegStart) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Registration deadline cannot be earlier than registration start date.',
    );
  }

  const nextStart =
    input.eventStartDate !== undefined
      ? toNullableDate(input.eventStartDate)
      : existing.eventStartDate;
  const nextEnd =
    input.eventEndDate !== undefined ? toNullableDate(input.eventEndDate) : existing.eventEndDate;
  if (nextStart && nextEnd && nextEnd < nextStart) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Event end date cannot be earlier than event start date.',
    );
  }

  const nextOfficialRegUrl =
    input.officialRegistrationUrl !== undefined
      ? input.officialRegistrationUrl
      : input.registrationUrl !== undefined
        ? input.registrationUrl
        : existing.officialRegistrationUrl;
  const nextLegacyRegUrl =
    input.registrationUrl !== undefined
      ? input.registrationUrl
      : input.officialRegistrationUrl !== undefined
        ? input.officialRegistrationUrl
        : existing.registrationUrl;

  const normalizedRounds =
    input.rounds !== undefined
      ? input.rounds
          .slice()
          .sort((a, b) => a.roundOrder - b.roundOrder)
          .map((r, index) => ({
            roundOrder: index + 1,
            name: r.name,
            roundType: r.roundType ?? null,
            beginsText: r.beginsText ?? null,
            endsText: r.endsText ?? null,
            roundDate: toNullableDate(r.roundDate),
            roundEndDate: toNullableDate(r.roundEndDate),
            submissionDeadline: toNullableDate(r.submissionDeadline),
            description: r.description ?? null,
            sourceExcerpt: r.sourceExcerpt ?? null,
            originalDateText: r.originalDateText ?? null,
            isFinale: r.isFinale ?? false,
          }))
      : null;

  const updated = await db.$transaction(async (tx) => {
    if (normalizedRounds !== null) {
      await tx.eventRound.deleteMany({ where: { eventId } });
      if (normalizedRounds.length > 0) {
        await tx.eventRound.createMany({
          data: normalizedRounds.map((r) => ({ ...r, eventId })),
        });
      }
    }

    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        title: nextTitle,
        slug: nextSlug,
        shortDescription: input.shortDescription ?? existing.shortDescription,
        description: input.description ?? existing.description,
        organiser: input.organiser ?? existing.organiser,
        categoryId: nextCategoryId,
        eligibleYears: input.eligibleYears ?? existing.eligibleYears,
        eligibleDepartments: input.eligibleDepartments ?? existing.eligibleDepartments,
        eligibilityDescription:
          input.eligibilityDescription !== undefined
            ? input.eligibilityDescription
            : existing.eligibilityDescription,
        difficultyLevel:
          input.difficultyLevel !== undefined ? input.difficultyLevel : existing.difficultyLevel,
        participationType: input.participationType ?? existing.participationType,
        minimumTeamSize: nextMinTeam,
        maximumTeamSize: nextMaxTeam,
        registrationStartDate: nextRegStart,
        registrationDeadline: nextRegDeadline,
        eventStartDate: nextStart,
        eventEndDate: nextEnd,
        submissionDeadline:
          input.submissionDeadline !== undefined
            ? toNullableDate(input.submissionDeadline)
            : existing.submissionDeadline,
        resultAnnouncementDate:
          input.resultAnnouncementDate !== undefined
            ? toNullableDate(input.resultAnnouncementDate)
            : existing.resultAnnouncementDate,
        registrationUrl: nextLegacyRegUrl,
        officialRegistrationUrl: nextOfficialRegUrl,
        collegeProofSubmissionUrl:
          input.collegeProofSubmissionUrl !== undefined
            ? input.collegeProofSubmissionUrl
            : existing.collegeProofSubmissionUrl,
        registrationFee:
          input.registrationFee !== undefined ? input.registrationFee : existing.registrationFee,
        registrationInstructions:
          input.registrationInstructions !== undefined
            ? input.registrationInstructions
            : existing.registrationInstructions,
        mode: input.mode ?? existing.mode,
        venue: input.venue !== undefined ? input.venue : existing.venue,
        prizeInformation:
          input.prizeInformation !== undefined ? input.prizeInformation : existing.prizeInformation,
        certificateAvailable:
          input.certificateAvailable !== undefined
            ? input.certificateAvailable
            : existing.certificateAvailable,
        officialWebsite:
          input.officialWebsite !== undefined ? input.officialWebsite : existing.officialWebsite,
        featured: input.featured !== undefined ? input.featured : existing.featured,
      },
      include: EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_UPDATED',
      entityType: 'Event',
      entityId: event.id,
      metadata: { title: event.title, slug: event.slug },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return event;
  });

  if (existing.status === 'PUBLISHED') {
    const importantFieldChanged =
      existing.title !== updated.title ||
      existing.mode !== updated.mode ||
      existing.venue !== updated.venue ||
      existing.registrationUrl !== updated.registrationUrl ||
      existing.registrationDeadline?.getTime() !== updated.registrationDeadline?.getTime() ||
      existing.eventStartDate?.getTime() !== updated.eventStartDate?.getTime() ||
      existing.eventEndDate?.getTime() !== updated.eventEndDate?.getTime();

    if (importantFieldChanged) {
      await notifyEventWatchers(db, updated, 'UPDATED', actorId);
    }
  }

  return toEventDto(updated);
}

export async function publishEvent(
  db: AppDbClient,
  actorId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<EventDto> {
  const existing = await db.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (existing.status === 'PUBLISHED') {
    throw new HttpError(409, 'ALREADY_PUBLISHED', 'This event is already published.');
  }

  const now = new Date();
  const updated = await db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        status: 'PUBLISHED',
        publishedAt: existing.publishedAt ?? now,
        archivedAt: null,
      },
      include: EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_PUBLISHED',
      entityType: 'Event',
      entityId: event.id,
      metadata: { previousStatus: existing.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return event;
  });

  await notifyRelevantUsersOnEventPublished(db, updated, actorId);

  return toEventDto(updated);
}

export async function unpublishEvent(
  db: AppDbClient,
  actorId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<EventDto> {
  const existing = await db.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (existing.status !== 'PUBLISHED') {
    throw new HttpError(
      409,
      'INVALID_STATUS_TRANSITION',
      'Only published events can be unpublished.',
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        status: 'DRAFT',
      },
      include: EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_UNPUBLISHED',
      entityType: 'Event',
      entityId: event.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return event;
  });

  await notifyEventWatchers(db, updated, 'ARCHIVED_OR_UNPUBLISHED', actorId);

  return toEventDto(updated);
}

export async function archiveEvent(
  db: AppDbClient,
  actorId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<EventDto> {
  const existing = await db.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (existing.status === 'ARCHIVED') {
    throw new HttpError(409, 'ALREADY_ARCHIVED', 'This event is already archived.');
  }

  const now = new Date();
  const updated = await db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        status: 'ARCHIVED',
        featured: false,
        archivedAt: now,
      },
      include: EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_ARCHIVED',
      entityType: 'Event',
      entityId: event.id,
      metadata: { previousStatus: existing.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return event;
  });

  if (existing.status === 'PUBLISHED') {
    await notifyEventWatchers(db, updated, 'ARCHIVED_OR_UNPUBLISHED', actorId);
  }

  return toEventDto(updated);
}

export async function restoreArchivedEvent(
  db: AppDbClient,
  actorId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<EventDto> {
  const existing = await db.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (existing.status !== 'ARCHIVED') {
    throw new HttpError(409, 'INVALID_STATUS_TRANSITION', 'Only archived events can be restored.');
  }

  const updated = await db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        status: 'DRAFT',
        archivedAt: null,
      },
      include: EVENT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_RESTORED',
      entityType: 'Event',
      entityId: event.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return event;
  });

  return toEventDto(updated);
}

export async function deleteEvent(
  db: AppDbClient,
  actorId: string,
  eventId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  if (existing.status === 'PUBLISHED') {
    throw new HttpError(
      409,
      'CANNOT_DELETE_PUBLISHED_EVENT',
      'Unpublish or archive this event before deleting it.',
    );
  }

  await db.$transaction(async (tx) => {
    await tx.event.delete({ where: { id: eventId } });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_DELETED',
      entityType: 'Event',
      entityId: eventId,
      metadata: { title: existing.title, slug: existing.slug, status: existing.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}
