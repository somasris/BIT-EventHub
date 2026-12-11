import { z } from 'zod';
import {
  DIFFICULTY_LEVELS,
  EVENT_MODES,
  EVENT_STATUSES,
  PARTICIPATION_TYPES,
} from '../constants/index.js';
import { paginationQuerySchema } from './api.schema.js';

export const eventStatusSchema = z.enum(EVENT_STATUSES);
export const participationTypeSchema = z.enum(PARTICIPATION_TYPES);
export const eventModeSchema = z.enum(EVENT_MODES);
export const difficultyLevelSchema = z.enum(DIFFICULTY_LEVELS);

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

export const eventCategoryDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number().int(),
  eventCount: z.number().int().nonnegative().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const createEventCategorySchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters.')
    .max(80, 'Category name cannot exceed 80 characters.'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case.')
    .max(90)
    .optional(),
  description: optionalNullableString(300),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
});

export const updateEventCategorySchema = createEventCategorySchema.partial();

export const eventDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  shortDescription: z.string(),
  description: z.string(),
  organiser: z.string(),
  categoryId: z.string(),
  category: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
  }),
  eligibleYears: z.array(z.number().int()),
  eligibleDepartments: z.array(z.string()),
  eligibilityDescription: z.string().nullable(),
  difficultyLevel: difficultyLevelSchema.nullable(),
  participationType: participationTypeSchema,
  minimumTeamSize: z.number().int().nullable(),
  maximumTeamSize: z.number().int().nullable(),
  registrationStartDate: z.string().nullable(),
  registrationDeadline: z.string().nullable(),
  eventStartDate: z.string().nullable(),
  eventEndDate: z.string().nullable(),
  submissionDeadline: z.string().nullable(),
  registrationUrl: z.string().nullable(),
  registrationFee: z.string().nullable(),
  registrationInstructions: z.string().nullable(),
  mode: eventModeSchema,
  venue: z.string().nullable(),
  prizeInformation: z.string().nullable(),
  certificateAvailable: z.boolean().nullable(),
  officialWebsite: z.string().nullable(),
  status: eventStatusSchema,
  featured: z.boolean(),
  createdById: z.string().nullable(),
  createdBy: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  archivedAt: z.string().nullable(),
});

export const eventBaseObjectSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(3, 'Event title must be at least 3 characters.')
    .max(180, 'Event title cannot exceed 180 characters.'),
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
    .max(400, 'Short description cannot exceed 400 characters.'),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters.')
    .max(10000, 'Description cannot exceed 10000 characters.'),
  organiser: z
    .string()
    .trim()
    .min(2, 'Organiser must be at least 2 characters.')
    .max(160, 'Organiser cannot exceed 160 characters.'),
  categoryId: z.string().trim().min(1, 'Please select a category.'),

  eligibleYears: z.array(z.coerce.number().int().min(1).max(5)).max(5).default([]),
  eligibleDepartments: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  eligibilityDescription: optionalNullableString(600),
  difficultyLevel: z
    .union([difficultyLevelSchema, z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),

  participationType: participationTypeSchema.default('INDIVIDUAL'),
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

  mode: eventModeSchema.default('ONLINE'),
  venue: optionalNullableString(250),
  prizeInformation: optionalNullableString(600),
  certificateAvailable: z.boolean().nullable().optional().default(null),
  officialWebsite: optionalHttpUrlSchema,

  featured: z.boolean().optional().default(false),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional().default('DRAFT'),
});

export function validateEventCrossFields(
  data: z.infer<typeof eventBaseObjectSchema>,
  ctx: z.RefinementCtx,
): void {
  if (
    data.minimumTeamSize !== null &&
    data.maximumTeamSize !== null &&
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
}

export const createEventSchema = eventBaseObjectSchema.superRefine(validateEventCrossFields);

export const updateEventSchema = eventBaseObjectSchema
  .omit({ status: true })
  .superRefine((data, ctx) => validateEventCrossFields({ ...data, status: 'DRAFT' }, ctx));

export const publicEventTimelineSchema = z.enum([
  'ALL',
  'UPCOMING',
  'CLOSING_SOON',
  'RECENTLY_PUBLISHED',
]);

export const publicEventSortBySchema = z.enum([
  'registrationDeadline',
  'eventStartDate',
  'publishedAt',
  'createdAt',
]);

export const publicEventListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(90).optional(),
  mode: eventModeSchema.optional(),
  difficulty: difficultyLevelSchema.optional(),
  eligibleYear: z.coerce.number().int().min(1).max(5).optional(),
  participationType: participationTypeSchema.optional(),
  timeline: publicEventTimelineSchema.default('ALL'),
  sortBy: publicEventSortBySchema.default('registrationDeadline'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const adminEventSortBySchema = z.enum([
  'createdAt',
  'registrationDeadline',
  'eventStartDate',
  'title',
]);

export const adminEventListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  categoryId: z.string().trim().optional(),
  status: eventStatusSchema.optional(),
  featured: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  sortBy: adminEventSortBySchema.default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
