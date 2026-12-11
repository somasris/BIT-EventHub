import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_STATUSES,
  API_BASE_PATH,
  APP_NAME,
  AUTH_ROLES,
  DEFAULT_EVENT_CATEGORIES,
  EVENT_MODES,
  EVENT_STATUSES,
  PARTICIPATION_TYPES,
  USER_ROLES,
  createEventSchema,
  healthResponseSchema,
  paginationQuerySchema,
  registerSchema,
  updateMyProfileSchema,
} from '../index.js';

describe('@bit-event-hub/shared', () => {
  it('exports expected platform constants', () => {
    expect(APP_NAME).toBe('BIT Event Hub');
    expect(API_BASE_PATH).toBe('/api/v1');
    expect(USER_ROLES).toEqual(['PUBLIC', 'MEMBER', 'ADMIN']);
    expect(AUTH_ROLES).toEqual(['ADMIN', 'MEMBER']);
    expect(ACCOUNT_STATUSES).toEqual(['PENDING_APPROVAL', 'ACTIVE', 'REJECTED', 'SUSPENDED']);
  });

  it('validates a standard health response payload', () => {
    const parsed = healthResponseSchema.parse({
      success: true,
      data: {
        status: 'ok',
        service: 'bit-event-hub-api',
        version: '0.1.0',
        environment: 'test',
        timestamp: new Date().toISOString(),
        uptimeSeconds: 1.5,
        database: {
          status: 'not_configured',
        },
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });

    expect(parsed.data.status).toBe('ok');
  });

  it('applies default pagination bounds', () => {
    const query = paginationQuerySchema.parse({});
    expect(query).toEqual({ page: 1, pageSize: 20 });
  });

  it('validates registration passwords and rejects mismatched confirmation', () => {
    const valid = registerSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ADA@Example.edu ',
      password: 'Password123',
      confirmPassword: 'Password123',
      department: 'Computer Science',
      yearOfStudy: 3,
      skills: ['TypeScript'],
      interests: ['Hackathons'],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe('ada@example.edu');
    }

    const mismatch = registerSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ada@example.edu',
      password: 'Password123',
      confirmPassword: 'Password456',
      department: 'CSE',
      yearOfStudy: 3,
    });
    expect(mismatch.success).toBe(false);
  });

  it('rejects protected fields on profile updates', () => {
    const result = updateMyProfileSchema.safeParse({
      name: 'Ada Lovelace',
      department: 'CSE',
      yearOfStudy: 3,
      role: 'ADMIN',
    });
    expect(result.success).toBe(false);
  });

  it('provides Phase 2 event defaults and validates team size and URL rules', () => {
    expect(DEFAULT_EVENT_CATEGORIES).toHaveLength(10);
    expect(EVENT_STATUSES).toEqual(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
    expect(EVENT_MODES).toEqual(['ONLINE', 'OFFLINE', 'HYBRID']);
    expect(PARTICIPATION_TYPES).toEqual(['INDIVIDUAL', 'TEAM', 'BOTH']);

    const badTeamSize = createEventSchema.safeParse({
      title: 'BIT Hack 2026',
      shortDescription: 'Annual 24-hour student hackathon at BIT campus.',
      description: 'Full hackathon details including rules, tracks, and mentoring sessions.',
      organiser: 'BIT Coding Club',
      categoryId: 'cat-1',
      participationType: 'TEAM',
      minimumTeamSize: 5,
      maximumTeamSize: 2,
    });
    expect(badTeamSize.success).toBe(false);

    const badUrl = createEventSchema.safeParse({
      title: 'BIT Hack 2026',
      shortDescription: 'Annual 24-hour student hackathon at BIT campus.',
      description: 'Full hackathon details including rules, tracks, and mentoring sessions.',
      organiser: 'BIT Coding Club',
      categoryId: 'cat-1',
      registrationUrl: 'javascript:alert(1)',
    });
    expect(badUrl.success).toBe(false);
  });
});
