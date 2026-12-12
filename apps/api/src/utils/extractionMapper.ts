import type {
  EventExtractionDto,
  EventSourceDto,
  ExtractedEventData,
  ExtractionFieldEvidence,
  RowValidationError,
  UncertainField,
} from '@bit-event-hub/shared';
import type { Event, EventExtraction, EventSource } from '../generated/prisma/client.js';

export type ExtractionWithRelations = EventExtraction & {
  source: EventSource;
  draftEvent: Pick<Event, 'id' | 'title' | 'slug' | 'status'> | null;
};

const TRACKED_EXTRACTION_FIELDS: Array<keyof ExtractedEventData> = [
  'title',
  'shortDescription',
  'description',
  'organiser',
  'categoryId',
  'eligibleYears',
  'eligibleDepartments',
  'eligibilityDescription',
  'difficultyLevel',
  'participationType',
  'minimumTeamSize',
  'maximumTeamSize',
  'registrationStartDate',
  'registrationDeadline',
  'eventStartDate',
  'eventEndDate',
  'submissionDeadline',
  'resultAnnouncementDate',
  'officialRegistrationUrl',
  'collegeProofSubmissionUrl',
  'registrationUrl',
  'registrationFee',
  'registrationInstructions',
  'mode',
  'venue',
  'prizeInformation',
  'certificateAvailable',
  'officialWebsite',
  'contactInformation',
  'rounds',
  'scheduleRows',
];

export function summarizeExtractedFields(data: ExtractedEventData): {
  identifiedFields: string[];
  missingFields: string[];
} {
  const identifiedFields: string[] = [];
  const missingFields: string[] = [];

  for (const field of TRACKED_EXTRACTION_FIELDS) {
    const val = data[field];
    const hasValue = Array.isArray(val)
      ? val.length > 0
      : val !== null && val !== undefined && val !== '';
    if (hasValue) {
      identifiedFields.push(field);
    } else {
      missingFields.push(field);
    }
  }

  return { identifiedFields, missingFields };
}

export function resolveCategoryForExtraction(
  data: ExtractedEventData,
  categories: Array<{ id: string; name: string; slug: string }>,
): ExtractedEventData {
  if (data.categoryId && categories.some((c) => c.id === data.categoryId)) {
    return data;
  }

  if (data.suggestedCategory) {
    const needle = data.suggestedCategory.trim().toLowerCase();
    const matched = categories.find(
      (c) =>
        c.name.toLowerCase() === needle ||
        c.slug.toLowerCase() === needle ||
        c.name.toLowerCase().includes(needle) ||
        needle.includes(c.name.toLowerCase().replace(/s$/, '')),
    );
    if (matched) {
      return { ...data, categoryId: matched.id };
    }
  }

  return data;
}

export function toEventSourceDto(source: EventSource): EventSourceDto {
  return {
    id: source.id,
    sourceType: source.sourceType,
    sourceLabel: source.sourceLabel ?? null,
    originalFilename: source.originalFilename ?? null,
    submittedUrl: source.submittedUrl ?? null,
    mimeType: source.mimeType ?? null,
    rawTextPreview: source.rawTextPreview ?? null,
    rowErrors: Array.isArray(source.rowErrors)
      ? (source.rowErrors as unknown as RowValidationError[])
      : [],
    submittedById: source.submittedById ?? null,
    createdAt: source.createdAt.toISOString(),
  };
}

export function toEventExtractionDto(record: ExtractionWithRelations): EventExtractionDto {
  const rawExtracted = (record.extractedData as unknown as ExtractedEventData | null) ?? null;
  const extractedData = rawExtracted
    ? {
        ...rawExtracted,
        resultAnnouncementDate: rawExtracted.resultAnnouncementDate ?? null,
        officialRegistrationUrl:
          rawExtracted.officialRegistrationUrl ?? rawExtracted.registrationUrl ?? null,
        collegeProofSubmissionUrl: rawExtracted.collegeProofSubmissionUrl ?? null,
        rounds: Array.isArray(rawExtracted.rounds) ? rawExtracted.rounds : [],
        scheduleRows: Array.isArray(rawExtracted.scheduleRows) ? rawExtracted.scheduleRows : [],
        evidence: Array.isArray(rawExtracted.evidence) ? rawExtracted.evidence : [],
        unmappedItems: Array.isArray(rawExtracted.unmappedItems) ? rawExtracted.unmappedItems : [],
      }
    : null;

  const evidence = Array.isArray(record.evidence)
    ? (record.evidence as unknown as ExtractionFieldEvidence[])
    : (extractedData?.evidence ?? []);

  return {
    id: record.id,
    sourceId: record.sourceId,
    candidateIndex: record.candidateIndex,
    status: record.status,
    providerName: record.providerName ?? null,
    extractedData,
    identifiedFields: record.identifiedFields,
    missingFields: record.missingFields,
    uncertainFields: Array.isArray(record.uncertainFields)
      ? (record.uncertainFields as unknown as UncertainField[])
      : [],
    evidence,
    confidence:
      record.confidence &&
      typeof record.confidence === 'object' &&
      !Array.isArray(record.confidence)
        ? (record.confidence as unknown as Record<string, number>)
        : {},
    notes: record.notes ?? null,
    errorMessage: record.errorMessage ?? null,
    draftEventId: record.draftEventId ?? null,
    draftEvent: record.draftEvent
      ? {
          id: record.draftEvent.id,
          title: record.draftEvent.title,
          slug: record.draftEvent.slug,
          status: record.draftEvent.status,
        }
      : null,
    source: toEventSourceDto(record.source),
    reviewedById: record.reviewedById ?? null,
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
