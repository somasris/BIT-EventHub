import { z } from 'zod';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  CONTENT_VISIBILITIES,
  EXPERIENCE_MODERATION_STATUSES,
  EXPERIENCE_STATUSES,
  MAX_EXPERIENCE_IMAGES,
} from '../constants/index.js';
import { paginationQuerySchema } from './api.schema.js';

export const achievementCategorySchema = z.enum(ACHIEVEMENT_CATEGORIES);
export const achievementLevelSchema = z.enum(ACHIEVEMENT_LEVELS);
export const contentVisibilitySchema = z.enum(CONTENT_VISIBILITIES);
export const experienceStatusSchema = z.enum(EXPERIENCE_STATUSES);
export const experienceModerationStatusSchema = z.enum(EXPERIENCE_MODERATION_STATUSES);

const optionalNullableString = (max: number) =>
  z
    .union([z.string().trim().max(max, `Cannot exceed ${max} characters.`), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val));

const patchNullableString = (max: number) =>
  z
    .union([z.string().trim().max(max, `Cannot exceed ${max} characters.`), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      return val === '' ? null : val;
    });

const requiredIsoDateSchema = z
  .string()
  .trim()
  .min(1, 'Date is required.')
  .transform((val, ctx) => {
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date format.',
      });
      return z.NEVER;
    }
    return parsed.toISOString();
  });

const optionalDateBoundarySchema = z
  .union([z.string().trim(), z.literal('')])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === '') {
      return undefined;
    }
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date format.',
      });
      return z.NEVER;
    }
    return parsed.toISOString();
  });

// Achievements
export const createAchievementSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(180, 'Title cannot exceed 180 characters.'),
  description: optionalNullableString(3000),
  category: achievementCategorySchema,
  eventName: z
    .string()
    .trim()
    .min(2, 'Event or certification name must be at least 2 characters.')
    .max(180, 'Event name cannot exceed 180 characters.'),
  organizer: optionalNullableString(160),
  achievementDate: requiredIsoDateSchema,
  level: achievementLevelSchema,
  visibility: contentVisibilitySchema.default('MEMBER'),
  eventId: optionalNullableString(100),
  proofFileId: optionalNullableString(100),
  proofReference: optionalNullableString(500),
});

export const updateAchievementSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(180, 'Title cannot exceed 180 characters.')
    .optional(),
  description: patchNullableString(3000),
  category: achievementCategorySchema.optional(),
  eventName: z
    .string()
    .trim()
    .min(2, 'Event or certification name must be at least 2 characters.')
    .max(180, 'Event name cannot exceed 180 characters.')
    .optional(),
  organizer: patchNullableString(160),
  achievementDate: requiredIsoDateSchema.optional(),
  level: achievementLevelSchema.optional(),
  visibility: contentVisibilitySchema.optional(),
  eventId: patchNullableString(100),
  proofFileId: patchNullableString(100),
  proofReference: patchNullableString(500),
});

export const memberAchievementListQuerySchema = paginationQuerySchema.extend({
  category: achievementCategorySchema.optional(),
  level: achievementLevelSchema.optional(),
  visibility: contentVisibilitySchema.optional(),
  search: z.string().trim().max(120).optional(),
});

// Experiences
const experienceImageIdsSchema = z
  .array(z.string().trim().min(1, 'Invalid image ID.'))
  .max(MAX_EXPERIENCE_IMAGES, `At most ${MAX_EXPERIENCE_IMAGES} images can be attached.`);

export const createExperienceSchema = z
  .strictObject({
    eventId: optionalNullableString(100),
    eventTitle: optionalNullableString(180),
    participationId: optionalNullableString(100),
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters.')
      .max(180, 'Title cannot exceed 180 characters.'),
    description: z
      .string()
      .trim()
      .min(20, 'Experience description must be at least 20 characters.')
      .max(6000, 'Experience description cannot exceed 6000 characters.'),
    whatLearned: optionalNullableString(3000),
    challengesFaced: optionalNullableString(3000),
    tipsForParticipants: optionalNullableString(3000),
    status: experienceStatusSchema.default('DRAFT'),
    imageFileIds: experienceImageIdsSchema.default([]),
  })
  .superRefine((data, ctx) => {
    if (!data.eventId && !data.eventTitle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['eventId'],
        message: 'Select a BIT Event Hub event or enter an event title.',
      });
    }
  });

export const updateExperienceSchema = z.strictObject({
  eventId: patchNullableString(100),
  eventTitle: patchNullableString(180),
  participationId: patchNullableString(100),
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(180, 'Title cannot exceed 180 characters.')
    .optional(),
  description: z
    .string()
    .trim()
    .min(20, 'Experience description must be at least 20 characters.')
    .max(6000, 'Experience description cannot exceed 6000 characters.')
    .optional(),
  whatLearned: patchNullableString(3000),
  challengesFaced: patchNullableString(3000),
  tipsForParticipants: patchNullableString(3000),
  status: experienceStatusSchema.optional(),
  imageFileIds: experienceImageIdsSchema.optional(),
});

export const publicExperienceListQuerySchema = paginationQuerySchema.extend({
  eventId: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
});

export const memberExperienceListQuerySchema = paginationQuerySchema.extend({
  status: experienceStatusSchema.optional(),
  moderationStatus: experienceModerationStatusSchema.optional(),
  eventId: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
});

export const adminExperienceListQuerySchema = paginationQuerySchema.extend({
  status: experienceStatusSchema.optional(),
  moderationStatus: experienceModerationStatusSchema.optional(),
  eventId: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
});

export const adminApproveOrRejectExperienceSchema = z.strictObject({
  note: optionalNullableString(600),
});

export const adminRemoveExperienceSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(3, 'Provide a moderation reason when removing content.')
    .max(600, 'Reason cannot exceed 600 characters.'),
});

// Admin Analytics
export const adminAnalyticsQuerySchema = z
  .object({
    from: optionalDateBoundarySchema,
    to: optionalDateBoundarySchema,
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && new Date(data.to) < new Date(data.from)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'End date cannot be earlier than start date.',
      });
    }
  });
