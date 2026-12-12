import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export interface RateLimitConfig {
  enabled?: boolean;
  authMax?: number;
  passwordResetMax?: number;
  extractionMax?: number;
  uploadMax?: number;
  windowMs?: number;
}

function noopMiddleware(_req: Request, _res: Response, next: NextFunction): void {
  next();
}

export function createRateLimiters(config: RateLimitConfig = {}) {
  const enabled = config.enabled ?? env.RATE_LIMIT_ENABLED;
  if (!enabled) {
    return {
      authLimiter: noopMiddleware,
      passwordResetLimiter: noopMiddleware,
      extractionLimiter: noopMiddleware,
      uploadLimiter: noopMiddleware,
    };
  }

  const windowMs = config.windowMs ?? 15 * 60 * 1000;

  const authLimiter = rateLimit({
    windowMs,
    max: config.authMax ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please wait before trying again.',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    },
  });

  const passwordResetLimiter = rateLimit({
    windowMs,
    max: config.passwordResetMax ?? 8,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many password reset requests. Please wait before trying again.',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    },
  });

  const extractionLimiter = rateLimit({
    windowMs,
    max: config.extractionMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many extraction requests. Please wait before submitting another source.',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    },
  });

  const uploadLimiter = rateLimit({
    windowMs,
    max: config.uploadMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many file upload attempts. Please wait before uploading another file.',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    },
  });

  return { authLimiter, passwordResetLimiter, extractionLimiter, uploadLimiter };
}
