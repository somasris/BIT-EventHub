import {
  adminApproveOrRejectExperienceSchema,
  adminExperienceListQuerySchema,
  adminRemoveExperienceSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAdminExperiencesController } from './experiences.controller.js';

export function createAdminExperiencesRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAdminExperiencesController(getDb);

  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/', validateQuery(adminExperienceListQuerySchema), controller.list);
  router.get('/:id', controller.detail);
  router.post(
    '/:id/approve',
    validateBody(adminApproveOrRejectExperienceSchema),
    controller.approve,
  );
  router.post('/:id/reject', validateBody(adminApproveOrRejectExperienceSchema), controller.reject);
  router.post('/:id/remove', validateBody(adminRemoveExperienceSchema), controller.remove);

  return router;
}
