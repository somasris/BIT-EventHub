import type { RegistrationDisplayStatus } from '../types/index.js';

export interface EventDateFields {
  registrationStartDate?: string | Date | null;
  registrationDeadline?: string | Date | null;
  eventStartDate?: string | Date | null;
  eventEndDate?: string | Date | null;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getEventRegistrationStatus(
  event: EventDateFields,
  now: Date = new Date(),
): RegistrationDisplayStatus {
  const regStart = toValidDate(event.registrationStartDate);
  const regDeadline = toValidDate(event.registrationDeadline);
  const eventStart = toValidDate(event.eventStartDate);
  const eventEnd = toValidDate(event.eventEndDate);

  if (regDeadline) {
    if (regDeadline.getTime() < now.getTime()) {
      return 'CLOSED';
    }
    if (regStart && regStart.getTime() > now.getTime()) {
      return 'UPCOMING';
    }
    if (regDeadline.getTime() - now.getTime() <= SEVEN_DAYS_MS) {
      return 'CLOSING_SOON';
    }
    return 'OPEN';
  }

  if (eventEnd && eventEnd.getTime() < now.getTime()) {
    return 'CLOSED';
  }
  if (!eventEnd && eventStart && eventStart.getTime() < now.getTime()) {
    return 'CLOSED';
  }
  if (regStart && regStart.getTime() > now.getTime()) {
    return 'UPCOMING';
  }
  if (regStart || eventStart || eventEnd) {
    return 'OPEN';
  }

  return 'UNSPECIFIED';
}
