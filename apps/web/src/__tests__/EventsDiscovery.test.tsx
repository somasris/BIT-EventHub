import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_EVENT = {
  id: 'ev-1',
  title: 'BIT Cloud Hackathon 2026',
  slug: 'bit-cloud-hackathon-2026',
  shortDescription: 'Build resilient cloud-native systems in 24 hours.',
  description: 'Full details for BIT Cloud Hackathon 2026.',
  organiser: 'BIT Cloud Guild',
  categoryId: 'cat-1',
  category: { id: 'cat-1', name: 'Hackathons', slug: 'hackathons' },
  eligibleYears: [2, 3],
  eligibleDepartments: ['CSE', 'IT'],
  eligibilityDescription: null,
  difficultyLevel: 'INTERMEDIATE',
  participationType: 'TEAM',
  minimumTeamSize: 2,
  maximumTeamSize: 4,
  registrationStartDate: null,
  registrationDeadline: new Date(Date.now() + 3 * 86400_000).toISOString(),
  eventStartDate: new Date(Date.now() + 7 * 86400_000).toISOString(),
  eventEndDate: null,
  submissionDeadline: null,
  registrationUrl: 'https://bit.edu/cloud-hack',
  registrationFee: null,
  registrationInstructions: null,
  mode: 'HYBRID',
  venue: 'Auditorium Block B',
  prizeInformation: null,
  certificateAvailable: true,
  officialWebsite: null,
  status: 'PUBLISHED',
  featured: true,
  createdById: 'admin-1',
  createdBy: { id: 'admin-1', name: 'Lead Admin' },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  publishedAt: new Date().toISOString(),
  archivedAt: null,
};

describe('Phase 2 Public Event Discovery & Admin Event UI', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders Explore Events page with published event cards', async () => {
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
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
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

    render(<App queryClient={new QueryClient()} />);

    await waitFor(() => {
      expect(screen.getByText('BIT Cloud Hackathon 2026')).toBeInTheDocument();
    });
    expect(screen.getByText('By BIT Cloud Guild')).toBeInTheDocument();
  });

  it('renders Event Detail page with "Not specified" for missing optional fields', async () => {
    window.history.pushState({}, '', '/events/bit-cloud-hackathon-2026');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Anon' } }, 401),
        );
      }
      if (url.includes('/events/bit-cloud-hackathon-2026')) {
        return Promise.resolve(jsonResponse({ success: true, data: { event: SAMPLE_EVENT } }));
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    render(<App queryClient={new QueryClient()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'BIT Cloud Hackathon 2026' })).toBeInTheDocument();
    });

    expect(screen.getByRole('link', { name: /Register on Official Portal/i })).toHaveAttribute(
      'href',
      'https://bit.edu/cloud-hack',
    );
    expect(screen.getAllByText('Not specified').length).toBeGreaterThanOrEqual(3);
  });

  it('renders Admin Create Event form with all 6 grouped sections for ADMIN users', async () => {
    window.history.pushState({}, '', '/admin/events/new');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              csrfToken: 'csrf-admin',
              user: {
                id: 'admin-1',
                name: 'Lead Admin',
                email: 'admin@bit.edu',
                role: 'ADMIN',
                status: 'ACTIVE',
                createdVia: 'ADMIN_CREATED',
                mustChangePassword: false,
                approvedAt: new Date().toISOString(),
                rejectedReason: null,
                suspendedReason: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                profile: null,
              },
            },
          }),
        );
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
                  eventCount: 0,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              ],
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    render(<App queryClient={new QueryClient()} />);

    await waitFor(() => {
      expect(screen.getByText('1. Basic Information')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Create Event' })).toBeInTheDocument();
    expect(screen.getByText('2. Eligibility')).toBeInTheDocument();
    expect(screen.getByText('3. Participation')).toBeInTheDocument();
    expect(screen.getByText('4. Important Dates')).toBeInTheDocument();
    expect(screen.getByText('5. Registration')).toBeInTheDocument();
    expect(screen.getByText('6. Event Details')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save as Draft' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish Event' })).toBeInTheDocument();
  });
});
