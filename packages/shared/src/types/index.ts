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
  NOTIFICATION_TYPES,
  PARTICIPATION_STATUSES,
  PARTICIPATION_TYPES,
  REGISTRATION_DISPLAY_STATUSES,
  TEAM_JOIN_REQUEST_STATUSES,
  TEAM_MEMBER_ROLES,
  TEAM_STATUSES,
  UPLOADED_ASSET_PURPOSES,
  USER_ROLES,
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  CONTENT_VISIBILITIES,
  EXPERIENCE_MODERATION_STATUSES,
  EXPERIENCE_STATUSES,
} from '../constants/index.js';
import type {
  adminAnalyticsQuerySchema,
  adminApproveOrRejectExperienceSchema,
  adminApproveSuggestionSchema,
  adminCorrectParticipationSchema,
  adminCreateMemberSchema,
  adminDecisionReasonSchema,
  adminEventListQuerySchema,
  adminExperienceListQuerySchema,
  adminMemberListQuerySchema,
  adminParticipationListQuerySchema,
  adminRejectSuggestionSchema,
  adminRemoveExperienceSchema,
  adminRoleUpdateSchema,
  adminSuggestionListQuerySchema,
  adminUpdateEventSuggestionSchema,
  adminUpdateMemberSchema,
  aiExtractionCandidateSchema,
  aiExtractionResponseSchema,
  apiErrorSchema,
  authUserDtoSchema,
  changePasswordSchema,
  createAchievementSchema,
  createEventCategorySchema,
  createEventSchema,
  createEventSuggestionSchema,
  createExperienceSchema,
  createJoinRequestSchema,
  createParticipationSchema,
  createTeamSchema,
  databaseHealthStatusSchema,
  duplicateMatchDtoSchema,
  eventCategoryDtoSchema,
  eventDtoSchema,
  eventRoundDtoSchema,
  eventRoundInputSchema,
  extractTextRequestSchema,
  extractUrlRequestSchema,
  extractedEventDataSchema,
  extractedRoundSchema,
  extractedScheduleRowSchema,
  extractionEvidenceStatusSchema,
  extractionFieldEvidenceSchema,
  extractionHistoryQuerySchema,
  forgotPasswordSchema,
  healthPayloadSchema,
  healthResponseSchema,
  inviteTeamMemberSchema,
  loginSchema,
  memberAchievementListQuerySchema,
  memberCalendarQuerySchema,
  memberExperienceListQuerySchema,
  memberParticipationListQuerySchema,
  memberProfileDtoSchema,
  memberSuggestionListQuerySchema,
  notificationListQuerySchema,
  paginationMetaSchema,
  paginationQuerySchema,
  publicEventListQuerySchema,
  publicExperienceListQuerySchema,
  registerSchema,
  rejectJoinRequestSchema,
  resetPasswordSchema,
  rowValidationErrorSchema,
  saveExtractionDraftSchema,
  teamDiscoverQuerySchema,
  transferLeadershipSchema,
  uncertainFieldSchema,
  unmappedExtractionItemSchema,
  updateAchievementSchema,
  updateEventCategorySchema,
  updateEventSchema,
  updateExperienceSchema,
  updateMyProfileSchema,
  updateParticipationSchema,
  updateTeamSchema,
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
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type TeamStatus = (typeof TEAM_STATUSES)[number];
export type TeamMemberRole = (typeof TEAM_MEMBER_ROLES)[number];
export type TeamJoinRequestStatus = (typeof TEAM_JOIN_REQUEST_STATUSES)[number];
export type ParticipationStatus = (typeof PARTICIPATION_STATUSES)[number];
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];
export type AchievementLevel = (typeof ACHIEVEMENT_LEVELS)[number];
export type ContentVisibility = (typeof CONTENT_VISIBILITIES)[number];
export type ExperienceStatus = (typeof EXPERIENCE_STATUSES)[number];
export type ExperienceModerationStatus = (typeof EXPERIENCE_MODERATION_STATUSES)[number];
export type UploadedAssetPurpose = (typeof UPLOADED_ASSET_PURPOSES)[number];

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
export type EventRoundDto = z.infer<typeof eventRoundDtoSchema>;
export type EventRoundInput = z.infer<typeof eventRoundInputSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type PublicEventListQuery = z.infer<typeof publicEventListQuerySchema>;
export type AdminEventListQuery = z.infer<typeof adminEventListQuerySchema>;

