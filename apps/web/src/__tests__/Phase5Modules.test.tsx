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

const NOW = new Date().toISOString();

const SAMPLE_MEMBER = {
  id: 'member-1',
  name: 'Ada Member',
  email: 'ada@bit.edu',
  role: 'MEMBER',
  status: 'ACTIVE',
  createdVia: 'SELF_REGISTERED',
  mustChangePassword: false,
  approvedAt: NOW,
  rejectedReason: null,
  suspendedReason: null,
  createdAt: NOW,
  updatedAt: NOW,
  profile: {
    id: 'p1',
    department: 'CSE',
    yearOfStudy: 3,
    bio: null,
    skills: ['React', 'TypeScript'],
    interests: ['Hackathons'],
    updatedAt: NOW,
  },
};

const SAMPLE_ADMIN = {
  ...SAMPLE_MEMBER,
  id: 'admin-1',
  name: 'BIT Admin',
  email: 'admin@bit.edu',
  role: 'ADMIN',
  createdVia: 'ADMIN_CREATED',
};

const SAMPLE_TEAM_EVENT = {
  id: 'ev-1',
  title: 'BIT Cloud Hackathon 2026',
  slug: 'bit-cloud-hackathon-2026',
  shortDescription: 'Team hackathon at BIT.',
  description: 'Full description.',
  organiser: 'BIT Cloud Guild',
  categoryId: 'cat-1',
  category: { id: 'cat-1', name: 'Hackathons', slug: 'hackathons' },
  eligibleYears: [2, 3],
  eligibleDepartments: ['CSE'],
  eligibilityDescription: null,
  difficultyLevel: 'INTERMEDIATE',
  participationType: 'TEAM',
  minimumTeamSize: 2,
  maximumTeamSize: 4,
  registrationStartDate: null,
  registrationDeadline: null,
  eventStartDate: null,
  eventEndDate: null,
  submissionDeadline: null,
  registrationUrl: null,
  registrationFee: null,
  registrationInstructions: null,
  mode: 'HYBRID',
  venue: 'Main Auditorium',
  prizeInformation: null,
  certificateAvailable: true,
  officialWebsite: null,
  status: 'PUBLISHED',
  featured: false,
  createdById: 'admin-1',
  createdBy: { id: 'admin-1', name: 'BIT Admin' },
  createdAt: NOW,
  updatedAt: NOW,
  publishedAt: NOW,
  archivedAt: null,
};

const SAMPLE_TEAM = {
  id: 'team-1',
  eventId: 'ev-1',
  event: {
    id: 'ev-1',
    title: 'BIT Cloud Hackathon 2026',
    slug: 'bit-cloud-hackathon-2026',
    status: 'PUBLISHED',
    participationType: 'TEAM',
    minimumTeamSize: 2,
    maximumTeamSize: 4,
    registrationDeadline: null,
    eventStartDate: null,
    category: { id: 'cat-1', name: 'Hackathons', slug: 'hackathons' },
  },
  leaderId: 'member-2',
  leader: { id: 'member-2', name: 'Grace Lead', department: 'CSE', yearOfStudy: 3 },
  name: 'Cloud Pioneers',
  description: 'Looking for React and Node developers.',
  requiredSkills: ['React', 'Node.js'],
  maxMembers: 4,
  currentMemberCount: 2,
  availablePositions: 2,
  collaborationNote: null,
  status: 'OPEN',
  isMember: false,
  isLeader: false,
  myJoinRequestStatus: null,
  createdAt: NOW,
  updatedAt: NOW,
};

const SAMPLE_NOTIFICATION = {
  id: 'notif-1',
  userId: 'member-1',
  type: 'DEADLINE_APPROACHING',
  title: 'Deadline approaching: BIT Cloud Hackathon 2026',
  message: 'Registration closes in 3 days.',
  entityType: 'Event',
  entityId: 'ev-1',
  actionUrl: '/events/bit-cloud-hackathon-2026',
  isRead: false,
  readAt: null as string | null,
  createdAt: NOW,
};

const SAMPLE_PARTICIPATION = {
  id: 'part-1',
  userId: 'member-1',
  user: {
    id: 'member-1',
    name: 'Ada Member',
    email: 'ada@bit.edu',
    department: 'CSE',
    yearOfStudy: 3,
  },
  eventId: 'ev-1',
  eventTitle: 'BIT Cloud Hackathon 2026',
  categoryName: 'Hackathons',
  event: {
    id: 'ev-1',
    title: 'BIT Cloud Hackathon 2026',
    slug: 'bit-cloud-hackathon-2026',
    status: 'PUBLISHED',
    category: { id: 'cat-1', name: 'Hackathons', slug: 'hackathons' },
  },
  teamId: null,
  team: null,
  participationType: 'INDIVIDUAL',
  status: 'REGISTERED',
  registeredAt: NOW,
  participatedAt: null,
  outcome: 'Shortlisted',
  notes: 'Private member notes',
  proofReference: null,
  createdAt: NOW,
  updatedAt: NOW,
};

