import {
  extractTextRequestSchema,
  extractUrlRequestSchema,
  extractionHistoryQuerySchema,
  saveExtractionDraftSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { createRateLimiters, type RateLimitConfig } from '../../middleware/rateLimit.middleware.js';
import { singleFileUpload } from '../../middleware/upload.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createExtractionController } from './extraction.controller.js';
import type { ExtractionServiceDeps } from './extraction.service.js';

export function createExtractionRouter(
  getDb: () => AppDbClient,
  deps: ExtractionServiceDeps,
  rateLimitConfig?: RateLimitConfig,
): Router {
  const router = Router();
  const controller = createExtractionController(getDb, deps);
  const { extractionLimiter } = createRateLimiters(rateLimitConfig);

  // Strict ADMIN-only enforcement across every extraction route
  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/status', controller.status);
  router.get('/', validateQuery(extractionHistoryQuerySchema), controller.history);
  router.get('/:id', controller.detail);

  router.post(
    '/text',
    extractionLimiter,
    validateBody(extractTextRequestSchema),
    controller.submitText,
  );
  router.post('/pdf', extractionLimiter, singleFileUpload('file'), controller.submitPdf);
  router.post('/image', extractionLimiter, singleFileUpload('file'), controller.submitImage);
  router.post(
    '/url',
    extractionLimiter,
    validateBody(extractUrlRequestSchema),
    controller.submitUrl,
  );
  router.post(
    '/spreadsheet',
    extractionLimiter,
    singleFileUpload('file'),
    controller.submitSpreadsheet,
  );

  router.post('/:id/check-duplicates', controller.checkDuplicates);
  router.post('/:id/save-draft', validateBody(saveExtractionDraftSchema), controller.saveDraft);
  router.post('/:id/discard', controller.discard);
  router.post('/:id/retry', extractionLimiter, controller.retry);

  return router;
}
