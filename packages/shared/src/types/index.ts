import type { z } from 'zod';
import type { ACCOUNT_STATUSES, EVENT_STATUSES, USER_ROLES } from '../constants/index.js';
import type {
  apiErrorSchema,
  databaseHealthStatusSchema,
  healthPayloadSchema,
  healthResponseSchema,
  paginationMetaSchema,
  paginationQuerySchema,
} from '../schemas/index.js';

export type UserRole = (typeof USER_ROLES)[number];
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;
export type DatabaseHealthStatus = z.infer<typeof databaseHealthStatusSchema>;
export type HealthPayload = z.infer<typeof healthPayloadSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;
    requestId?: string;
  };
}
