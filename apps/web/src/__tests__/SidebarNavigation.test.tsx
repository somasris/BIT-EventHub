import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_MEMBER = {
  id: 'member-1',
  name: 'Ada Member',
  email: 'ada@bit.edu',
  role: 'MEMBER' as const,
  status: 'ACTIVE' as const,
  mustChangePassword: false,
  lastLoginAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  profile: {
    department: 'CSE',
    yearOfStudy: 3,
    bio: null,
    skills: ['TypeScript'],
    interests: ['Hackathons'],
    githubUrl: null,
    linkedinUrl: null,
  },
};

const SAMPLE_ADMIN = {
  ...SAMPLE_MEMBER,
  id: 'admin-1',
  name: 'Prof Admin',
  email: 'admin@bit.edu',
  role: 'ADMIN' as const,
};

function setupFetchMock(role: 'PUBLIC' | 'MEMBER' | 'ADMIN') {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/auth/me')) {
      if (role === 'PUBLIC') {
        return Promise.resolve(jsonResponse({ success: false }, 401));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: { user: role === 'ADMIN' ? SAMPLE_ADMIN : SAMPLE_MEMBER },
        }),
      );
    }
    if (url.endsWith('/member/notifications/unread-count')) {
      return Promise.resolve(jsonResponse({ success: true, data: { unreadCount: 2 } }));
    }
    if (url.includes('/events')) {
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: {
            items: [],
            categories: [],
            counts: { total: 0, DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0, upcomingDeadlines: 0 },
            recentEvents: [],
            pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1 },
          },
        }),
      );
    }
    if (url.includes('/member/dashboard')) {
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: {
            dashboard: {
              member: { name: 'Ada Member', department: 'CSE', yearOfStudy: 3 },
              counts: {
                totalPublishedEvents: 0,
                upcomingEventsCount: 0,
                savedEventsCount: 0,
                closingSoonCount: 0,
                mySuggestionsCount: 0,
                pendingSuggestionsCount: 0,
              },
              upcomingOpportunities: [],
              recentlyAddedEvents: [],
              closingSoonEvents: [],
              recentSavedEvents: [],
              recentSuggestions: [],
              recentParticipations: [],
              phase6Summary: {
                totalAchievements: 0,
                publishedExperiencesCount: 0,
                pendingExperiencesCount: 0,
                participationsTotal: 0,
                completedParticipationsCount: 0,
                recentAchievements: [],
                recentExperiences: [],
              },
            },
          },
        }),
      );
    }
    if (url.includes('/admin/members')) {
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: {
            items: [],
            counts: { total: 0, PENDING_APPROVAL: 0, ACTIVE: 0, SUSPENDED: 0, REJECTED: 0 },
            pagination: { page: 1, pageSize: 5, totalItems: 0, totalPages: 1 },
          },
        }),
      );
    }
    return Promise.resolve(jsonResponse({ success: true, data: {} }));
  });
}

describe('Sidebar Navigation & Monochrome UI Refinement Tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('shows only Discover navigation and monochrome auth actions for public visitors', async () => {
    window.history.pushState({}, '', '/login');
    setupFetchMock('PUBLIC');

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    const sidebar = screen.getByRole('complementary', { name: 'Sidebar navigation' });
    expect(within(sidebar).getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Explore Events' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Experiences' })).toBeInTheDocument();

    expect(within(sidebar).queryByRole('link', { name: 'My Dashboard' })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'Overview' })).not.toBeInTheDocument();

    const submitBtn = await screen.findByRole('button', { name: 'Sign in' });
    expect(submitBtn.className).toContain('bg-slate-950');
    expect(submitBtn.className).not.toContain('bg-blue-');
  });

  it('organizes member sidebar links, highlights active neutral link, and hides admin console for MEMBER', async () => {
    window.history.pushState({}, '', '/dashboard');
    setupFetchMock('MEMBER');

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back, Ada Member/i }),
      ).toBeInTheDocument();
    });

    const sidebar = screen.getByRole('complementary', { name: 'Sidebar navigation' });
    const memberLabels = [
      'My Dashboard',
      'Saved Events',
      'Calendar',
      'My Suggestions',
      'Teams',
      'Participation',
      'Achievements',
      'Profile',
    ];
    for (const label of memberLabels) {
      expect(within(sidebar).getByRole('link', { name: label })).toBeInTheDocument();
    }

    const activeDashboard = within(sidebar).getByRole('link', { name: 'My Dashboard' });
    expect(activeDashboard).toHaveAttribute('aria-current', 'page');
    expect(activeDashboard.className).toContain('bg-slate-100');
    expect(activeDashboard.className).not.toContain('bg-blue-');

    // Admin links remain hidden
    expect(within(sidebar).queryByRole('link', { name: 'Overview' })).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole('link', { name: 'Member Management' }),
    ).not.toBeInTheDocument();

    // Header has notifications, user profile link, sign out
    expect(screen.getByRole('button', { name: /Notifications/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign out/i })).toBeInTheDocument();
  });

  it('displays full Admin Console section only to ADMIN and toggles mobile drawer closed on navigation', async () => {
    window.history.pushState({}, '', '/admin');
    setupFetchMock('ADMIN');

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Admin Console' })).toBeInTheDocument();
    });

    const sidebar = screen.getByRole('complementary', { name: 'Sidebar navigation' });
    const adminLabels = [
      'Overview',
      'Event Management',
      'Smart Extraction',
      'Review Suggestions',
      'Member Tracking',
      'Experience Moderation',
      'Analytics',
      'Member Management',
    ];
    for (const label of adminLabels) {
      expect(within(sidebar).getByRole('link', { name: label })).toBeInTheDocument();
    }

    expect(within(sidebar).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Open mobile navigation drawer and close it via navigation
    const openBtn = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(openBtn);

    const drawer = screen.getByRole('dialog', { name: 'Mobile navigation drawer' });
    expect(drawer).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('link', { name: 'Event Management' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Mobile navigation drawer' }),
      ).not.toBeInTheDocument();
    });
  });
});
