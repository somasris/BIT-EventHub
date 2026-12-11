import type { AuthRole, AuthUserDto } from '@bit-event-hub/shared';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import type { AppDbClient } from '../services/prisma.service.js';
import { hashToken } from '../utils/crypto.js';
import { toAuthUserDto } from '../utils/userMapper.js';
import { HttpError } from './errorHandler.js';

export interface AuthenticatedContext {
  sessionId: string;
  user: AuthUserDto;
}

export function setRequestAuth(res: Response, auth: AuthenticatedContext): void {
  res.locals.auth = auth;
}

export function getRequestAuth(res: Response): AuthenticatedContext | undefined {
  return res.locals.auth as AuthenticatedContext | undefined;
}

export function requireRequestAuth(res: Response): AuthenticatedContext {
  const auth = getRequestAuth(res);
  if (!auth) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  return auth;
}

export function createAuthenticateMiddleware(getDb: () => AppDbClient) {
  return async function attachAuthSession(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      next();
      return;
    }

    try {
      const db = getDb();
      const tokenHash = hashToken(rawToken);
      const session = await db.authSession.findUnique({
        where: { tokenHash },
        include: {
          user: {
            include: {
              profile: true,
            },
          },
        },
      });

      const now = new Date();
      if (!session || session.revokedAt !== null || session.expiresAt <= now) {
        res.clearCookie(env.SESSION_COOKIE_NAME, {
          httpOnly: true,
          sameSite: 'lax',
          secure: env.COOKIE_SECURE,
          path: '/',
        });
        next();
        return;
      }

      if (session.user.status !== 'ACTIVE') {
        await db.authSession.update({
          where: { id: session.id },
          data: { revokedAt: now },
        });
        res.clearCookie(env.SESSION_COOKIE_NAME, {
          httpOnly: true,
          sameSite: 'lax',
          secure: env.COOKIE_SECURE,
          path: '/',
        });
        next();
        return;
      }

      setRequestAuth(res, {
        sessionId: session.id,
        user: toAuthUserDto(session.user),
      });

      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAuth(_req: Request, res: Response, next: NextFunction): void {
  const auth = getRequestAuth(res);
  if (!auth || auth.user.status !== 'ACTIVE') {
    next(new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.'));
    return;
  }

  next();
}

export function requireRole(...allowedRoles: AuthRole[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const auth = getRequestAuth(res);
    if (!auth || auth.user.status !== 'ACTIVE') {
      next(
        new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.'),
      );
      return;
    }

    if (!allowedRoles.includes(auth.user.role)) {
      next(new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
