import { z } from 'zod';
import { EXTRACTION_SOURCE_TYPES, EXTRACTION_STATUSES } from '../constants/index.js';
import { paginationQuerySchema } from './api.schema.js';
import {
  difficultyLevelSchema,
  eventBaseObjectSchema,
  eventModeSchema,
  participationTypeSchema,
  validateEventCrossFields,
} from './event.schema.js';

export const extractionSourceTypeSchema = z.enum(EXTRACTION_SOURCE_TYPES);
export const extractionStatusSchema = z.enum(EXTRACTION_STATUSES);

const nullableHttpUrl = z
  .union([
    z
      .string()
      .trim()
      .url()
      .refine((v) => v.startsWith('http://') || v.startsWith('https://')),
    z.null(),
  ])
  .optional()
  .transform((v) => v ?? null)
  .catch(null);

const nullableIsoDate = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((val) => {
    if (!val) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  })
  .catch(null);

const nullableShortString = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .catch(null);

export const uncertainFieldSchema = z.object({
  field: z.string(),
  reason: z.string(),
});

export const extractionEvidenceStatusSchema = z.enum(['CONFIRMED', 'UNCERTAIN', 'NEEDS_REVIEW']);

export const extractionFieldEvidenceSchema = z.object({
  field: z.string().trim().min(1).max(120),
  extractedValue: nullableShortString(500),
  originalText: nullableShortString(300),
  sourceExcerpt: nullableShortString(1000),
  status: extractionEvidenceStatusSchema.default('CONFIRMED'),
  reason: nullableShortString(400),
});

export const extractedRoundSchema = z.object({
  roundOrder: z.coerce.number().int().min(1).max(50).default(1),
  name: z.string().trim().min(1).max(140),
  roundType: nullableShortString(80),
  beginsText: nullableShortString(120),
  endsText: nullableShortString(120),
  roundDate: nullableIsoDate,
  roundEndDate: nullableIsoDate,
  submissionDeadline: nullableIsoDate,
  description: nullableShortString(2000),
  sourceExcerpt: nullableShortString(1000),
  originalDateText: nullableShortString(200),
  isFinale: z.boolean().optional().default(false),
  needsReview: z.boolean().optional().default(false),
});

export const extractedScheduleRowSchema = z.object({
  order: z.coerce.number().int().min(1).max(100).default(1),
  period: z.string().trim().min(1).max(180),
  beginsText: nullableShortString(120),
  endsText: nullableShortString(120),
  startDate: nullableIsoDate,
  endDate: nullableIsoDate,
  scheduleType: nullableShortString(60),
  sourceExcerpt: nullableShortString(1000),
  needsReview: z.boolean().optional().default(false),
  reviewReason: nullableShortString(300),
});

export const unmappedExtractionItemSchema = z.object({
  kind: z.enum(['DATE', 'URL']),
  rawValue: z.string().trim().max(500),
  sourceExcerpt: nullableShortString(1000),
  reason: z.string().trim().max(400),
});

export const extractedEventDataSchema = z.object({
  title: nullableShortString(180),
  shortDescription: nullableShortString(400),
  description: nullableShortString(10000),
  organiser: nullableShortString(160),
  suggestedCategory: nullableShortString(80),
  categoryId: nullableShortString(64),

  eligibleYears: z.array(z.coerce.number().int().min(1).max(5)).default([]).catch([]),
  eligibleDepartments: z.array(z.string().trim().max(80)).default([]).catch([]),
  eligibilityDescription: nullableShortString(600),
  difficultyLevel: z.union([difficultyLevelSchema, z.null()]).optional().default(null).catch(null),

  participationType: z
    .union([participationTypeSchema, z.null()])
    .optional()
    .default(null)
    .catch(null),
  minimumTeamSize: z
    .union([z.coerce.number().int().min(1).max(50), z.null()])
    .optional()
    .default(null)
    .catch(null),
  maximumTeamSize: z
    .union([z.coerce.number().int().min(1).max(50), z.null()])
    .optional()
    .default(null)
    .catch(null),

  registrationStartDate: nullableIsoDate,
  registrationDeadline: nullableIsoDate,
  eventStartDate: nullableIsoDate,
  eventEndDate: nullableIsoDate,
  submissionDeadline: nullableIsoDate,
  resultAnnouncementDate: nullableIsoDate,

  registrationUrl: nullableHttpUrl,
  officialRegistrationUrl: nullableHttpUrl,
  collegeProofSubmissionUrl: nullableHttpUrl,
  registrationFee: nullableShortString(120),
  registrationInstructions: nullableShortString(2000),

  mode: z.union([eventModeSchema, z.null()]).optional().default(null).catch(null),
  venue: nullableShortString(250),
  prizeInformation: nullableShortString(600),
  certificateAvailable: z.union([z.boolean(), z.null()]).optional().default(null).catch(null),
  officialWebsite: nullableHttpUrl,
  contactInformation: nullableShortString(300),
  rounds: z.array(extractedRoundSchema).default([]).catch([]),
  scheduleRows: z.array(extractedScheduleRowSchema).default([]).catch([]),
  evidence: z.array(extractionFieldEvidenceSchema).default([]).catch([]),
  unmappedItems: z.array(unmappedExtractionItemSchema).default([]).catch([]),
});

