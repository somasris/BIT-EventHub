import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

describe('Web App Foundation & Public Landing Page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders the BIT Event Hub landing page and displays API health status', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: false,
              error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }

      if (url.includes('/events/featured') || url.includes('/events/categories')) {
        return Promise.resolve(
          new Response(JSON.stringify({ success: true, data: { items: [] } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      if (url.includes('/events')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: true,
              data: {
                items: [],
                pagination: { page: 1, pageSize: 6, totalItems: 0, totalPages: 0 },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              status: 'ok',
              service: 'bit-event-hub-api',
              version: '0.1.0',
              environment: 'test',
              timestamp: new Date().toISOString(),
              uptimeSeconds: 0.42,
              database: {
                status: 'not_configured',
              },
            },
            meta: {
              timestamp: new Date().toISOString(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });

    render(<App queryClient={new QueryClient()} />);

    expect(
      screen.getByRole('heading', { name: /Discover Hackathons, Workshops/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('API Connectivity Check')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('OK')).toBeInTheDocument();
    });

    expect(screen.getByText('not_configured')).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalled();
  });
});
