import { z } from 'zod';
import { EVENT_SUGGESTION_STATUSES } from '../constants/index.js';
import { paginationQuerySchema } from './api.schema.js';
import { difficultyLevelSchema, eventModeSchema, participationTypeSchema } from './event.schema.js';

export const eventSuggestionStatusSchema = z.enum(EVENT_SUGGESTION_STATUSES);

const safeHttpUrlSchema = z
  .string()
  .trim()
  .url('Must be a valid URL.')
  .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
    message: 'URL must start with http:// or https://.',
  })
  .max(500, 'URL cannot exceed 500 characters.');

const optionalHttpUrlSchema = z
  .union([safeHttpUrlSchema, z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === '' || val === undefined ? null : val));

const optionalNullableString = (max: number) =>
  z
    .union([z.string().trim().max(max, `Cannot exceed ${max} characters.`), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val));

const optionalIsoDateSchema = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null || val === '') {
      return null;
    }
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date/time format.',
      });
      return z.NEVER;
    }
    return parsed.toISOString();
  });

const optionalTeamSizeSchema = z
  .union([
    z.coerce
      .number()
      .int('Team size must be a whole number.')
      .min(1, 'Team size must be at least 1.')
      .max(50, 'Team size cannot exceed 50.'),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === '' || val === undefined ? null : val));

const suggestionBaseObjectSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(3, 'Event title must be at least 3 characters.')
    .max(180, 'Event title cannot exceed 180 characters.'),
  organiser: optionalNullableString(160),
  description: optionalNullableString(10000),
  officialUrl: optionalHttpUrlSchema,
  registrationUrl: optionalHttpUrlSchema,
  eventStartDate: optionalIsoDateSchema,
  eventEndDate: optionalIsoDateSchema,
  registrationDeadline: optionalIsoDateSchema,
  categoryId: optionalNullableString(100),
  additionalInfo: optionalNullableString(2000),
});

export const createEventSuggestionSchema = suggestionBaseObjectSchema.superRefine((data, ctx) => {
  if (
    data.eventStartDate &&
    data.eventEndDate &&
    new Date(data.eventEndDate) < new Date(data.eventStartDate)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['eventEndDate'],
      message: 'Event end date cannot be earlier than event start date.',
    });
  }
});

export const adminUpdateEventSuggestionSchema = createEventSuggestionSchema;

export const adminApproveSuggestionSchema = z
  .strictObject({
    title: z
      .string()
      .trim()
      .min(3, 'Event title must be at least 3 characters.')
      .max(180, 'Event title cannot exceed 180 characters.')
      .optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Slug must contain lowercase letters, numbers, and hyphens.',
      )
      .max(200)
      .optional(),
    shortDescription: z
      .string()
      .trim()
      .min(10, 'Short description must be at least 10 characters.')
      .max(400, 'Short description cannot exceed 400 characters.')
      .optional(),
    description: z
      .string()
      .trim()
      .min(20, 'Description must be at least 20 characters.')
      .max(10000, 'Description cannot exceed 10000 characters.')
      .optional(),
    organiser: z
      .string()
      .trim()
      .min(2, 'Organiser must be at least 2 characters.')
      .max(160, 'Organiser cannot exceed 160 characters.')
      .optional(),
    categoryId: z.string().trim().min(1, 'Please select a category.').optional(),
    eligibleYears: z.array(z.coerce.number().int().min(1).max(5)).max(5).optional(),
    eligibleDepartments: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    eligibilityDescription: optionalNullableString(600),
    difficultyLevel: z
      .union([difficultyLevelSchema, z.literal(''), z.null()])
      .optional()
      .transform((val) => (val === '' ? null : val)),
    participationType: participationTypeSchema.optional(),
    minimumTeamSize: optionalTeamSizeSchema,
    maximumTeamSize: optionalTeamSizeSchema,
    registrationStartDate: optionalIsoDateSchema,
    registrationDeadline: optionalIsoDateSchema,
    eventStartDate: optionalIsoDateSchema,
    eventEndDate: optionalIsoDateSchema,
    submissionDeadline: optionalIsoDateSchema,
    registrationUrl: optionalHttpUrlSchema,
    registrationFee: optionalNullableString(120),
    registrationInstructions: optionalNullableString(2000),
    mode: eventModeSchema.optional(),
    venue: optionalNullableString(250),
    prizeInformation: optionalNullableString(600),
    certificateAvailable: z.boolean().nullable().optional(),
    officialWebsite: optionalHttpUrlSchema,
    adminReason: optionalNullableString(300),
  })
  .superRefine((data, ctx) => {
    if (
      data.minimumTeamSize !== null &&
      data.minimumTeamSize !== undefined &&
      data.maximumTeamSize !== null &&
      data.maximumTeamSize !== undefined &&
      data.minimumTeamSize > data.maximumTeamSize
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maximumTeamSize'],
        message: 'Maximum team size must be greater than or equal to minimum team size.',
      });
    }

    if (
      data.registrationStartDate &&
      data.registrationDeadline &&
      new Date(data.registrationDeadline) < new Date(data.registrationStartDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationDeadline'],
        message: 'Registration deadline cannot be earlier than registration start date.',
      });
    }

    if (
      data.eventStartDate &&
      data.eventEndDate &&
      new Date(data.eventEndDate) < new Date(data.eventStartDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['eventEndDate'],
        message: 'Event end date cannot be earlier than event start date.',
      });
    }
  });

export const adminRejectSuggestionSchema = z.strictObject({
  reason: z
    .union([z.string().trim().max(300, 'Reason cannot exceed 300 characters.'), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
});

export const memberSuggestionListQuerySchema = paginationQuerySchema.extend({
  status: eventSuggestionStatusSchema.optional(),
});

export const adminSuggestionListQuerySchema = paginationQuerySchema.extend({
  status: eventSuggestionStatusSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const memberCalendarQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});
