import type { EventSuggestionDto, SavedEventDto } from '@bit-event-hub/shared';
import type {
  EventCategory,
  EventStatus,
  EventSuggestion,
  SavedEvent,
} from '../generated/prisma/client.js';
import { type EventWithRelations, toEventDto } from './eventMapper.js';

export type SavedEventWithRelations = SavedEvent & {
  event: EventWithRelations;
};

export type EventSuggestionWithRelations = EventSuggestion & {
  submittedBy: { id: string; name: string; email?: string };
  reviewedBy: { id: string; name: string } | null;
  category: Pick<EventCategory, 'id' | 'name' | 'slug'> | null;
  approvedEvent: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
  } | null;
};

export function toSavedEventDto(saved: SavedEventWithRelations): SavedEventDto {
  return {
    id: saved.id,
    eventId: saved.eventId,
    userId: saved.userId,
    createdAt: saved.createdAt.toISOString(),
    isAvailable: saved.event.status === 'PUBLISHED',
    event: toEventDto(saved.event),
  };
}

export function toEventSuggestionDto(
  suggestion: EventSuggestionWithRelations,
  includeSubmitterEmail = false,
): EventSuggestionDto {
  return {
    id: suggestion.id,
    submittedById: suggestion.submittedById,
    submittedBy: {
      id: suggestion.submittedBy.id,
      name: suggestion.submittedBy.name,
      ...(includeSubmitterEmail && suggestion.submittedBy.email
        ? { email: suggestion.submittedBy.email }
        : {}),
    },
    title: suggestion.title,
    organiser: suggestion.organiser ?? null,
    description: suggestion.description ?? null,
    officialUrl: suggestion.officialUrl ?? null,
    registrationUrl: suggestion.registrationUrl ?? null,
    eventStartDate: suggestion.eventStartDate ? suggestion.eventStartDate.toISOString() : null,
    eventEndDate: suggestion.eventEndDate ? suggestion.eventEndDate.toISOString() : null,
    registrationDeadline: suggestion.registrationDeadline
      ? suggestion.registrationDeadline.toISOString()
      : null,
    categoryId: suggestion.categoryId ?? null,
    category: suggestion.category
      ? {
          id: suggestion.category.id,
          name: suggestion.category.name,
          slug: suggestion.category.slug,
        }
      : null,
    additionalInfo: suggestion.additionalInfo ?? null,
    status: suggestion.status,
    adminReason: suggestion.adminReason ?? null,
    reviewedById: suggestion.reviewedById ?? null,
    reviewedBy: suggestion.reviewedBy
      ? {
          id: suggestion.reviewedBy.id,
          name: suggestion.reviewedBy.name,
        }
      : null,
    reviewedAt: suggestion.reviewedAt ? suggestion.reviewedAt.toISOString() : null,
    approvedEventId: suggestion.approvedEventId ?? null,
    approvedEvent: suggestion.approvedEvent
      ? {
          id: suggestion.approvedEvent.id,
          title: suggestion.approvedEvent.title,
          slug: suggestion.approvedEvent.slug,
          status: suggestion.approvedEvent.status,
        }
      : null,
    createdAt: suggestion.createdAt.toISOString(),
    updatedAt: suggestion.updatedAt.toISOString(),
  };
}
