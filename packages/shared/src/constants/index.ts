export const APP_NAME = 'BIT Event Hub' as const;
export const API_VERSION = 'v1' as const;
export const API_BASE_PATH = '/api/v1' as const;

export const USER_ROLES = ['PUBLIC', 'MEMBER', 'ADMIN'] as const;
export const AUTH_ROLES = ['ADMIN', 'MEMBER'] as const;
export const ACCOUNT_STATUSES = ['PENDING_APPROVAL', 'ACTIVE', 'REJECTED', 'SUSPENDED'] as const;
export const ACCOUNT_CREATION_METHODS = ['SELF_REGISTERED', 'ADMIN_CREATED'] as const;

export const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export const PARTICIPATION_TYPES = ['INDIVIDUAL', 'TEAM', 'BOTH'] as const;
export const EVENT_MODES = ['ONLINE', 'OFFLINE', 'HYBRID'] as const;
export const DIFFICULTY_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'OPEN'] as const;

export const EXTRACTION_SOURCE_TYPES = [
  'EMAIL_TEXT',
  'PDF_UPLOAD',
  'IMAGE_POSTER',
  'URL',
  'CSV_IMPORT',
  'XLSX_IMPORT',
] as const;

export const EXTRACTION_STATUSES = [
  'PENDING',
  'PROCESSING',
  'NEEDS_REVIEW',
  'SAVED_AS_DRAFT',
  'DISCARDED',
  'FAILED',
] as const;

export const EVENT_SUGGESTION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;

export const REGISTRATION_DISPLAY_STATUSES = [
  'OPEN',
  'CLOSING_SOON',
  'CLOSED',
  'UPCOMING',
  'UNSPECIFIED',
] as const;

export const NOTIFICATION_TYPES = [
  'NEW_EVENT_PUBLISHED',
  'DEADLINE_APPROACHING',
  'EVENT_DATE_APPROACHING',
  'EVENT_UPDATED',
  'EVENT_CANCELLED_OR_ARCHIVED',
  'SUGGESTION_APPROVED',
  'SUGGESTION_REJECTED',
  'TEAM_JOIN_REQUEST_RECEIVED',
  'TEAM_JOIN_REQUEST_APPROVED',
  'TEAM_JOIN_REQUEST_REJECTED',
  'TEAM_INVITATION',
  'TEAM_MEMBERSHIP_CHANGED',
  'PARTICIPATION_UPDATED',
  'EXPERIENCE_APPROVED',
  'EXPERIENCE_REJECTED',
  'EXPERIENCE_REMOVED',
] as const;

export const TEAM_STATUSES = ['OPEN', 'CLOSED', 'DISBANDED'] as const;
export const TEAM_MEMBER_ROLES = ['LEADER', 'MEMBER'] as const;
export const TEAM_JOIN_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'] as const;
export const PARTICIPATION_STATUSES = [
  'INTERESTED',
  'REGISTERED',
  'PARTICIPATING',
  'COMPLETED',
  'WITHDRAWN',
] as const;

export const ACHIEVEMENT_CATEGORIES = [
  'HACKATHON',
  'SYMPOSIUM',
  'CODING_COMPETITION',
  'WORKSHOP',
  'CERTIFICATION',
  'PAPER_PRESENTATION',
  'PROJECT_COMPETITION',
  'OTHER',
] as const;

export const ACHIEVEMENT_LEVELS = [
  'PARTICIPATION',
  'FINALIST',
  'WINNER',
  'RUNNER_UP',
  'HONORABLE_MENTION',
  'CERTIFIED',
  'OTHER',
] as const;

export const CONTENT_VISIBILITIES = ['PRIVATE', 'MEMBER', 'PUBLIC'] as const;

export const EXPERIENCE_STATUSES = ['DRAFT', 'PUBLISHED'] as const;

export const EXPERIENCE_MODERATION_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'REMOVED',
] as const;

export const UPLOADED_ASSET_PURPOSES = ['ACHIEVEMENT_PROOF', 'EXPERIENCE_IMAGE'] as const;

export const MAX_ACHIEVEMENT_PROOF_BYTES = 5 * 1024 * 1024;
export const MAX_EXPERIENCE_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_EXPERIENCE_IMAGES = 4;

export const ALLOWED_PROOF_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const DEFAULT_EVENT_CATEGORIES = [
  {
    name: 'Hackathons',
    slug: 'hackathons',
    description: 'Time-boxed software, hardware, and product building marathons.',
    sortOrder: 1,
  },
  {
    name: 'Symposiums',
    slug: 'symposiums',
    description: 'Departmental and inter-collegiate technical symposiums.',
    sortOrder: 2,
  },
  {
    name: 'Coding Competitions',
    slug: 'coding-competitions',
    description: 'Algorithmic, competitive programming, and debugging contests.',
    sortOrder: 3,
  },
  {
    name: 'Ideathons',
    slug: 'ideathons',
    description: 'Concept pitching, problem-solving, and product ideation events.',
    sortOrder: 4,
  },
  {
    name: 'Innovation Challenges',
    slug: 'innovation-challenges',
    description: 'Industry-sponsored and national innovation challenges.',
    sortOrder: 5,
  },
  {
    name: 'Workshops',
    slug: 'workshops',
    description: 'Hands-on technical bootcamps, labs, and skill sessions.',
    sortOrder: 6,
  },
  {
    name: 'Technical Conferences',
    slug: 'technical-conferences',
    description: 'Summits, developer conferences, and engineering speaker series.',
    sortOrder: 7,
  },
  {
    name: 'Paper Presentations',
    slug: 'paper-presentations',
    description: 'Research paper presentations and academic technical tracks.',
    sortOrder: 8,
  },
  {
    name: 'Project Competitions',
    slug: 'project-competitions',
    description: 'Engineering project expos, prototype demos, and capstone contests.',
    sortOrder: 9,
  },
  {
    name: 'Other Technical Events',
    slug: 'other-technical-events',
    description: 'Tech quizzes, CTFs, design jams, and specialized technical meets.',
    sortOrder: 10,
  },
] as const;

export const YEAR_OF_STUDY_OPTIONS = [1, 2, 3, 4, 5] as const;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const CSRF_COOKIE_NAME = 'beh_csrf' as const;
export const CSRF_HEADER_NAME = 'x-csrf-token' as const;
