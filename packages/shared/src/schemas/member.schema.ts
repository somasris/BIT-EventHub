import { z } from 'zod';
import { paginationQuerySchema } from './api.schema.js';
import {
  accountCreationMethodSchema,
  accountStatusSchema,
  authRoleSchema,
  emailSchema,
} from './auth.schema.js';

const profileTagListSchema = z
  .array(z.string().trim().min(1, 'Tag cannot be empty.').max(40, 'Tag is too long.'))
  .max(20, 'Maximum of 20 items allowed.');

export const memberProfileDtoSchema = z.object({
  id: z.string(),
  department: z.string(),
  yearOfStudy: z.number().int(),
  bio: z.string().nullable(),
  skills: z.array(z.string()),
  interests: z.array(z.string()),
  updatedAt: z.string(),
});

export const authUserDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: authRoleSchema,
  status: accountStatusSchema,
  createdVia: accountCreationMethodSchema,
  mustChangePassword: z.boolean(),
  approvedAt: z.string().nullable(),
  rejectedReason: z.string().nullable(),
  suspendedReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  profile: memberProfileDtoSchema.nullable(),
});

export const updateMyProfileSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name cannot exceed 100 characters.'),
  department: z
    .string()
    .trim()
    .min(2, 'Department must be at least 2 characters.')
    .max(100, 'Department cannot exceed 100 characters.'),
  yearOfStudy: z.coerce
    .number()
    .int('Year of study must be a whole number.')
    .min(1, 'Year of study must be between 1 and 5.')
    .max(5, 'Year of study must be between 1 and 5.'),
  bio: z.string().trim().max(500, 'Bio cannot exceed 500 characters.').nullable().optional(),
  skills: profileTagListSchema.default([]),
  interests: profileTagListSchema.default([]),
});

export const adminMemberListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: accountStatusSchema.optional(),
  role: authRoleSchema.optional(),
});

export const adminCreateMemberSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name cannot exceed 100 characters.'),
  email: emailSchema,
  department: z
    .string()
    .trim()
    .min(2, 'Department must be at least 2 characters.')
    .max(100, 'Department cannot exceed 100 characters.'),
  yearOfStudy: z.coerce
    .number()
    .int('Year of study must be a whole number.')
    .min(1, 'Year of study must be between 1 and 5.')
    .max(5, 'Year of study must be between 1 and 5.'),
  bio: z.string().trim().max(500).optional().default(''),
  skills: profileTagListSchema.default([]),
  interests: profileTagListSchema.default([]),
  role: authRoleSchema.default('MEMBER'),
  activateImmediately: z.boolean().default(true),
  credentialMode: z
    .enum(['TEMPORARY_PASSWORD', 'PASSWORD_SETUP_LINK'])
    .default('TEMPORARY_PASSWORD'),
});

export const adminUpdateMemberSchema = updateMyProfileSchema;

export const adminDecisionReasonSchema = z.strictObject({
  reason: z.string().trim().max(300, 'Reason cannot exceed 300 characters.').optional(),
});

export const adminRoleUpdateSchema = z.strictObject({
  role: authRoleSchema,
});
