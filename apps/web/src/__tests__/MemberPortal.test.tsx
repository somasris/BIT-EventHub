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

const SAMPLE_MEMBER = {
  id: 'member-1',
  name: 'Ada Member',
  email: 'ada@bit.edu',
  role: 'MEMBER',
  status: 'ACTIVE',
  createdVia: 'SELF_REGISTERED',
  mustChangePassword: false,
  approvedAt: new Date().toISOString(),
  rejectedReason: null,
  suspendedReason: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  profile: {
    id: 'p1',
    department: 'CSE',
    yearOfStudy: 3,
    bio: null,
    skills: [],
    interests: [],
    updatedAt: new Date().toISOString(),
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

const NOW = new Date();
const CLOSING_SOON_DATE = new Date(NOW.getTime() + 2 * 86400_000).toISOString();
const START_DATE = new Date(NOW.getTime() + 5 * 86400_000).toISOString();

const SAMPLE_EVENT = {
  id: 'ev-1',
  title: 'BIT AI Hackathon 2026',
  slug: 'bit-ai-hackathon-2026',
  shortDescription: 'Build applied AI solutions in 24 hours.',
  description: 'Full event description for BIT AI Hackathon 2026.',
  organiser: 'BIT AI Guild',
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
  registrationDeadline: CLOSING_SOON_DATE,
  eventStartDate: START_DATE,
  eventEndDate: null,
  submissionDeadline: null,
  registrationUrl: 'https://bit.edu/ai-hack',
  registrationFee: null,
  registrationInstructions: null,
  mode: 'HYBRID',
  venue: 'Main Auditorium',
  prizeInformation: null,
  certificateAvailable: true,
  officialWebsite: 'https://bit.edu/ai-hack',
  status: 'PUBLISHED',
  featured: true,
  createdById: 'admin-1',
  createdBy: { id: 'admin-1', name: 'BIT Admin' },
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  publishedAt: NOW.toISOString(),
  archivedAt: null,
};

const SAMPLE_SUGGESTION = {
  id: 'sug-1',
  submittedById: 'member-1',
  submittedBy: { id: 'member-1', name: 'Ada Member', email: 'ada@bit.edu' },
  title: 'National Robotics Challenge',
  organiser: 'Robotics Society',
  description: 'Inter-college robotics competition.',
  officialUrl: 'https://robotics.example.org',
  registrationUrl: 'https://robotics.example.org/apply',
  eventStartDate: START_DATE,
  eventEndDate: null,
  registrationDeadline: CLOSING_SOON_DATE,
  categoryId: 'cat-1',
  category: { id: 'cat-1', name: 'Hackathons', slug: 'hackathons' },
  additionalInfo: null,
  status: 'PENDING',
  adminReason: null,
  reviewedById: null,
  reviewedBy: null,
  reviewedAt: null,
  approvedEventId: null,
  approvedEvent: null,
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
};

describe('Phase 4 Member Dashboard, Saved Events, Suggestions & Calendar Frontend Tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('prompts public visitors to sign in when clicking Save and hides member/admin nav links', async () => {
    window.history.pushState({}, '', '/events');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Anon' } }, 401),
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
                  eventCount: 1,
                  createdAt: NOW.toISOString(),
                  updatedAt: NOW.toISOString(),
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
              items: [SAMPLE_EVENT],
              pagination: { page: 1, pageSize: 12, totalItems: 1, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByText('BIT AI Hackathon 2026')).toBeInTheDocument();
    });

    // Member & Admin navigation links are hidden for public visitors
    expect(screen.queryByRole('link', { name: /^Saved Events$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Calendar$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review Suggestions/i })).not.toBeInTheDocument();

    // Registration status badge and external Register link are shown on card
    expect(screen.getByText('Closing Soon')).toBeInTheDocument();
    const registerLinks = screen.getAllByRole('link', { name: /^Register$/i });
    expect(
      registerLinks.some((link) => link.getAttribute('href') === 'https://bit.edu/ai-hack'),
    ).toBe(true);

    // Clicking Save shows sign-in prompt
    fireEvent.click(screen.getByRole('button', { name: /Save BIT AI Hackathon 2026/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sign in required/i)).toBeInTheDocument();
    });
  });

  it('renders Member Dashboard, Saved Events removal, Suggestion submission, and Event Calendar for MEMBER', async () => {
    window.history.pushState({}, '', '/dashboard');
    let savedList = [
      {
        id: 'sav-1',
        eventId: 'ev-1',
        userId: 'member-1',
        createdAt: NOW.toISOString(),
        isAvailable: true,
        event: SAMPLE_EVENT,
      },
    ];
    const suggestionsList = [SAMPLE_SUGGESTION];

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_MEMBER } }));
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-tok' } }));
      }
      if (url.endsWith('/member/dashboard')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              counts: {
                totalPublishedEvents: 4,
                upcomingEventsCount: 2,
                savedEventsCount: savedList.length,
                closingSoonCount: 1,
                mySuggestionsCount: suggestionsList.length,
                pendingSuggestionsCount: 1,
              },
              upcomingOpportunities: [SAMPLE_EVENT],
              recentlyAdded: [SAMPLE_EVENT],
              closingSoon: [SAMPLE_EVENT],
              happeningSoon: [SAMPLE_EVENT],
              myActivity: {
                recentSavedEvents: savedList,
                recentSuggestions: suggestionsList,
                participationRecords: [],
              },
            },
          }),
        );
      }
      if (url.endsWith('/member/saved-events') && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: { items: savedList } }));
      }
      if (url.includes('/member/saved-events/ev-1') && method === 'DELETE') {
        savedList = [];
        return Promise.resolve(
          jsonResponse({ success: true, data: { message: 'Removed from saved events.' } }),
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
                  eventCount: 1,
                  createdAt: NOW.toISOString(),
                  updatedAt: NOW.toISOString(),
                },
              ],
            },
          }),
        );
      }
      if (url.endsWith('/member/event-suggestions') && method === 'POST') {
        const created = {
          ...SAMPLE_SUGGESTION,
          id: 'sug-2',
          title: 'Campus Open Source Day',
        };
        suggestionsList.unshift(created);
        return Promise.resolve(
          jsonResponse({ success: true, data: { suggestion: created, message: 'Submitted' } }, 201),
        );
      }
      if (url.includes('/member/event-suggestions') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: suggestionsList,
              pagination: {
                page: 1,
                pageSize: 10,
                totalItems: suggestionsList.length,
                totalPages: 1,
              },
            },
          }),
        );
      }
      if (url.includes('/member/calendar')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              year: NOW.getFullYear(),
              month: NOW.getMonth() + 1,
              events: [SAMPLE_EVENT],
              upcomingEvents: [SAMPLE_EVENT],
              undatedEventsCount: 1,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    // Member Dashboard renders welcome, stats, sections, and hides Admin nav
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back, Ada Member/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Upcoming Opportunities')).toBeInTheDocument();
    expect(screen.getByText('Recently Added')).toBeInTheDocument();
    expect(screen.getByText('My Activity')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review Suggestions/i })).not.toBeInTheDocument();

    // Navigate to Saved Events and remove saved item
    fireEvent.click(screen.getAllByRole('link', { name: /^Saved Events$/i })[0]!);
    await waitFor(() => {
      expect(screen.getByText('BIT AI Hackathon 2026')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /^Saved Events$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    await waitFor(() => {
      expect(screen.getByText(/No saved events yet/i)).toBeInTheDocument();
    });

    // Navigate to My Suggestions -> Suggest an Event -> Submit minimal title-only form
    fireEvent.click(screen.getByRole('link', { name: /^My Suggestions$/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /My Event Suggestions/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('link', { name: /Suggest an Event/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Suggest an Event/i })).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Event Title/i), {
      target: { value: 'Campus Open Source Day' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Suggestion/i }));

    await waitFor(() => {
      expect(screen.getByText('Campus Open Source Day')).toBeInTheDocument();
    });

    // Navigate to Event Calendar
    fireEvent.click(screen.getByRole('link', { name: /^Calendar$/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Event Calendar$/i })).toBeInTheDocument();
      expect(
        screen.getByText(/1 published event does not have scheduled dates yet/i),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText(/BIT AI Hackathon 2026/i).length).toBeGreaterThanOrEqual(1);
  });

  it('allows ADMIN to view and approve a member suggestion into a DRAFT event', async () => {
    window.history.pushState({}, '', '/admin/suggestions');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_ADMIN } }));
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-admin' } }));
      }
      if (url.includes('/admin/events/categories')) {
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
                  createdAt: NOW.toISOString(),
                  updatedAt: NOW.toISOString(),
                },
              ],
            },
          }),
        );
      }
      if (url.endsWith('/admin/event-suggestions/sug-1/approve') && method === 'POST') {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              suggestion: {
                ...SAMPLE_SUGGESTION,
                status: 'APPROVED',
                approvedEventId: 'ev-draft-1',
              },
              event: {
                ...SAMPLE_EVENT,
                id: 'ev-draft-1',
                title: 'National Robotics Challenge',
                status: 'DRAFT',
                publishedAt: null,
              },
              message: 'Suggestion approved and saved as an unpublished event draft.',
            },
          }),
        );
      }
      if (url.endsWith('/admin/event-suggestions/sug-1')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { suggestion: SAMPLE_SUGGESTION } }),
        );
      }
      if (url.includes('/admin/event-suggestions')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_SUGGESTION],
              pagination: { page: 1, pageSize: 15, totalItems: 1, totalPages: 1 },
              counts: { total: 1, PENDING: 1, APPROVED: 0, REJECTED: 0 },
            },
          }),
        );
      }
      if (url.endsWith('/admin/events/ev-draft-1')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              event: {
                ...SAMPLE_EVENT,
                id: 'ev-draft-1',
                title: 'National Robotics Challenge',
                status: 'DRAFT',
                publishedAt: null,
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Event Suggestions Management/i }),
      ).toBeInTheDocument();
      expect(screen.getByText('National Robotics Challenge')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /^Review$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Untrusted Content Safeguard/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Approve & Create Draft Event/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'National Robotics Challenge' }),
      ).toBeInTheDocument();
      expect(screen.getByText('DRAFT')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Publish Event/i })).toBeInTheDocument();
    });
  });
});
