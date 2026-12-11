import type { z } from 'zod';
import type {
  ACCOUNT_CREATION_METHODS,
  ACCOUNT_STATUSES,
  AUTH_ROLES,
  DIFFICULTY_LEVELS,
  EVENT_MODES,
  EVENT_STATUSES,
  EVENT_SUGGESTION_STATUSES,
  EXTRACTION_SOURCE_TYPES,
  EXTRACTION_STATUSES,
  PARTICIPATION_TYPES,
  REGISTRATION_DISPLAY_STATUSES,
  USER_ROLES,
} from '../constants/index.js';
import type {
  adminApproveSuggestionSchema,
  adminCreateMemberSchema,
  adminDecisionReasonSchema,
  adminEventListQuerySchema,
  adminMemberListQuerySchema,
  adminRejectSuggestionSchema,
  adminRoleUpdateSchema,
  adminSuggestionListQuerySchema,
  adminUpdateEventSuggestionSchema,
  adminUpdateMemberSchema,
  aiExtractionCandidateSchema,
  aiExtractionResponseSchema,
  apiErrorSchema,
  authUserDtoSchema,
  changePasswordSchema,
  createEventCategorySchema,
  createEventSchema,
  createEventSuggestionSchema,
  databaseHealthStatusSchema,
  duplicateMatchDtoSchema,
  eventCategoryDtoSchema,
  eventDtoSchema,
  extractTextRequestSchema,
  extractUrlRequestSchema,
  extractedEventDataSchema,
  extractionHistoryQuerySchema,
  forgotPasswordSchema,
  healthPayloadSchema,
  healthResponseSchema,
  loginSchema,
  memberCalendarQuerySchema,
  memberProfileDtoSchema,
  memberSuggestionListQuerySchema,
  paginationMetaSchema,
  paginationQuerySchema,
  publicEventListQuerySchema,
  registerSchema,
  resetPasswordSchema,
  rowValidationErrorSchema,
  saveExtractionDraftSchema,
  uncertainFieldSchema,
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
export type ExtractionSourceType = (typeof EXTRACTION_SOURCE_TYPES)[number];
export type ExtractionStatus = (typeof EXTRACTION_STATUSES)[number];
export type EventSuggestionStatus = (typeof EVENT_SUGGESTION_STATUSES)[number];
export type RegistrationDisplayStatus = (typeof REGISTRATION_DISPLAY_STATUSES)[number];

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

export type UncertainField = z.infer<typeof uncertainFieldSchema>;
export type ExtractedEventData = z.infer<typeof extractedEventDataSchema>;
export type AiExtractionCandidate = z.infer<typeof aiExtractionCandidateSchema>;
export type AiExtractionResponse = z.infer<typeof aiExtractionResponseSchema>;
export type ExtractTextRequest = z.infer<typeof extractTextRequestSchema>;
export type ExtractUrlRequest = z.infer<typeof extractUrlRequestSchema>;
export type SaveExtractionDraftInput = z.infer<typeof saveExtractionDraftSchema>;
export type ExtractionHistoryQuery = z.infer<typeof extractionHistoryQuerySchema>;
export type RowValidationError = z.infer<typeof rowValidationErrorSchema>;
export type DuplicateMatchDto = z.infer<typeof duplicateMatchDtoSchema>;

export interface EventSourceDto {
  id: string;
  sourceType: ExtractionSourceType;
  sourceLabel: string | null;
  originalFilename: string | null;
  submittedUrl: string | null;
  mimeType: string | null;
  rawTextPreview: string | null;
  rowErrors: RowValidationError[];
  submittedById: string | null;
  createdAt: string;
}

export interface EventExtractionDto {
  id: string;
  sourceId: string;
  candidateIndex: number;
  status: ExtractionStatus;
  providerName: string | null;
  extractedData: ExtractedEventData | null;
  identifiedFields: string[];
  missingFields: string[];
  uncertainFields: UncertainField[];
  confidence: Record<string, number>;
  notes: string | null;
  errorMessage: string | null;
  draftEventId: string | null;
  draftEvent: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
  } | null;
  source: EventSourceDto;
  reviewedById: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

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

export type CreateEventSuggestionInput = z.infer<typeof createEventSuggestionSchema>;
export type AdminUpdateEventSuggestionInput = z.infer<typeof adminUpdateEventSuggestionSchema>;
export type AdminApproveSuggestionInput = z.infer<typeof adminApproveSuggestionSchema>;
export type AdminRejectSuggestionInput = z.infer<typeof adminRejectSuggestionSchema>;
export type MemberSuggestionListQuery = z.infer<typeof memberSuggestionListQuerySchema>;
export type AdminSuggestionListQuery = z.infer<typeof adminSuggestionListQuerySchema>;
export type MemberCalendarQuery = z.infer<typeof memberCalendarQuerySchema>;

export interface SavedEventDto {
  id: string;
  eventId: string;
  userId: string;
  createdAt: string;
  isAvailable: boolean;
  event: EventDto;
}

export interface EventSuggestionDto {
  id: string;
  submittedById: string;
  submittedBy: {
    id: string;
    name: string;
    email?: string;
  };
  title: string;
  organiser: string | null;
  description: string | null;
  officialUrl: string | null;
  registrationUrl: string | null;
  eventStartDate: string | null;
  eventEndDate: string | null;
  registrationDeadline: string | null;
  categoryId: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  additionalInfo: string | null;
  status: EventSuggestionStatus;
  adminReason: string | null;
  reviewedById: string | null;
  reviewedBy: {
    id: string;
    name: string;
  } | null;
  reviewedAt: string | null;
  approvedEventId: string | null;
  approvedEvent: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventSuggestionCounts {
  total: number;
  PENDING: number;
  APPROVED: number;
  REJECTED: number;
}

export interface MemberDashboardDto {
  counts: {
    totalPublishedEvents: number;
    upcomingEventsCount: number;
    savedEventsCount: number;
    closingSoonCount: number;
    mySuggestionsCount: number;
    pendingSuggestionsCount: number;
  };
  upcomingOpportunities: EventDto[];
  recentlyAdded: EventDto[];
  closingSoon: EventDto[];
  happeningSoon: EventDto[];
  myActivity: {
    recentSavedEvents: SavedEventDto[];
    recentSuggestions: EventSuggestionDto[];
    participationRecords: Array<{
      id: string;
      eventId: string;
      eventTitle: string;
      status: string;
      updatedAt: string;
    }>;
  };
}

export interface MemberCalendarDto {
  year: number;
  month: number;
  events: EventDto[];
  upcomingEvents: EventDto[];
  undatedEventsCount: number;
}
