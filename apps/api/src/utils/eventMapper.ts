import type { EventCategoryDto, EventDto } from '@bit-event-hub/shared';
import type { Event, EventCategory } from '../generated/prisma/client.js';

export type EventWithRelations = Event & {
  category: EventCategory;
  createdBy: { id: string; name: string } | null;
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

export function toEventDto(event: EventWithRelations): EventDto {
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
    registrationUrl: event.registrationUrl ?? null,
    registrationFee: event.registrationFee ?? null,
    registrationInstructions: event.registrationInstructions ?? null,
    mode: event.mode,
    venue: event.venue ?? null,
    prizeInformation: event.prizeInformation ?? null,
    certificateAvailable: event.certificateAvailable ?? null,
    officialWebsite: event.officialWebsite ?? null,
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
