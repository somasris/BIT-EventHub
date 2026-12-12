import { adminAnalyticsQuerySchema } from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAnalyticsController } from './analytics.controller.js';

export function createAdminAnalyticsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAnalyticsController(getDb);

  router.use(requireAuth, requireRole('ADMIN'));
  router.get('/', validateQuery(adminAnalyticsQuerySchema), controller.summary);

  return router;
}
