import type { EventCategoryDto, EventDto, EventRoundDto } from '@bit-event-hub/shared';
import type { Event, EventCategory, EventRound } from '../generated/prisma/client.js';

export type EventWithRelations = Event & {
  category: EventCategory;
  createdBy: { id: string; name: string } | null;
  rounds?: EventRound[];
};

export type CategoryWithCount = EventCategory & {
  _count?: { events: number };
};

export function toEventCategoryDto(category: CategoryWithCount): EventCategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? null,
    sortOrder: category.sortOrder,
    ...(category._count ? { eventCount: category._count.events } : {}),
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export function toEventRoundDto(round: EventRound): EventRoundDto {
  return {
    id: round.id,
    eventId: round.eventId,
    roundOrder: round.roundOrder,
    name: round.name,
    roundType: round.roundType ?? null,
    beginsText: round.beginsText ?? null,
    endsText: round.endsText ?? null,
    roundDate: round.roundDate ? round.roundDate.toISOString() : null,
    roundEndDate: round.roundEndDate ? round.roundEndDate.toISOString() : null,
    submissionDeadline: round.submissionDeadline ? round.submissionDeadline.toISOString() : null,
    description: round.description ?? null,
    sourceExcerpt: round.sourceExcerpt ?? null,
    originalDateText: round.originalDateText ?? null,
    isFinale: round.isFinale,
    createdAt: round.createdAt.toISOString(),
    updatedAt: round.updatedAt.toISOString(),
  };
}

export function toEventDto(event: EventWithRelations): EventDto {
  const officialUrl = event.officialRegistrationUrl ?? event.registrationUrl ?? null;
  const rounds = (event.rounds ?? [])
    .slice()
    .sort((a, b) => a.roundOrder - b.roundOrder)
    .map(toEventRoundDto);

  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    shortDescription: event.shortDescription,
    description: event.description,
    organiser: event.organiser,
    categoryId: event.categoryId,
    category: {
      id: event.category.id,
      name: event.category.name,
      slug: event.category.slug,
    },
    eligibleYears: event.eligibleYears,
    eligibleDepartments: event.eligibleDepartments,
    eligibilityDescription: event.eligibilityDescription ?? null,
    difficultyLevel: event.difficultyLevel ?? null,
    participationType: event.participationType,
    minimumTeamSize: event.minimumTeamSize ?? null,
    maximumTeamSize: event.maximumTeamSize ?? null,
    registrationStartDate: event.registrationStartDate
      ? event.registrationStartDate.toISOString()
      : null,
    registrationDeadline: event.registrationDeadline
      ? event.registrationDeadline.toISOString()
      : null,
    eventStartDate: event.eventStartDate ? event.eventStartDate.toISOString() : null,
    eventEndDate: event.eventEndDate ? event.eventEndDate.toISOString() : null,
    submissionDeadline: event.submissionDeadline ? event.submissionDeadline.toISOString() : null,
    resultAnnouncementDate: event.resultAnnouncementDate
      ? event.resultAnnouncementDate.toISOString()
      : null,
    registrationUrl: event.registrationUrl ?? officialUrl,
    officialRegistrationUrl: officialUrl,
    collegeProofSubmissionUrl: event.collegeProofSubmissionUrl ?? null,
    registrationFee: event.registrationFee ?? null,
    registrationInstructions: event.registrationInstructions ?? null,
    mode: event.mode,
    venue: event.venue ?? null,
    prizeInformation: event.prizeInformation ?? null,
    certificateAvailable: event.certificateAvailable ?? null,
    officialWebsite: event.officialWebsite ?? null,
    rounds,
    status: event.status,
    featured: event.featured,
    createdById: event.createdById ?? null,
    createdBy: event.createdBy ? { id: event.createdBy.id, name: event.createdBy.name } : null,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    publishedAt: event.publishedAt ? event.publishedAt.toISOString() : null,
    archivedAt: event.archivedAt ? event.archivedAt.toISOString() : null,
  };
}