const resilientUncertainFieldsSchema = z
  .preprocess((val) => {
    if (!Array.isArray(val)) return [];
    return val.filter(
      (item) =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as { field?: unknown }).field === 'string' &&
        typeof (item as { reason?: unknown }).reason === 'string',
    );
  }, z.array(uncertainFieldSchema))
  .default([])
  .catch([]);

const resilientEvidenceSchema = z
  .preprocess((val) => {
    if (!Array.isArray(val)) return [];
    return val.filter((item) => extractionFieldEvidenceSchema.safeParse(item).success);
  }, z.array(extractionFieldEvidenceSchema))
  .default([])
  .catch([]);

const resilientConfidenceSchema = z
  .preprocess(
    (val) => {
      if (!val || typeof val !== 'object' || Array.isArray(val)) return {};
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(val)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          const normalized = v > 1 && v <= 100 ? v / 100 : v;
          if (normalized >= 0 && normalized <= 1) {
            out[k] = Number(normalized.toFixed(4));
          }
        }
      }
      return out;
    },
    z.record(z.string(), z.number().min(0).max(1)),
  )
  .default({})
  .catch({});

export const aiExtractionCandidateSchema = z.object({
  data: extractedEventDataSchema,
  uncertainFields: resilientUncertainFieldsSchema,
  evidence: resilientEvidenceSchema,
  confidence: resilientConfidenceSchema,
  notes: z.string().nullable().optional().default(null).catch(null),
});

export const aiExtractionResponseSchema = z.object({
  events: z.array(aiExtractionCandidateSchema).min(1).max(25),
});

export const extractTextRequestSchema = z.strictObject({
  rawText: z
    .string()
    .trim()
    .min(20, 'Please paste at least 20 characters of announcement text.')
    .max(50000, 'Pasted text cannot exceed 50,000 characters.'),
  sourceLabel: z.string().trim().max(200).optional(),
});

export const extractUrlRequestSchema = z.strictObject({
  url: z
    .string()
    .trim()
    .url('Please enter a valid URL.')
    .refine(
      (val) => val.startsWith('http://') || val.startsWith('https://'),
      'Only http:// and https:// URLs are supported.',
    )
    .max(500, 'URL cannot exceed 500 characters.'),
});

export const saveExtractionDraftSchema = eventBaseObjectSchema
  .omit({ status: true })
  .extend({
    ignoreDuplicates: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => validateEventCrossFields(data, ctx));

export const extractionHistoryQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  sourceType: extractionSourceTypeSchema.optional(),
  status: extractionStatusSchema.optional(),
});

export const rowValidationErrorSchema = z.object({
  rowNumber: z.number().int().min(1),
  message: z.string(),
});

export const duplicateMatchDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  status: z.string(),
  organiser: z.string(),
  registrationDeadline: z.string().nullable(),
  eventStartDate: z.string().nullable(),
  registrationUrl: z.string().nullable(),
  officialRegistrationUrl: z.string().nullable().optional(),
  matchReasons: z.array(z.string()),
});
