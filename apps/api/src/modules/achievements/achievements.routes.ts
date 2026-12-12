import {
  createAchievementSchema,
  memberAchievementListQuerySchema,
  updateAchievementSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAchievementsController } from './achievements.controller.js';

export function createAchievementsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAchievementsController(getDb);

  router.use(requireAuth, requireRole('MEMBER', 'ADMIN'));

  router.get('/', validateQuery(memberAchievementListQuerySchema), controller.listMine);
  router.post('/', validateBody(createAchievementSchema), controller.create);
  router.get('/:id', controller.detailMine);
  router.patch('/:id', validateBody(updateAchievementSchema), controller.update);
  router.delete('/:id', controller.remove);

  return router;
}

export function createPublicMembersShowcaseRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAchievementsController(getDb);

  router.get('/:id/showcase', controller.publicShowcase);

  return router;
}
