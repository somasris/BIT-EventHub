import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '@bit-event-hub/shared';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { generateOpaqueToken, timingSafeEqualStrings } from '../utils/crypto.js';
import { HttpError } from './errorHandler.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function issueCsrfCookie(res: Response, existingToken?: string): string {
  const token =
    existingToken && existingToken.length >= 20 ? existingToken : generateOpaqueToken(24);
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
  });
  return token;
}

export function clearSessionCookies(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
  });
}

function getAllowedOrigins(): Set<string> {
  return new Set(
    env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  // Defense-in-depth: if browser sends an Origin header, enforce allowlist.
  const originHeader = req.get('origin');
  if (originHeader) {
    const allowedOrigins = getAllowedOrigins();
    if (!allowedOrigins.has(originHeader)) {
      next(new HttpError(403, 'CSRF_ORIGIN_FORBIDDEN', 'Origin is not permitted.'));
      return;
    }
  }

  // Double-submit cookie check whenever an authenticated session cookie is present.
  const hasSessionCookie = Boolean(req.cookies?.[env.SESSION_COOKIE_NAME]);
  if (!hasSessionCookie) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken || !timingSafeEqualStrings(cookieToken, headerToken)) {
    next(
      new HttpError(
        403,
        'CSRF_TOKEN_INVALID',
        'Missing or invalid CSRF token for authenticated state-changing request.',
      ),
    );
    return;
  }

  next();
}
