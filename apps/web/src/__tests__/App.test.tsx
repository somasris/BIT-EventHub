import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

describe('Web App Foundation Shell', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the BIT Event Hub shell and displays API health status', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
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

    render(<App queryClient={new QueryClient()} />);

    expect(screen.getByRole('heading', { name: 'BIT Event Hub' })).toBeInTheDocument();
    expect(screen.getByText('API Connectivity Check')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('OK')).toBeInTheDocument();
    });

    expect(screen.getByText('not_configured')).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
