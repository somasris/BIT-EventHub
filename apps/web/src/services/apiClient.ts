import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  healthResponseSchema,
  type HealthPayload,
} from '@bit-event-hub/shared';
import { webEnv } from './env';

export interface ApiValidationDetail {
  field?: string;
  message: string;
  code?: string;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiValidationDetail[];
  public readonly data?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code = 'API_ERROR',
    details?: ApiValidationDetail[],
    data?: unknown,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.data = data;
  }
}

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }

  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return undefined;
}

async function ensureCsrfToken(): Promise<string | undefined> {
  const existing = readCookie(CSRF_COOKIE_NAME);
  if (existing) {
    return existing;
  }

  try {
    const res = await fetch(`${webEnv.apiBaseUrl}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return undefined;
    }
    const body = (await res.json()) as { success?: boolean; data?: { csrfToken?: string } };
    return body.data?.csrfToken ?? readCookie(CSRF_COOKIE_NAME);
  } catch {
    return undefined;
  }
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  if (
    options.body !== undefined &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  if (MUTATION_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      headers.set(CSRF_HEADER_NAME, csrfToken);
    }
  }

  const response = await fetch(`${webEnv.apiBaseUrl}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  let rawBody: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    rawBody = await response.json();
  }

  if (!response.ok) {
    const errPayload = rawBody as {
      error?: { code?: string; message?: string; details?: ApiValidationDetail[] };
      data?: unknown;
    } | null;

    throw new ApiClientError(
      errPayload?.error?.message ?? `Request failed with HTTP ${response.status}`,
      response.status,
      errPayload?.error?.code ?? 'HTTP_ERROR',
      errPayload?.error?.details,
      errPayload?.data,
    );
  }

  const successPayload = rawBody as { success?: boolean; data?: T } | null;
  if (!successPayload || successPayload.success !== true || successPayload.data === undefined) {
    throw new ApiClientError(
      'Unexpected API response format.',
      response.status,
      'INVALID_RESPONSE',
    );
  }

  return successPayload.data;
}

export async function fetchApiHealth(): Promise<HealthPayload> {
  const response = await fetch(`${webEnv.apiBaseUrl}/health`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new ApiClientError(
      `Health endpoint returned HTTP ${response.status}`,
      response.status,
      'HEALTH_CHECK_FAILED',
    );
  }

  const rawBody: unknown = await response.json();
  const parsed = healthResponseSchema.parse(rawBody);
  return parsed.data;
}
