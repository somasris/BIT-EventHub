import { publicEventListQuerySchema } from '@bit-event-hub/shared';
import { Router } from 'express';
import { validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createPublicEventsController } from './events.controller.js';

export function createPublicEventsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createPublicEventsController(getDb);

  router.get('/categories', controller.categories);
  router.get('/featured', controller.featured);
  router.get('/', validateQuery(publicEventListQuerySchema), controller.list);
  router.get('/:slug', controller.detailBySlug);

  return router;
}
