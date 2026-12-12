import {
  adminCorrectParticipationSchema,
  adminParticipationListQuerySchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAdminParticipationController } from './participation.controller.js';

export function createAdminParticipationRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAdminParticipationController(getDb);

  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/summary', controller.summary);
  router.get('/', validateQuery(adminParticipationListQuerySchema), controller.list);
  router.patch('/:id', validateBody(adminCorrectParticipationSchema), controller.correct);

  return router;
}
