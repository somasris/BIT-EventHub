import type { z } from 'zod';
import type {
  ACCOUNT_CREATION_METHODS,
  ACCOUNT_STATUSES,
  AUTH_ROLES,
  EVENT_STATUSES,
  USER_ROLES,
} from '../constants/index.js';
import type {
  adminCreateMemberSchema,
  adminDecisionReasonSchema,
  adminMemberListQuerySchema,
  adminRoleUpdateSchema,
  adminUpdateMemberSchema,
  apiErrorSchema,
  authUserDtoSchema,
  changePasswordSchema,
  databaseHealthStatusSchema,
  forgotPasswordSchema,
  healthPayloadSchema,
  healthResponseSchema,
  loginSchema,
  memberProfileDtoSchema,
  paginationMetaSchema,
  paginationQuerySchema,
  registerSchema,
  resetPasswordSchema,
  updateMyProfileSchema,
} from '../schemas/index.js';

export type UserRole = (typeof USER_ROLES)[number];
export type AuthRole = (typeof AUTH_ROLES)[number];
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export type AccountCreationMethod = (typeof ACCOUNT_CREATION_METHODS)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];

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
