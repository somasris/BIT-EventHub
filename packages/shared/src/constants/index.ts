export const APP_NAME = 'BIT Event Hub' as const;
export const API_VERSION = 'v1' as const;
export const API_BASE_PATH = '/api/v1' as const;

export const USER_ROLES = ['PUBLIC', 'MEMBER', 'ADMIN'] as const;
export const AUTH_ROLES = ['ADMIN', 'MEMBER'] as const;
export const ACCOUNT_STATUSES = ['PENDING_APPROVAL', 'ACTIVE', 'REJECTED', 'SUSPENDED'] as const;
export const ACCOUNT_CREATION_METHODS = ['SELF_REGISTERED', 'ADMIN_CREATED'] as const;
export const EVENT_STATUSES = ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const;

export const YEAR_OF_STUDY_OPTIONS = [1, 2, 3, 4, 5] as const;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const CSRF_COOKIE_NAME = 'beh_csrf' as const;
export const CSRF_HEADER_NAME = 'x-csrf-token' as const;
