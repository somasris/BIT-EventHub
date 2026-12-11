import type { z } from 'zod';
import type {
  ACCOUNT_CREATION_METHODS,
  ACCOUNT_STATUSES,
  AUTH_ROLES,
  DIFFICULTY_LEVELS,
  EVENT_MODES,
  EVENT_STATUSES,
  PARTICIPATION_TYPES,
  USER_ROLES,
} from '../constants/index.js';
import type {
  adminCreateMemberSchema,
  adminDecisionReasonSchema,
  adminEventListQuerySchema,
  adminMemberListQuerySchema,
  adminRoleUpdateSchema,
  adminUpdateMemberSchema,
  apiErrorSchema,
  authUserDtoSchema,
  changePasswordSchema,
  createEventCategorySchema,
  createEventSchema,
  databaseHealthStatusSchema,
  eventCategoryDtoSchema,
  eventDtoSchema,
  forgotPasswordSchema,
  healthPayloadSchema,
  healthResponseSchema,
  loginSchema,
  memberProfileDtoSchema,
  paginationMetaSchema,
  paginationQuerySchema,
  publicEventListQuerySchema,
  registerSchema,
  resetPasswordSchema,
  updateEventCategorySchema,
  updateEventSchema,
  updateMyProfileSchema,
} from '../schemas/index.js';

export type UserRole = (typeof USER_ROLES)[number];
export type AuthRole = (typeof AUTH_ROLES)[number];
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export type AccountCreationMethod = (typeof ACCOUNT_CREATION_METHODS)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type ParticipationType = (typeof PARTICIPATION_TYPES)[number];
export type EventMode = (typeof EVENT_MODES)[number];
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;
export type DatabaseHealthStatus = z.infer<typeof databaseHealthStatusSchema>;
export type HealthPayload = z.infer<typeof healthPayloadSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export type MemberProfileDto = z.infer<typeof memberProfileDtoSchema>;
export type AuthUserDto = z.infer<typeof authUserDtoSchema>;
export type UpdateMyProfileInput = z.infer<typeof updateMyProfileSchema>;
export type AdminMemberListQuery = z.infer<typeof adminMemberListQuerySchema>;
export type AdminCreateMemberInput = z.infer<typeof adminCreateMemberSchema>;
export type AdminUpdateMemberInput = z.infer<typeof adminUpdateMemberSchema>;
export type AdminDecisionReasonInput = z.infer<typeof adminDecisionReasonSchema>;
export type AdminRoleUpdateInput = z.infer<typeof adminRoleUpdateSchema>;

export type EventCategoryDto = z.infer<typeof eventCategoryDtoSchema>;
export type CreateEventCategoryInput = z.infer<typeof createEventCategorySchema>;
export type UpdateEventCategoryInput = z.infer<typeof updateEventCategorySchema>;
export type EventDto = z.infer<typeof eventDtoSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type PublicEventListQuery = z.infer<typeof publicEventListQuerySchema>;
export type AdminEventListQuery = z.infer<typeof adminEventListQuerySchema>;

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;
    requestId?: string;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}
