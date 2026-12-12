import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const NOW_ISO = new Date('2026-12-12T10:00:00.000Z').toISOString();

const SAMPLE_MEMBER = {
  id: 'user-member-1',
  name: 'Ada Member',
  email: 'ada@bit.edu',
  role: 'MEMBER',
  status: 'ACTIVE',
  createdVia: 'ADMIN_CREATED',
  mustChangePassword: false,
  approvedAt: NOW_ISO,
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
  profile: {
    id: 'prof-1',
    department: 'CSE',
    yearOfStudy: 3,
    bio: 'Systems & Cloud enthusiast',
    skills: ['TypeScript', 'PostgreSQL'],
    interests: ['Hackathons'],
  },
};

const SAMPLE_ADMIN = {
  ...SAMPLE_MEMBER,
  id: 'user-admin-1',
  name: 'Admin Lead',
  email: 'admin@bit.edu',
  role: 'ADMIN',
};

const SAMPLE_EVENT = {
  id: 'ev-1',
  title: 'BIT Cloud Hackathon 2026',
  slug: 'bit-cloud-hackathon-2026',
  shortDescription: 'Annual 24-hour engineering hackathon.',
  description: 'Full event overview for participants.',
  organiser: 'BIT Cloud Club',
  categoryId: 'cat-1',
  category: { id: 'cat-1', name: 'Hackathons', slug: 'hackathons' },
  eligibleYears: [2, 3],
  eligibleDepartments: ['CSE'],
  eligibilityDescription: null,
  difficultyLevel: 'INTERMEDIATE',
  participationType: 'BOTH',
  minimumTeamSize: 1,
  maximumTeamSize: 4,
  registrationStartDate: NOW_ISO,
  registrationDeadline: new Date('2026-12-20T10:00:00.000Z').toISOString(),
  eventStartDate: new Date('2026-12-25T10:00:00.000Z').toISOString(),
  eventEndDate: new Date('2026-12-26T10:00:00.000Z').toISOString(),
  submissionDeadline: null,
  registrationUrl: 'https://example.edu/register',
  registrationFee: 'Free',
  registrationInstructions: 'Online submission',
  mode: 'HYBRID',
  venue: 'Main Auditorium',
  prizeInformation: 'INR 50,000',
  certificateAvailable: true,
  officialWebsite: null,
  status: 'PUBLISHED',
  featured: true,
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
  publishedAt: NOW_ISO,
};