export type UncertainField = z.infer<typeof uncertainFieldSchema>;
export type ExtractionEvidenceStatus = z.infer<typeof extractionEvidenceStatusSchema>;
export type ExtractionFieldEvidence = z.infer<typeof extractionFieldEvidenceSchema>;
export type ExtractedRound = z.infer<typeof extractedRoundSchema>;
export type ExtractedScheduleRow = z.infer<typeof extractedScheduleRowSchema>;
export type UnmappedExtractionItem = z.infer<typeof unmappedExtractionItemSchema>;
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
  evidence?: ExtractionFieldEvidence[];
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

export interface MemberPhase6SummaryDto {
  totalAchievements: number;
  publishedExperiences: number;
  totalExperiences: number;
  totalParticipations: number;
  completedParticipations: number;
  recentAchievements: AchievementDto[];
  recentExperiences: ExperienceDto[];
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
  phase6Summary?: MemberPhase6SummaryDto;
}

export interface MemberCalendarDto {
  year: number;
  month: number;
  events: EventDto[];
  upcomingEvents: EventDto[];
  undatedEventsCount: number;
}

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
export type TeamDiscoverQuery = z.infer<typeof teamDiscoverQuerySchema>;
export type CreateJoinRequestInput = z.infer<typeof createJoinRequestSchema>;
export type RejectJoinRequestInput = z.infer<typeof rejectJoinRequestSchema>;
export type TransferLeadershipInput = z.infer<typeof transferLeadershipSchema>;
export type InviteTeamMemberInput = z.infer<typeof inviteTeamMemberSchema>;
export type CreateParticipationInput = z.infer<typeof createParticipationSchema>;
export type UpdateParticipationInput = z.infer<typeof updateParticipationSchema>;
export type MemberParticipationListQuery = z.infer<typeof memberParticipationListQuerySchema>;
export type AdminParticipationListQuery = z.infer<typeof adminParticipationListQuerySchema>;
export type AdminCorrectParticipationInput = z.infer<typeof adminCorrectParticipationSchema>;

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface TeamMemberDto {
  id: string;
  userId: string;
  name: string;
  department: string | null;
  yearOfStudy: number | null;
  role: TeamMemberRole;
  joinedAt: string;
}

