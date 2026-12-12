import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ThemeToggle } from '../components/ThemeToggle';
import { ThemeProvider } from '../features/theme/ThemeContext';
import { THEME_STORAGE_KEY } from '../features/theme/useTheme';

type MatchMediaListener = (event: MediaQueryListEvent) => void;

function mockMatchMedia(initialDark: boolean) {
  let matches = initialDark;
  const listeners = new Set<MatchMediaListener>();

  const mql = {
    get matches() {
      return matches;
    },
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: (_type: string, cb: MatchMediaListener) => {
      listeners.add(cb);
    },
    removeEventListener: (_type: string, cb: MatchMediaListener) => {
      listeners.delete(cb);
    },
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation(() => mql),
  );

  return {
    emitChange(nextDark: boolean) {
      matches = nextDark;
      const event = {
        matches: nextDark,
        media: '(prefers-color-scheme: dark)',
      } as MediaQueryListEvent;
      for (const listener of listeners) {
        listener(event);
      }
    },
  };
}

function stubPublicAppFetch() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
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
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
  });
}

describe('Light / Dark / System Theme Support', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.theme;
    document.documentElement.style.colorScheme = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.history.pushState({}, '', '/');
  });

  it('defaults to system preference and updates live when OS color scheme changes', () => {
    const media = mockMatchMedia(false);

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    const lightBtn = screen.getByRole('button', { name: 'Light theme' });
    const darkBtn = screen.getByRole('button', { name: 'Dark theme' });
    const systemBtn = screen.getByRole('button', { name: 'System theme' });

    expect(systemBtn).toHaveAttribute('aria-pressed', 'true');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(darkBtn).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('light');

    act(() => {
      media.emitChange(true);
    });

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('switches between Light, Dark, and System modes and persists preference across remounts', () => {
    mockMatchMedia(false);

    const { unmount } = render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    unmount();

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('keeps the header theme toggle accessible and preserves theme across page navigation', async () => {
    mockMatchMedia(false);
    stubPublicAppFetch();

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(<App queryClient={queryClient} />);

    const darkButton = await screen.findByRole('button', { name: 'Dark theme' });
    fireEvent.click(darkButton);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    const signInLinks = screen.getAllByRole('link', { name: 'Sign in' });
    const firstSignInLink = signInLinks[0];
    expect(firstSignInLink).toBeDefined();
    if (firstSignInLink) {
      fireEvent.click(firstSignInLink);
    }

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Sign in to BIT Event Hub/i }),
      ).toBeInTheDocument();
    });

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
