import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_STATUSES,
  API_BASE_PATH,
  APP_NAME,
  AUTH_ROLES,
  DEFAULT_EVENT_CATEGORIES,
  EVENT_MODES,
  EVENT_STATUSES,
  EVENT_SUGGESTION_STATUSES,
  NOTIFICATION_TYPES,
  PARTICIPATION_STATUSES,
  PARTICIPATION_TYPES,
  REGISTRATION_DISPLAY_STATUSES,
  TEAM_STATUSES,
  USER_ROLES,
  adminApproveSuggestionSchema,
  adminCorrectParticipationSchema,
  createEventSchema,
  createEventSuggestionSchema,
  createParticipationSchema,
  createTeamSchema,
  getEventRegistrationStatus,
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

  it('validates Phase 4 suggestion schemas and computes registration display statuses', () => {
    expect(EVENT_SUGGESTION_STATUSES).toEqual(['PENDING', 'APPROVED', 'REJECTED']);
    expect(REGISTRATION_DISPLAY_STATUSES).toEqual([
      'OPEN',
      'CLOSING_SOON',
      'CLOSED',
      'UPCOMING',
      'UNSPECIFIED',
    ]);

    const minimalSuggestion = createEventSuggestionSchema.safeParse({
      title: 'BIT Robotics Sprint',
    });
    expect(minimalSuggestion.success).toBe(true);

    const invalidDateOrder = createEventSuggestionSchema.safeParse({
      title: 'BIT Robotics Sprint',
      eventStartDate: '2026-10-10T10:00:00.000Z',
      eventEndDate: '2026-10-08T10:00:00.000Z',
    });
    expect(invalidDateOrder.success).toBe(false);

    const approveWithStatus = adminApproveSuggestionSchema.safeParse({
      title: 'BIT Robotics Sprint',
      status: 'PUBLISHED',
    });
    expect(approveWithStatus.success).toBe(false);

    const now = new Date('2026-10-01T00:00:00.000Z');
    expect(
      getEventRegistrationStatus({ registrationDeadline: '2026-10-04T00:00:00.000Z' }, now),
    ).toBe('CLOSING_SOON');
    expect(
      getEventRegistrationStatus({ registrationDeadline: '2026-10-20T00:00:00.000Z' }, now),
    ).toBe('OPEN');
    expect(
      getEventRegistrationStatus({ registrationDeadline: '2026-09-25T00:00:00.000Z' }, now),
    ).toBe('CLOSED');
    expect(
      getEventRegistrationStatus(
        {
          registrationStartDate: '2026-10-05T00:00:00.000Z',
          registrationDeadline: '2026-10-15T00:00:00.000Z',
        },
        now,
      ),
    ).toBe('UPCOMING');
    expect(getEventRegistrationStatus({}, now)).toBe('UNSPECIFIED');
  });

  it('validates Phase 5 notification, team, and participation schemas', () => {
    expect(NOTIFICATION_TYPES).toContain('DEADLINE_APPROACHING');
    expect(TEAM_STATUSES).toEqual(['OPEN', 'CLOSED', 'DISBANDED']);
    expect(PARTICIPATION_STATUSES).toEqual([
      'INTERESTED',
      'REGISTERED',
      'PARTICIPATING',
      'COMPLETED',
      'WITHDRAWN',
    ]);

    expect(
      createTeamSchema.safeParse({
        eventId: 'ev-1',
        name: 'Team Nova',
        description: 'Building an AI cloud tool for students.',
        requiredSkills: ['TypeScript', 'React'],
        maxMembers: 4,
      }).success,
    ).toBe(true);

    // Individual participation cannot link to a team
    expect(
      createParticipationSchema.safeParse({
        eventId: 'ev-1',
        participationType: 'INDIVIDUAL',
        teamId: 'team-1',
      }).success,
    ).toBe(false);

    // Admin correction requires an explicit audit reason
    expect(
      adminCorrectParticipationSchema.safeParse({
        status: 'COMPLETED',
        correctionReason: 'ok',
      }).success,
    ).toBe(false);
  });
});
