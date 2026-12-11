export const APP_NAME = 'BIT Event Hub' as const;
export const API_VERSION = 'v1' as const;
export const API_BASE_PATH = '/api/v1' as const;

export const USER_ROLES = ['PUBLIC', 'MEMBER', 'ADMIN'] as const;
export const ACCOUNT_STATUSES = ['PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'REJECTED'] as const;
export const EVENT_STATUSES = ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const;

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
