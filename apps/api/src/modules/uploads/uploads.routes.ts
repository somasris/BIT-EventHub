import { MAX_ACHIEVEMENT_PROOF_BYTES, MAX_EXPERIENCE_IMAGE_BYTES } from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { createRateLimiters, type RateLimitConfig } from '../../middleware/rateLimit.middleware.js';
import { singleFileUpload } from '../../middleware/upload.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createUploadsController } from './uploads.controller.js';

export function createUploadsRouter(
  getDb: () => AppDbClient,
  rateLimitConfig?: RateLimitConfig,
): Router {
  const router = Router();
  const controller = createUploadsController(getDb);
  const { uploadLimiter } = createRateLimiters(rateLimitConfig);

  router.post(
    '/achievement-proof',
    requireAuth,
    requireRole('MEMBER', 'ADMIN'),
    uploadLimiter,
    singleFileUpload('file', MAX_ACHIEVEMENT_PROOF_BYTES),
    controller.uploadAchievementProof,
  );

  router.post(
    '/experience-image',
    requireAuth,
    requireRole('MEMBER', 'ADMIN'),
    uploadLimiter,
    singleFileUpload('file', MAX_EXPERIENCE_IMAGE_BYTES),
    controller.uploadExperienceImage,
  );

  router.get('/:id', controller.serveAsset);

  return router;
}