describe('Phase 5 Notifications, Teams & Participation Frontend Tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders notification bell unread count, team discovery, and participation tracker for MEMBER while blocking admin participation', async () => {
    window.history.pushState({}, '', '/teams/discover');
    let unreadCount = 1;
    let notifications = [SAMPLE_NOTIFICATION];

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_MEMBER } }));
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-tok' } }));
      }
      if (url.endsWith('/member/notifications/unread-count')) {
        return Promise.resolve(jsonResponse({ success: true, data: { unreadCount } }));
      }
      if (url.includes('/member/notifications') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: notifications,
              unreadCount,
              pagination: {
                page: 1,
                pageSize: 15,
                totalItems: notifications.length,
                totalPages: 1,
              },
            },
          }),
        );
      }
      if (url.includes('/member/notifications/notif-1/read') && method === 'PATCH') {
        unreadCount = 0;
        notifications = [{ ...SAMPLE_NOTIFICATION, isRead: true, readAt: NOW }];
        return Promise.resolve(
          jsonResponse({ success: true, data: { notification: notifications[0] } }),
        );
      }
      if (url.includes('/events/categories')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [
                {
                  id: 'cat-1',
                  name: 'Hackathons',
                  slug: 'hackathons',
                  description: null,
                  sortOrder: 1,
                  createdAt: NOW,
                  updatedAt: NOW,
                },
              ],
            },
          }),
        );
      }
      if (url.includes('/events')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_TEAM_EVENT],
              pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      if (url.includes('/member/teams/discover')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_TEAM],
              pagination: { page: 1, pageSize: 12, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      if (url.includes('/member/participation') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_PARTICIPATION],
              pagination: { page: 1, pageSize: 12, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    // Notification badge & Team Discovery render
    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent('1');
      expect(screen.getByText('Cloud Pioneers')).toBeInTheDocument();
    });
    expect(screen.getByText('2 open positions')).toBeInTheDocument();

    // Open Notification dropdown and mark read
    fireEvent.click(screen.getByRole('button', { name: /Notifications/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Deadline approaching: BIT Cloud Hackathon 2026'),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: /Mark "Deadline approaching: BIT Cloud Hackathon 2026" as read/i,
      }),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('notification-unread-badge')).not.toBeInTheDocument();
    });

    // Navigate to Participation tracker
    fireEvent.click(screen.getByRole('link', { name: /^Participation$/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^My Participation$/i })).toBeInTheDocument();
      expect(screen.getByText('BIT Cloud Hackathon 2026')).toBeInTheDocument();
    });
    expect(screen.getByText(/Private Notes: Private member notes/i)).toBeInTheDocument();
  });

  it('allows ADMIN to view Participation Overview & Records and blocks MEMBER from /admin/participation', async () => {
    window.history.pushState({}, '', '/admin/participation');

    const memberFetch = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_MEMBER } }));
      }
      if (url.endsWith('/member/notifications/unread-count')) {
        return Promise.resolve(jsonResponse({ success: true, data: { unreadCount: 0 } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const memberClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(<App queryClient={memberClient} />);
    await waitFor(() => {
      expect(screen.getByText(/Administrator Access Required/i)).toBeInTheDocument();
    });
    unmount();
    memberFetch.mockRestore();

    window.history.pushState({}, '', '/admin/participation');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_ADMIN } }));
      }
      if (url.endsWith('/member/notifications/unread-count')) {
        return Promise.resolve(jsonResponse({ success: true, data: { unreadCount: 0 } }));
      }
      if (url.endsWith('/admin/participation/summary')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              counts: {
                total: 3,
                INTERESTED: 1,
                REGISTERED: 1,
                PARTICIPATING: 0,
                COMPLETED: 1,
                WITHDRAWN: 0,
              },
              topEvents: [
                {
                  eventId: 'ev-1',
                  eventTitle: 'BIT Cloud Hackathon 2026',
                  categoryName: 'Hackathons',
                  participantCount: 3,
                },
              ],
            },
          }),
        );
      }
      if (url.includes('/admin/events/categories')) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [] } }));
      }
      if (url.includes('/admin/events')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [],
              pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 0 },
            },
          }),
        );
      }
      if (url.includes('/admin/participation')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [{ ...SAMPLE_PARTICIPATION, notes: null }],
              pagination: { page: 1, pageSize: 15, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Participation Overview/i })).toBeInTheDocument();
      expect(screen.getByText('BIT Cloud Hackathon 2026')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /View Participation Records/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Participation Records/i })).toBeInTheDocument();
      expect(screen.getByText('Ada Member')).toBeInTheDocument();
    });
  });
});
