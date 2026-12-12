import type {
  AdminApproveSuggestionInput,
  AdminRejectSuggestionInput,
  AdminSuggestionListQuery,
  AdminUpdateEventSuggestionInput,
  CreateEventSuggestionInput,
  EventDto,
  EventSuggestionCounts,
  EventSuggestionDto,
  MemberSuggestionListQuery,
  PaginationMeta,
} from '@bit-event-hub/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toEventDto } from '../../utils/eventMapper.js';
import { toEventSuggestionDto } from '../../utils/memberPortalMapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { ensureDefaultCategories } from '../events/categories.service.js';
import { EVENT_INCLUDE, resolveEventSlug } from '../events/events.service.js';
import { createNotificationSafe } from '../notifications/notifications.service.js';

export const SUGGESTION_INCLUDE = {
  submittedBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  reviewedBy: {
    select: {
      id: true,
      name: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  approvedEvent: {
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
    },
  },
} as const;

export interface SuggestionListResult {
  items: EventSuggestionDto[];
  pagination: PaginationMeta;
}

export interface AdminSuggestionListResult extends SuggestionListResult {
  counts: EventSuggestionCounts;
}

export interface ApproveSuggestionResult {
  suggestion: EventSuggestionDto;
  event: EventDto;
}

function toNullableDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  return new Date(iso);
}

function buildDefaultShortDescription(title: string, description: string | null): string {
  if (description) {
    const cleaned = description.replace(/\s+/g, ' ').trim();
    if (cleaned.length >= 10) {
      return cleaned.length > 240 ? `${cleaned.slice(0, 237)}...` : cleaned;
    }
  }
  const fallback = `Member-suggested technical event: ${title}`;
  return fallback.length >= 10 ? fallback.slice(0, 400) : `${fallback} (draft)`;
}

function buildDefaultDescription(
  title: string,
  description: string | null,
  additionalInfo: string | null,
): string {
  const parts = [description?.trim(), additionalInfo?.trim()].filter((part): part is string =>
    Boolean(part),
  );
  const combined = parts.join('\n\n');
  if (combined.length >= 20) {
    return combined.slice(0, 10000);
  }
  const fallback = combined
    ? `${combined}\n\nSubmitted as a member event suggestion for "${title}".`
    : `Draft event created from member suggestion "${title}". Please review and complete details before publishing.`;
  return fallback.slice(0, 10000);
}

