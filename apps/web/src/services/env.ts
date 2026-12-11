import { API_BASE_PATH, APP_NAME } from '@bit-event-hub/shared';

export const webEnv = {
  appName: import.meta.env.VITE_APP_NAME || APP_NAME,
  apiBaseUrl: (
    import.meta.env.VITE_API_BASE_URL || `http://localhost:4000${API_BASE_PATH}`
  ).replace(/\/+$/, ''),
} as const;
