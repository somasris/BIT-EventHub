import {
  createExperienceSchema,
  memberExperienceListQuerySchema,
  publicExperienceListQuerySchema,
  updateExperienceSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import {
  createMemberExperiencesController,
  createPublicExperiencesController,
} from './experiences.controller.js';

export function createPublicExperiencesRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createPublicExperiencesController(getDb);

  router.get('/', validateQuery(publicExperienceListQuerySchema), controller.list);
  router.get('/:id', controller.detail);

  return router;
}

export function createMemberExperiencesRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createMemberExperiencesController(getDb);

  router.use(requireAuth, requireRole('MEMBER', 'ADMIN'));

  router.get('/', validateQuery(memberExperienceListQuerySchema), controller.listMine);
  router.post('/', validateBody(createExperienceSchema), controller.create);
  router.get('/:id', controller.detailMine);
  router.patch('/:id', validateBody(updateExperienceSchema), controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