export async function createMemberSuggestion(
  db: AppDbClient,
  userId: string,
  input: CreateEventSuggestionInput,
  meta: RequestMeta,
): Promise<EventSuggestionDto> {
  if (input.categoryId) {
    const category = await db.eventCategory.findUnique({ where: { id: input.categoryId } });
    if (!category) {
      throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Selected event category does not exist.');
    }
  }

  const created = await db.$transaction(async (tx) => {
    const suggestion = await tx.eventSuggestion.create({
      data: {
        submittedById: userId,
        title: input.title,
        organiser: input.organiser,
        description: input.description,
        officialUrl: input.officialUrl,
        registrationUrl: input.registrationUrl,
        eventStartDate: toNullableDate(input.eventStartDate),
        eventEndDate: toNullableDate(input.eventEndDate),
        registrationDeadline: toNullableDate(input.registrationDeadline),
        categoryId: input.categoryId,
        additionalInfo: input.additionalInfo,
        status: 'PENDING',
      },
      include: SUGGESTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'EVENT_SUGGESTION_SUBMITTED',
      entityType: 'EventSuggestion',
      entityId: suggestion.id,
      metadata: { title: suggestion.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return suggestion;
  });

  return toEventSuggestionDto(created, false);
}

export async function listMemberSuggestions(
  db: AppDbClient,
  userId: string,
  query: MemberSuggestionListQuery,
): Promise<SuggestionListResult> {
  const where: Prisma.EventSuggestionWhereInput = {
    submittedById: userId,
    ...(query.status ? { status: query.status } : {}),
  };
  const skip = (query.page - 1) * query.pageSize;

  const [items, totalItems] = await Promise.all([
    db.eventSuggestion.findMany({
      where,
      include: SUGGESTION_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
    db.eventSuggestion.count({ where }),
  ]);

  return {
    items: items.map((item) => toEventSuggestionDto(item, false)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getMemberSuggestionById(
  db: AppDbClient,
  userId: string,
  suggestionId: string,
): Promise<EventSuggestionDto> {
  const suggestion = await db.eventSuggestion.findUnique({
    where: { id: suggestionId },
    include: SUGGESTION_INCLUDE,
  });

  if (!suggestion) {
    throw new HttpError(404, 'SUGGESTION_NOT_FOUND', 'Event suggestion was not found.');
  }

  if (suggestion.submittedById !== userId) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to access another member’s event suggestion.',
    );
  }

  return toEventSuggestionDto(suggestion, false);
}

async function getSuggestionCounts(db: AppDbClient): Promise<EventSuggestionCounts> {
  const [pending, approved, rejected] = await Promise.all([
    db.eventSuggestion.count({ where: { status: 'PENDING' } }),
    db.eventSuggestion.count({ where: { status: 'APPROVED' } }),
    db.eventSuggestion.count({ where: { status: 'REJECTED' } }),
  ]);

  return {
    total: pending + approved + rejected,
    PENDING: pending,
    APPROVED: approved,
    REJECTED: rejected,
  };
}

export async function listAdminSuggestions(
  db: AppDbClient,
  query: AdminSuggestionListQuery,
): Promise<AdminSuggestionListResult> {
  const where: Prisma.EventSuggestionWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { organiser: { contains: query.search, mode: 'insensitive' } },
            { submittedBy: { name: { contains: query.search, mode: 'insensitive' } } },
            { submittedBy: { email: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const skip = (query.page - 1) * query.pageSize;

  const [items, totalItems, counts] = await Promise.all([
    db.eventSuggestion.findMany({
      where,
      include: SUGGESTION_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
    db.eventSuggestion.count({ where }),
    getSuggestionCounts(db),
  ]);

  return {
    items: items.map((item) => toEventSuggestionDto(item, true)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
    counts,
  };
}

export async function getAdminSuggestionById(
  db: AppDbClient,
  suggestionId: string,
): Promise<EventSuggestionDto> {
  const suggestion = await db.eventSuggestion.findUnique({
    where: { id: suggestionId },
    include: SUGGESTION_INCLUDE,
  });

  if (!suggestion) {
    throw new HttpError(404, 'SUGGESTION_NOT_FOUND', 'Event suggestion was not found.');
  }

  return toEventSuggestionDto(suggestion, true);
}

export async function updateAdminSuggestion(
  db: AppDbClient,
  adminUserId: string,
  suggestionId: string,
  input: AdminUpdateEventSuggestionInput,
  meta: RequestMeta,
): Promise<EventSuggestionDto> {
  const existing = await db.eventSuggestion.findUnique({ where: { id: suggestionId } });
  if (!existing) {
    throw new HttpError(404, 'SUGGESTION_NOT_FOUND', 'Event suggestion was not found.');
  }

  if (existing.status !== 'PENDING') {
    throw new HttpError(
      409,
      'SUGGESTION_ALREADY_REVIEWED',
      'Only pending event suggestions can be edited.',
    );
  }

  if (input.categoryId) {
    const category = await db.eventCategory.findUnique({ where: { id: input.categoryId } });
    if (!category) {
      throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Selected event category does not exist.');
    }
  }

  const updated = await db.$transaction(async (tx) => {
    const suggestion = await tx.eventSuggestion.update({
      where: { id: suggestionId },
      data: {
        title: input.title,
        organiser: input.organiser,
        description: input.description,
        officialUrl: input.officialUrl,
        registrationUrl: input.registrationUrl,
        eventStartDate: toNullableDate(input.eventStartDate),
        eventEndDate: toNullableDate(input.eventEndDate),
        registrationDeadline: toNullableDate(input.registrationDeadline),
        categoryId: input.categoryId,
        additionalInfo: input.additionalInfo,
      },
      include: SUGGESTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.submittedById,
      action: 'EVENT_SUGGESTION_UPDATED',
      entityType: 'EventSuggestion',
      entityId: suggestion.id,
      metadata: { title: suggestion.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return suggestion;
  });

  return toEventSuggestionDto(updated, true);
}

export async function approveAdminSuggestion(
  db: AppDbClient,
  adminUserId: string,
  suggestionId: string,
  input: AdminApproveSuggestionInput,
  meta: RequestMeta,
): Promise<ApproveSuggestionResult> {
  const existing = await db.eventSuggestion.findUnique({ where: { id: suggestionId } });
  if (!existing) {
    throw new HttpError(404, 'SUGGESTION_NOT_FOUND', 'Event suggestion was not found.');
  }

  if (existing.status !== 'PENDING') {
    throw new HttpError(
      409,
      'SUGGESTION_ALREADY_REVIEWED',
      'This event suggestion has already been reviewed.',
    );
  }

  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({ orderBy: [{ sortOrder: 'asc' }] });
  const fallbackCategory =
    categories.find((c) => c.slug === 'other-technical-events') ?? categories[0];

  const resolvedCategoryId = input.categoryId ?? existing.categoryId ?? fallbackCategory?.id;
  if (!resolvedCategoryId) {
    throw new HttpError(
      400,
      'CATEGORY_REQUIRED',
      'No event category is available for draft creation.',
    );
  }

  const category = await db.eventCategory.findUnique({ where: { id: resolvedCategoryId } });
  if (!category) {
    throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Selected event category does not exist.');
  }

  const title = input.title ?? existing.title;
  const organiser = input.organiser ?? existing.organiser ?? 'To be confirmed';
  const shortDescription =
    input.shortDescription ?? buildDefaultShortDescription(title, existing.description);
  const description =
    input.description ??
    buildDefaultDescription(title, existing.description, existing.additionalInfo);

  const registrationStartDate =
    input.registrationStartDate !== undefined ? toNullableDate(input.registrationStartDate) : null;
  const registrationDeadline =
    input.registrationDeadline !== undefined
      ? toNullableDate(input.registrationDeadline)
      : existing.registrationDeadline;
  const eventStartDate =
    input.eventStartDate !== undefined
      ? toNullableDate(input.eventStartDate)
      : existing.eventStartDate;
  const eventEndDate =
    input.eventEndDate !== undefined ? toNullableDate(input.eventEndDate) : existing.eventEndDate;
  const submissionDeadline =
    input.submissionDeadline !== undefined ? toNullableDate(input.submissionDeadline) : null;

  if (
    registrationStartDate &&
    registrationDeadline &&
    registrationDeadline < registrationStartDate
  ) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Registration deadline cannot be earlier than registration start date.',
    );
  }

  if (eventStartDate && eventEndDate && eventEndDate < eventStartDate) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Event end date cannot be earlier than event start date.',
    );
  }

  const slug = await resolveEventSlug(db, input.slug, title);
  const now = new Date();

  const { event, suggestion } = await db.$transaction(async (tx) => {
    // Approved suggestions must strictly become unpublished DRAFT events.
    const createdEvent = await tx.event.create({
      data: {
        title,
        slug,
        shortDescription,
        description,
        organiser,
        categoryId: resolvedCategoryId,
        eligibleYears: input.eligibleYears ?? [],
        eligibleDepartments: input.eligibleDepartments ?? [],
        eligibilityDescription: input.eligibilityDescription ?? null,
        difficultyLevel: input.difficultyLevel ?? null,
        participationType: input.participationType ?? 'INDIVIDUAL',
        minimumTeamSize: input.minimumTeamSize ?? null,
        maximumTeamSize: input.maximumTeamSize ?? null,
        registrationStartDate,
        registrationDeadline,
        eventStartDate,
        eventEndDate,
        submissionDeadline,
        registrationUrl:
          input.registrationUrl !== undefined ? input.registrationUrl : existing.registrationUrl,
        officialRegistrationUrl:
          input.registrationUrl !== undefined ? input.registrationUrl : existing.registrationUrl,
        registrationFee: input.registrationFee ?? null,
        registrationInstructions: input.registrationInstructions ?? null,
        mode: input.mode ?? 'ONLINE',
        venue: input.venue ?? null,
        prizeInformation: input.prizeInformation ?? null,
        certificateAvailable: input.certificateAvailable ?? null,
        officialWebsite:
          input.officialWebsite !== undefined ? input.officialWebsite : existing.officialUrl,
        status: 'DRAFT',
        featured: false,
        createdById: adminUserId,
        publishedAt: null,
        archivedAt: null,
      },
      include: EVENT_INCLUDE,
    });

    const updatedSuggestion = await tx.eventSuggestion.update({
      where: { id: suggestionId },
      data: {
        status: 'APPROVED',
        reviewedById: adminUserId,
        reviewedAt: now,
        approvedEventId: createdEvent.id,
        adminReason: input.adminReason ?? null,
      },
      include: SUGGESTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.submittedById,
      action: 'EVENT_SUGGESTION_APPROVED',
      entityType: 'EventSuggestion',
      entityId: updatedSuggestion.id,
      metadata: {
        approvedEventId: createdEvent.id,
        draftStatus: createdEvent.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotificationSafe(tx, {
      userId: existing.submittedById,
      type: 'SUGGESTION_APPROVED',
      title: `Suggestion approved: ${updatedSuggestion.title}`,
      message: `Your event suggestion "${updatedSuggestion.title}" was approved and saved as a draft for publishing.`,
      entityType: 'EventSuggestion',
      entityId: updatedSuggestion.id,
      actionUrl: '/suggestions',
      dedupeKey: `suggestion-decision:${updatedSuggestion.id}:APPROVED`,
    });

    return { event: createdEvent, suggestion: updatedSuggestion };
  });

  return {
    suggestion: toEventSuggestionDto(suggestion, true),
    event: toEventDto(event),
  };
}

export async function rejectAdminSuggestion(
  db: AppDbClient,
  adminUserId: string,
  suggestionId: string,
  input: AdminRejectSuggestionInput,
  meta: RequestMeta,
): Promise<EventSuggestionDto> {
  const existing = await db.eventSuggestion.findUnique({ where: { id: suggestionId } });
  if (!existing) {
    throw new HttpError(404, 'SUGGESTION_NOT_FOUND', 'Event suggestion was not found.');
  }

  if (existing.status !== 'PENDING') {
    throw new HttpError(
      409,
      'SUGGESTION_ALREADY_REVIEWED',
      'This event suggestion has already been reviewed.',
    );
  }

  const now = new Date();
  const updated = await db.$transaction(async (tx) => {
    const suggestion = await tx.eventSuggestion.update({
      where: { id: suggestionId },
      data: {
        status: 'REJECTED',
        adminReason: input.reason ?? null,
        reviewedById: adminUserId,
        reviewedAt: now,
      },
      include: SUGGESTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: adminUserId,
      targetUserId: existing.submittedById,
      action: 'EVENT_SUGGESTION_REJECTED',
      entityType: 'EventSuggestion',
      entityId: suggestion.id,
      metadata: { reason: input.reason ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotificationSafe(tx, {
      userId: existing.submittedById,
      type: 'SUGGESTION_REJECTED',
      title: `Suggestion reviewed: ${suggestion.title}`,
      message: input.reason
        ? `Your event suggestion "${suggestion.title}" was not approved: ${input.reason}`
        : `Your event suggestion "${suggestion.title}" was declined during admin review.`,
      entityType: 'EventSuggestion',
      entityId: suggestion.id,
      actionUrl: '/suggestions',
      dedupeKey: `suggestion-decision:${suggestion.id}:REJECTED`,
    });

    return suggestion;
  });

  return toEventSuggestionDto(updated, true);
}
