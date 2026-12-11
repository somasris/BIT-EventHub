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

describe('Phase 1 Frontend Auth Flows & Route Protection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('redirects unauthenticated visitors from /dashboard to /login', async () => {
    window.history.pushState({}, '', '/dashboard');

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Not signed in' } },
        401,
      ),
    );

    render(<App queryClient={new QueryClient()} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Sign in to BIT Event Hub/i }),
      ).toBeInTheDocument();
    });
  });

  it('submits registration form and transitions to the pending approval screen', async () => {
    window.history.pushState({}, '', '/register');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Anon' } }, 401),
        );
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-token' } }));
      }
      if (url.endsWith('/auth/register')) {
        return Promise.resolve(
          jsonResponse(
            {
              success: true,
              data: {
                user: {
                  id: 'u1',
                  name: 'Grace Hopper',
                  email: 'grace@bit.edu',
                  role: 'MEMBER',
                  status: 'PENDING_APPROVAL',
                  createdVia: 'SELF_REGISTERED',
                  mustChangePassword: false,
                  approvedAt: null,
                  rejectedReason: null,
                  suspendedReason: null,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                  profile: null,
                },
                message: 'Pending approval',
              },
            },
            201,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    render(<App queryClient={new QueryClient()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Member Registration' })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: 'Grace Hopper' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'grace@bit.edu' },
    });
    fireEvent.change(screen.getByLabelText(/Department/i), { target: { value: 'CSE' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByLabelText(/Confirm password/i), {
      target: { value: 'Password123' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit registration/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Account Pending Approval' })).toBeInTheDocument();
    });
  });

  it('blocks regular MEMBER accounts from accessing /admin/members', async () => {
    window.history.pushState({}, '', '/admin/members');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              csrfToken: 'csrf-123',
              user: {
                id: 'm1',
                name: 'Member User',
                email: 'member@bit.edu',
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
                  yearOfStudy: 2,
                  bio: null,
                  skills: [],
                  interests: [],
                  updatedAt: new Date().toISOString(),
                },
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: false }, 404));
    });

    render(<App queryClient={new QueryClient()} />);

    await waitFor(() => {
      expect(screen.getByText('Administrator Access Required')).toBeInTheDocument();
    });
  });
});
