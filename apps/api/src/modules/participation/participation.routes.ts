import {
  createParticipationSchema,
  memberParticipationListQuerySchema,
  updateParticipationSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createMemberParticipationController } from './participation.controller.js';

export function createParticipationRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createMemberParticipationController(getDb);

  router.use(requireAuth, requireRole('MEMBER', 'ADMIN'));

  router.post('/', validateBody(createParticipationSchema), controller.create);
  router.get('/', validateQuery(memberParticipationListQuerySchema), controller.list);
  router.get('/:id', controller.detail);
  router.patch('/:id', validateBody(updateParticipationSchema), controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
