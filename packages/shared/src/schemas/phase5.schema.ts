import { z } from 'zod';
import {
  NOTIFICATION_TYPES,
  PARTICIPATION_STATUSES,
  TEAM_JOIN_REQUEST_STATUSES,
  TEAM_MEMBER_ROLES,
  TEAM_STATUSES,
} from '../constants/index.js';
import { paginationQuerySchema } from './api.schema.js';
import { emailSchema } from './auth.schema.js';

export const notificationTypeSchema = z.enum(NOTIFICATION_TYPES);
export const teamStatusSchema = z.enum(TEAM_STATUSES);
export const teamMemberRoleSchema = z.enum(TEAM_MEMBER_ROLES);
export const teamJoinRequestStatusSchema = z.enum(TEAM_JOIN_REQUEST_STATUSES);
export const participationStatusSchema = z.enum(PARTICIPATION_STATUSES);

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

const skillListSchema = z
  .array(z.string().trim().min(1, 'Skill cannot be empty.').max(40, 'Skill is too long.'))
  .max(15, 'Maximum of 15 skills allowed.');

// Notifications
export const notificationListQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? false : val === 'true')),
});

// Teams
export const createTeamSchema = z.strictObject({
  eventId: z.string().trim().min(1, 'Please select an event.'),
  name: z
    .string()
    .trim()
    .min(3, 'Team name must be at least 3 characters.')
    .max(100, 'Team name cannot exceed 100 characters.'),
  description: z
    .string()
    .trim()
    .min(10, 'Team description must be at least 10 characters.')
    .max(1500, 'Team description cannot exceed 1500 characters.'),
  requiredSkills: skillListSchema.default([]),
  maxMembers: z.coerce
    .number()
    .int('Team capacity must be a whole number.')
    .min(2, 'Team size must be at least 2 members.')
    .max(20, 'Team size cannot exceed 20 members.'),
  collaborationNote: optionalNullableString(1000),
});

export const updateTeamSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(3, 'Team name must be at least 3 characters.')
    .max(100, 'Team name cannot exceed 100 characters.')
    .optional(),
  description: z
    .string()
    .trim()
    .min(10, 'Team description must be at least 10 characters.')
    .max(1500, 'Team description cannot exceed 1500 characters.')
    .optional(),
  requiredSkills: skillListSchema.optional(),
  maxMembers: z.coerce
    .number()
    .int('Team capacity must be a whole number.')
    .min(2, 'Team size must be at least 2 members.')
    .max(20, 'Team size cannot exceed 20 members.')
    .optional(),
  collaborationNote: optionalNullableString(1000),
  status: z.enum(['OPEN', 'CLOSED']).optional(),
});

export const teamDiscoverQuerySchema = paginationQuerySchema.extend({
  eventId: z.string().trim().optional(),
  skill: z.string().trim().max(40).optional(),
  status: z.enum(['OPEN', 'CLOSED']).optional(),
  hasOpenPositions: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  search: z.string().trim().max(120).optional(),
});

export const createJoinRequestSchema = z.strictObject({
  message: optionalNullableString(600),
});

export const rejectJoinRequestSchema = z.strictObject({
  reason: optionalNullableString(300),
});

export const transferLeadershipSchema = z.strictObject({
  newLeaderUserId: z.string().trim().min(1, 'Select a team member to transfer leadership to.'),
});

export const inviteTeamMemberSchema = z.strictObject({
  email: emailSchema,
});

// Participation
export const createParticipationSchema = z
  .strictObject({
    eventId: z.string().trim().min(1, 'Please select an event.'),
    participationType: z.enum(['INDIVIDUAL', 'TEAM']).default('INDIVIDUAL'),
    teamId: optionalNullableString(100),
    status: participationStatusSchema.default('INTERESTED'),
    registeredAt: optionalIsoDateSchema,
    participatedAt: optionalIsoDateSchema,
    outcome: optionalNullableString(200),
    notes: optionalNullableString(2000),
    proofReference: optionalNullableString(500),
  })
  .superRefine((data, ctx) => {
    if (data.participationType === 'INDIVIDUAL' && data.teamId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['teamId'],
        message: 'Individual participation records cannot be linked to a team.',
      });
    }
  });

export const updateParticipationSchema = z
  .strictObject({
    participationType: z.enum(['INDIVIDUAL', 'TEAM']).optional(),
    teamId: optionalNullableString(100),
    status: participationStatusSchema.optional(),
    registeredAt: optionalIsoDateSchema,
    participatedAt: optionalIsoDateSchema,
    outcome: optionalNullableString(200),
    notes: optionalNullableString(2000),
    proofReference: optionalNullableString(500),
  })
  .superRefine((data, ctx) => {
    if (data.participationType === 'INDIVIDUAL' && data.teamId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['teamId'],
        message: 'Individual participation records cannot be linked to a team.',
      });
    }
  });

export const memberParticipationListQuerySchema = paginationQuerySchema.extend({
  status: participationStatusSchema.optional(),
  categoryId: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
});

export const adminParticipationListQuerySchema = paginationQuerySchema.extend({
  eventId: z.string().trim().optional(),
  userId: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  status: participationStatusSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const adminCorrectParticipationSchema = z.strictObject({
  status: participationStatusSchema.optional(),
  outcome: optionalNullableString(200),
  proofReference: optionalNullableString(500),
  correctionReason: z
    .string()
    .trim()
    .min(5, 'Please provide a brief audit reason (at least 5 characters).')
    .max(300, 'Correction reason cannot exceed 300 characters.'),
});
