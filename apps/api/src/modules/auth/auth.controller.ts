import { CSRF_COOKIE_NAME } from '@bit-event-hub/shared';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { getRequestAuth, requireRequestAuth } from '../../middleware/auth.middleware.js';
import { clearSessionCookies, issueCsrfCookie } from '../../middleware/csrf.middleware.js';
import type { EmailService } from '../../services/email.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  changeAuthenticatedPassword,
  loginMember,
  logoutSession,
  registerMember,
  requestPasswordReset,
  resetPasswordWithToken,
} from './auth.service.js';

export function createAuthController(getDb: () => AppDbClient, emailService: EmailService) {
  return {
    getCsrfToken(_req: Request, res: Response): void {
      const csrfToken = issueCsrfCookie(res);
      sendSuccess(res, { csrfToken });
    },

    async register(req: Request, res: Response): Promise<void> {
      const input = req.body as RegisterInput;
      const user = await registerMember(getDb(), input, getRequestMeta(req));
      sendSuccess(
        res,
        {
          user,
          message:
            'Registration submitted successfully. An administrator must approve your account before you can sign in.',
        },
        201,
      );
    },

    async login(req: Request, res: Response): Promise<void> {
      const input = req.body as LoginInput;
      const result = await loginMember(getDb(), input, getRequestMeta(req));

      res.cookie(env.SESSION_COOKIE_NAME, result.rawSessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.COOKIE_SECURE,
        expires: result.expiresAt,
        path: '/',
      });
      const csrfToken = issueCsrfCookie(res);

      sendSuccess(res, {
        user: result.user,
        csrfToken,
      });
    },

    async logout(_req: Request, res: Response): Promise<void> {
      const auth = getRequestAuth(res);
      await logoutSession(getDb(), auth?.sessionId);
      clearSessionCookies(res);
      sendSuccess(res, { message: 'Signed out successfully.' });
    },

    me(req: Request, res: Response): void {
      const auth = requireRequestAuth(res);
      const existingCsrf = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
      const csrfToken = issueCsrfCookie(res, existingCsrf);
      sendSuccess(res, {
        user: auth.user,
        csrfToken,
      });
    },

    async forgotPassword(req: Request, res: Response): Promise<void> {
      const input = req.body as ForgotPasswordInput;
      const result = await requestPasswordReset(getDb(), emailService, input);
      sendSuccess(res, result);
    },

    async resetPassword(req: Request, res: Response): Promise<void> {
      const input = req.body as ResetPasswordInput;
      await resetPasswordWithToken(getDb(), input, getRequestMeta(req));
      sendSuccess(res, {
        message: 'Your password has been reset. You can now sign in with your new password.',
      });
    },

    async changePassword(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as ChangePasswordInput;
      const user = await changeAuthenticatedPassword(
        getDb(),
        auth.user.id,
        auth.sessionId,
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, {
        user,
        message: 'Password updated successfully.',
      });
    },
  };
}
