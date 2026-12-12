import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import type { RateLimitConfig } from '../../middleware/rateLimit.middleware.js';
import { createRateLimiters } from '../../middleware/rateLimit.middleware.js';
import { validateBody } from '../../middleware/validate.middleware.js';
import type { EmailService } from '../../services/email.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAuthController } from './auth.controller.js';

export function createAuthRouter(
  getDb: () => AppDbClient,
  emailService: EmailService,
  rateLimitConfig?: RateLimitConfig,
): Router {
  const router = Router();
  const controller = createAuthController(getDb, emailService);
  const { authLimiter, passwordResetLimiter } = createRateLimiters(rateLimitConfig);

  router.get('/csrf', controller.getCsrfToken);
  router.post('/register', authLimiter, validateBody(registerSchema), controller.register);
  router.post('/login', authLimiter, validateBody(loginSchema), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);
  router.post(
    '/forgot-password',
    passwordResetLimiter,
    validateBody(forgotPasswordSchema),
    controller.forgotPassword,
  );
  router.post(
    '/reset-password',
    passwordResetLimiter,
    validateBody(resetPasswordSchema),
    controller.resetPassword,
  );
  router.post(
    '/change-password',
    requireAuth,
    authLimiter,
    validateBody(changePasswordSchema),
    controller.changePassword,
  );

  return router;
}