export interface TeamEventSummaryDto {
  id: string;
  title: string;
  slug: string;
  status: EventStatus;
  participationType: ParticipationType;
  minimumTeamSize: number | null;
  maximumTeamSize: number | null;
  registrationDeadline: string | null;
  eventStartDate: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface TeamDto {
  id: string;
  eventId: string;
  event: TeamEventSummaryDto;
  leaderId: string;
  leader: {
    id: string;
    name: string;
    department: string | null;
    yearOfStudy: number | null;
  };
  name: string;
  description: string;
  requiredSkills: string[];
  maxMembers: number;
  currentMemberCount: number;
  availablePositions: number;
  collaborationNote: string | null;
  status: TeamStatus;
  isMember: boolean;
  isLeader: boolean;
  myJoinRequestStatus: TeamJoinRequestStatus | null;
  members?: TeamMemberDto[];
  createdAt: string;
  updatedAt: string;
}

export interface TeamJoinRequestDto {
  id: string;
  teamId: string;
  team?: {
    id: string;
    name: string;
    status: TeamStatus;
    eventTitle: string;
  };
  applicantId: string;
  applicant: {
    id: string;
    name: string;
    department: string | null;
    yearOfStudy: number | null;
    skills: string[];
  };
  message: string | null;
  status: TeamJoinRequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParticipationDto {
  id: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email?: string;
    department: string | null;
    yearOfStudy: number | null;
  };
  eventId: string | null;
  eventTitle: string;
  categoryName: string | null;
  event: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
    category: {
      id: string;
      name: string;
      slug: string;
    };
  } | null;
  teamId: string | null;
  team: {
    id: string;
    name: string;
    status: TeamStatus;
  } | null;
  participationType: ParticipationType;
  status: ParticipationStatus;
  registeredAt: string | null;
  participatedAt: string | null;
  outcome: string | null;
  notes: string | null;
  proofReference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminParticipationSummaryDto {
  counts: {
    total: number;
    INTERESTED: number;
    REGISTERED: number;
    PARTICIPATING: number;
    COMPLETED: number;
    WITHDRAWN: number;
  };
  topEvents: Array<{
    eventId: string | null;
    eventTitle: string;
    categoryName: string | null;
    participantCount: number;
  }>;
}

export type CreateAchievementInput = z.infer<typeof createAchievementSchema>;
export type UpdateAchievementInput = z.infer<typeof updateAchievementSchema>;
export type MemberAchievementListQuery = z.infer<typeof memberAchievementListQuerySchema>;
export type CreateExperienceInput = z.infer<typeof createExperienceSchema>;
export type UpdateExperienceInput = z.infer<typeof updateExperienceSchema>;
export type PublicExperienceListQuery = z.infer<typeof publicExperienceListQuerySchema>;
export type MemberExperienceListQuery = z.infer<typeof memberExperienceListQuerySchema>;
export type AdminExperienceListQuery = z.infer<typeof adminExperienceListQuerySchema>;
export type AdminApproveOrRejectExperienceInput = z.infer<
  typeof adminApproveOrRejectExperienceSchema
>;
export type AdminRemoveExperienceInput = z.infer<typeof adminRemoveExperienceSchema>;
export type AdminAnalyticsQuery = z.infer<typeof adminAnalyticsQuerySchema>;

export interface UploadedAssetDto {
  id: string;
  purpose: UploadedAssetPurpose;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export interface AchievementDto {
  id: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    department: string | null;
    yearOfStudy: number | null;
  };
  eventId: string | null;
  event: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
  } | null;
  title: string;
  description: string | null;
  category: AchievementCategory;
  eventName: string;
  organizer: string | null;
  achievementDate: string;
  level: AchievementLevel;
  visibility: ContentVisibility;
  proofFileId: string | null;
  proofFile: UploadedAssetDto | null;
  proofReference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceDto {
  id: string;
  userId: string;
  author: {
    id: string;
    name: string;
    department: string | null;
    yearOfStudy: number | null;
  };
  eventId: string | null;
  eventTitle: string;
  event: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
  } | null;
  participationId: string | null;
  participation: {
    id: string;
    status: ParticipationStatus;
    participationType: ParticipationType;
  } | null;
  title: string;
  description: string;
  whatLearned: string | null;
  challengesFaced: string | null;
  tipsForParticipants: string | null;
  status: ExperienceStatus;
  moderationStatus: ExperienceModerationStatus;
  moderationNote: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  images: UploadedAssetDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicMemberProfileDto {
  id: string;
  name: string;
  department: string | null;
  yearOfStudy: number | null;
  bio: string | null;
  skills: string[];
  interests: string[];
  achievements: AchievementDto[];
  experiences: ExperienceDto[];
  stats: {
    visibleAchievementsCount: number;
    publishedExperiencesCount: number;
  };
}

export interface AdminAnalyticsDto {
  range: {
    from: string | null;
    to: string | null;
  };
  members: {
    total: number;
    active: number;
    pendingApproval: number;
    rejected: number;
    suspended: number;
    registrationsInRange: number;
  };
  events: {
    total: number;
    byStatus: {
      DRAFT: number;
      PUBLISHED: number;
      ARCHIVED: number;
    };
    byCategory: Array<{
      categoryId: string;
      categoryName: string;
      total: number;
      published: number;
    }>;
  };
  participation: {
    total: number;
    byStatus: {
      INTERESTED: number;
      REGISTERED: number;
      PARTICIPATING: number;
      COMPLETED: number;
      WITHDRAWN: number;
    };
    completionRatePercent: number | null;
    topEvents: Array<{
      eventId: string | null;
      eventTitle: string;
      categoryName: string | null;
      totalRecords: number;
      completedCount: number;
    }>;
  };
  achievements: {
    total: number;
    inRangeCount: number;
    byCategory: Array<{
      category: AchievementCategory;
      count: number;
    }>;
    byLevel: Array<{
      level: AchievementLevel;
      count: number;
    }>;
  };
  experiences: {
    total: number;
    drafts: number;
    published: number;
    byModerationStatus: {
      PENDING: number;
      APPROVED: number;
      REJECTED: number;
      REMOVED: number;
    };
  };
  mostActiveMembers: Array<{
    userId: string;
    name: string;
    department: string | null;
    yearOfStudy: number | null;
    participationsCount: number;
    completedCount: number;
    achievementsCount: number;
    publishedExperiencesCount: number;
    approvedSuggestionsCount: number;
    activityScore: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    label: string;
    registrations: number;
    eventsCreated: number;
    participations: number;
    achievements: number;
  }>;
  notes: string[];
}