const SAMPLE_EXPERIENCE = {
  id: 'exp-1',
  userId: 'user-member-1',
  author: { id: 'user-member-1', name: 'Ada Member', department: 'CSE', yearOfStudy: 3 },
  eventId: 'ev-1',
  eventTitle: 'BIT Cloud Hackathon 2026',
  event: {
    id: 'ev-1',
    title: 'BIT Cloud Hackathon 2026',
    slug: 'bit-cloud-hackathon-2026',
    status: 'PUBLISHED',
  },
  participationId: null,
  participation: null,
  title: 'Scaling Live Telemetry During Hackathon Finals',
  description: 'We built an event-driven dashboard pipeline and tested load under 500 req/s.',
  whatLearned: 'Connection pooling saved our database.',
  challengesFaced: 'Debugging clock skew before pitching.',
  tipsForParticipants: 'Practice your live demo 3 times.',
  status: 'PUBLISHED',
  moderationStatus: 'APPROVED',
  moderationNote: null,
  reviewedById: null,
  reviewedAt: NOW_ISO,
  publishedAt: NOW_ISO,
  images: [],
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

const SAMPLE_ACHIEVEMENT = {
  id: 'ach-1',
  userId: 'user-member-1',
  eventId: 'ev-1',
  event: {
    id: 'ev-1',
    title: 'BIT Cloud Hackathon 2026',
    slug: 'bit-cloud-hackathon-2026',
    status: 'PUBLISHED',
  },
  title: '1st Place — National Cloud Track',
  description: 'Awarded first place for resilient microservice orchestration.',
  category: 'HACKATHON',
  eventName: 'BIT Cloud Hackathon 2026',
  organizer: 'BIT Cloud Club',
  achievementDate: '2026-12-01T00:00:00.000Z',
  level: 'WINNER',
  visibility: 'PUBLIC',
  proofFileId: null,
  proofFile: null,
  proofReference: 'CERT-2026-991',
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

describe('Phase 6 Achievements, Experiences & Analytics Frontend Tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders public Experiences discovery, Event Detail experiences, and Public Member Showcase without exposing emails', async () => {
    window.history.pushState({}, '', '/experiences');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: false }, 401));
      }
      if (url.includes('/events?') && !url.includes('/events/bit-cloud')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_EVENT],
              pagination: { page: 1, pageSize: 50, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      if (url.includes('/events/bit-cloud-hackathon-2026')) {
        return Promise.resolve(jsonResponse({ success: true, data: { event: SAMPLE_EVENT } }));
      }
      if (url.includes('/experiences/exp-1')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { experience: SAMPLE_EXPERIENCE } }),
        );
      }
      if (url.includes('/experiences')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_EXPERIENCE],
              pagination: { page: 1, pageSize: 12, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      if (url.includes('/members/user-member-1/showcase')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              profile: {
                id: 'user-member-1',
                name: 'Ada Member',
                department: 'CSE',
                yearOfStudy: 3,
                bio: 'Systems & Cloud enthusiast',
                skills: ['TypeScript'],
                interests: ['Hackathons'],
                achievements: [SAMPLE_ACHIEVEMENT],
                experiences: [SAMPLE_EXPERIENCE],
                stats: { visibleAchievementsCount: 1, publishedExperiencesCount: 1 },
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(
        screen.getByText('Scaling Live Telemetry During Hackathon Finals'),
      ).toBeInTheDocument();
    });

    // Navigate to Member Showcase via author link
    fireEvent.click(screen.getByRole('link', { name: 'Ada Member' }));
    await waitFor(() => {
      expect(screen.getByText('1st Place — National Cloud Track')).toBeInTheDocument();
    });
    expect(screen.queryByText('ada@bit.edu')).not.toBeInTheDocument();

    // Navigate to linked Event Detail and verify Participant Experiences renders there
    fireEvent.click(screen.getByRole('link', { name: 'Read More →' }));
    await waitFor(() => {
      expect(screen.getByText('Tips for Future Participants')).toBeInTheDocument();
    });
  });

  it('renders Member Achievements CRUD UI, blocks Member from Admin Analytics, and loads Admin Analytics & Moderation', async () => {
    window.history.pushState({}, '', '/achievements');

    let role: 'MEMBER' | 'ADMIN' = 'MEMBER';
    const achievements = [SAMPLE_ACHIEVEMENT];

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { user: role === 'ADMIN' ? SAMPLE_ADMIN : SAMPLE_MEMBER },
          }),
        );
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-6' } }));
      }
      if (url.includes('/member/notifications/unread-count')) {
        return Promise.resolve(jsonResponse({ success: true, data: { unreadCount: 0 } }));
      }
      if (url.includes('/member/achievements') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: achievements,
              pagination: { page: 1, pageSize: 12, totalItems: achievements.length, totalPages: 1 },
            },
          }),
        );
      }
      if (url.includes('/admin/analytics')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              analytics: {
                range: { from: null, to: null },
                members: {
                  total: 12,
                  active: 10,
                  pendingApproval: 2,
                  rejected: 0,
                  suspended: 0,
                  registrationsInRange: 12,
                },
                events: {
                  total: 6,
                  byStatus: { DRAFT: 1, PUBLISHED: 4, ARCHIVED: 1 },
                  byCategory: [
                    { categoryId: 'cat-1', categoryName: 'Hackathons', total: 4, published: 3 },
                  ],
                },
                participation: {
                  total: 8,
                  byStatus: {
                    INTERESTED: 1,
                    REGISTERED: 2,
                    PARTICIPATING: 2,
                    COMPLETED: 3,
                    WITHDRAWN: 0,
                  },
                  completionRatePercent: 37.5,
                  topEvents: [
                    {
                      eventId: 'ev-1',
                      eventTitle: 'BIT Cloud Hackathon 2026',
                      categoryName: 'Hackathons',
                      totalRecords: 5,
                      completedCount: 2,
                    },
                  ],
                },
                achievements: {
                  total: 5,
                  inRangeCount: 5,
                  byCategory: [{ category: 'HACKATHON', count: 3 }],
                  byLevel: [{ level: 'WINNER', count: 2 }],
                },
                experiences: {
                  total: 4,
                  drafts: 1,
                  published: 3,
                  byModerationStatus: { PENDING: 1, APPROVED: 2, REJECTED: 1, REMOVED: 0 },
                },
                mostActiveMembers: [
                  {
                    userId: 'user-member-1',
                    name: 'Ada Member',
                    department: 'CSE',
                    yearOfStudy: 3,
                    participationsCount: 3,
                    completedCount: 2,
                    achievementsCount: 2,
                    publishedExperiencesCount: 1,
                    approvedSuggestionsCount: 1,
                    activityScore: 25,
                  },
                ],
                monthlyTrends: [
                  {
                    month: '2026-12',
                    label: 'Dec 2026',
                    registrations: 4,
                    eventsCreated: 2,
                    participations: 5,
                    achievements: 3,
                  },
                ],
                notes: ['Transparent Activity Score formula verified.'],
              },
            },
          }),
        );
      }
      if (url.includes('/admin/experiences')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [{ ...SAMPLE_EXPERIENCE, moderationStatus: 'PENDING' }],
              pagination: { page: 1, pageSize: 15, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'My Achievements' })).toBeInTheDocument();
      expect(screen.getByText('1st Place — National Cloud Track')).toBeInTheDocument();
    });
    expect(screen.getByText('CERT-2026-991')).toBeInTheDocument();

    unmount();

    // MEMBER cannot open /admin/analytics
    window.history.pushState({}, '', '/admin/analytics');
    const memberAdminClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const memberAttempt = render(<App queryClient={memberAdminClient} />);
    await waitFor(() => {
      expect(screen.getByText('Administrator Access Required')).toBeInTheDocument();
    });
    memberAttempt.unmount();

    // ADMIN sees Analytics Dashboard + Experience Moderation
    role = 'ADMIN';
    window.history.pushState({}, '', '/admin/analytics');
    const adminClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={adminClient} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Admin Analytics Dashboard/i }),
      ).toBeInTheDocument();
      expect(screen.getByText('Completion Rate: 37.5%')).toBeInTheDocument();
    });
    expect(screen.getByText('Ada Member')).toBeInTheDocument();
    expect(screen.getByText('Transparent Activity Score formula verified.')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: 'Moderate Experiences' })[0]!);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Experience Moderation' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    });
  });
});
