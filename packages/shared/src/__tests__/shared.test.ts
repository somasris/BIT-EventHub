import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_STATUSES,
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  API_BASE_PATH,
  APP_NAME,
  AUTH_ROLES,
  CONTENT_VISIBILITIES,
  DEFAULT_EVENT_CATEGORIES,
  EVENT_MODES,
  EVENT_STATUSES,
  EVENT_SUGGESTION_STATUSES,
  EXPERIENCE_MODERATION_STATUSES,
  EXPERIENCE_STATUSES,
  MAX_EXPERIENCE_IMAGES,
  NOTIFICATION_TYPES,
  PARTICIPATION_STATUSES,
  PARTICIPATION_TYPES,
  REGISTRATION_DISPLAY_STATUSES,
  TEAM_STATUSES,
  USER_ROLES,
  adminAnalyticsQuerySchema,
  adminApproveSuggestionSchema,
  adminCorrectParticipationSchema,
  adminRemoveExperienceSchema,
  createAchievementSchema,
  createEventSchema,
  createEventSuggestionSchema,
  createExperienceSchema,
  createParticipationSchema,
  createTeamSchema,
  eventRoundInputSchema,
  extractedEventDataSchema,
  getEventRegistrationStatus,
  healthResponseSchema,
  paginationQuerySchema,
  registerSchema,
  updateAchievementSchema,
  updateEventSchema,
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

  it('validates Phase 6 achievements, experiences, moderation, and analytics schemas', () => {
    expect(ACHIEVEMENT_CATEGORIES).toContain('HACKATHON');
    expect(ACHIEVEMENT_LEVELS).toContain('WINNER');
    expect(CONTENT_VISIBILITIES).toEqual(['PRIVATE', 'MEMBER', 'PUBLIC']);
    expect(EXPERIENCE_STATUSES).toEqual(['DRAFT', 'PUBLISHED']);
    expect(EXPERIENCE_MODERATION_STATUSES).toEqual(['PENDING', 'APPROVED', 'REJECTED', 'REMOVED']);

    const validAchievement = createAchievementSchema.safeParse({
      title: 'First Place at BIT Hack 2026',
      category: 'HACKATHON',
      eventName: 'BIT Hack 2026',
      organizer: 'BIT Coding Club',
      achievementDate: '2026-10-15',
      level: 'WINNER',
      visibility: 'PUBLIC',
    });
    expect(validAchievement.success).toBe(true);
    if (validAchievement.success) {
      expect(validAchievement.data.achievementDate).toContain('2026-10-15T');
    }

    const badAchievementDate = createAchievementSchema.safeParse({
      title: 'First Place at BIT Hack 2026',
      category: 'HACKATHON',
      eventName: 'BIT Hack 2026',
      achievementDate: 'not-a-date',
      level: 'WINNER',
    });
    expect(badAchievementDate.success).toBe(false);

    // Experience requires either an eventId or custom eventTitle
    expect(
      createExperienceSchema.safeParse({
        title: 'My Hackathon Experience',
        description: 'We built a resilient prototype during the 24-hour student hackathon.',
      }).success,
    ).toBe(false);

    expect(
      createExperienceSchema.safeParse({
        eventTitle: 'BIT Hack 2026',
        title: 'My Hackathon Experience',
        description: 'We built a resilient prototype during the 24-hour student hackathon.',
        imageFileIds: Array.from({ length: MAX_EXPERIENCE_IMAGES + 1 }, (_, idx) => `img-${idx}`),
      }).success,
    ).toBe(false);

    expect(
      createExperienceSchema.safeParse({
        eventId: 'ev-1',
        title: 'My Hackathon Experience',
        description: 'We built a resilient prototype during the 24-hour student hackathon.',
        status: 'PUBLISHED',
      }).success,
    ).toBe(true);

    expect(adminRemoveExperienceSchema.safeParse({ reason: 'ok' }).success).toBe(false);
    expect(
      adminAnalyticsQuerySchema.safeParse({
        from: '2026-10-20',
        to: '2026-10-10',
      }).success,
    ).toBe(false);
    expect(
      adminAnalyticsQuerySchema.safeParse({
        from: '2026-10-01',
        to: '2026-10-31',
      }).success,
    ).toBe(true);

    // Partial update schemas must preserve omitted optional fields as undefined
    const partialUpdate = updateAchievementSchema.parse({ visibility: 'PUBLIC' });
    expect(partialUpdate.proofFileId).toBeUndefined();
    expect(partialUpdate.description).toBeUndefined();
  });

  it('validates Smart Extraction multi-round schedules, dual registration links, and partial event updates', () => {
    const parsedExtraction = extractedEventDataSchema.parse({
      title: 'BIT National Ideathon 2027',
      officialRegistrationUrl: 'https://unstop.com/hackathons/bit-ideathon-2027',
      collegeProofSubmissionUrl: 'https://docs.google.com/forms/d/e/proof123/viewform',
      resultAnnouncementDate: '2027-02-02',
      rounds: [
        {
          roundOrder: 1,
          name: 'Round 1 — Online Screening',
          roundType: 'ONLINE_SCREENING',
          roundDate: '2027-01-15T10:00:00.000Z',
          submissionDeadline: '2027-01-14T18:29:00.000Z',
          originalDateText: '15 January 2027',
          sourceExcerpt: 'Round 1 - Online Screening - 15 January 2027',
        },
        {
          roundOrder: 2,
          name: 'Grand Finale',
          roundType: 'FINALE',
          roundDate: '2027-01-28T09:00:00.000Z',
          isFinale: true,
        },
      ],
      evidence: [
        {
          field: 'officialRegistrationUrl',
          extractedValue: 'https://unstop.com/hackathons/bit-ideathon-2027',
          originalText: 'Register on Unstop',
          status: 'CONFIRMED',
        },
      ],
    });
    expect(parsedExtraction.rounds).toHaveLength(2);
    expect(parsedExtraction.officialRegistrationUrl).toContain('unstop.com');
    expect(parsedExtraction.collegeProofSubmissionUrl).toContain('docs.google.com/forms');
    expect(parsedExtraction.resultAnnouncementDate).toContain('2027-02-02');

    // Invalid round end date earlier than round start date
    expect(
      eventRoundInputSchema.safeParse({
        roundOrder: 1,
        name: 'Round 1',
        roundDate: '2027-01-20T10:00:00.000Z',
        roundEndDate: '2027-01-18T10:00:00.000Z',
      }).success,
    ).toBe(false);

    // Partial update must NOT clear omitted fields like rounds or collegeProofSubmissionUrl
    const patchEvent = updateEventSchema.parse({ title: 'Updated Event Title Only' });
    expect(patchEvent.officialRegistrationUrl).toBeUndefined();
    expect(patchEvent.collegeProofSubmissionUrl).toBeUndefined();
    expect(patchEvent.resultAnnouncementDate).toBeUndefined();
    expect(patchEvent.rounds).toBeUndefined();
  });
});
