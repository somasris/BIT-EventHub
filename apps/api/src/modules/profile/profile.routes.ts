import { updateMyProfileSchema } from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validateBody } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createProfileController } from './profile.controller.js';

export function createProfileRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createProfileController(getDb);

  router.use(requireAuth);
  router.get('/', controller.getMe);
  router.patch('/', validateBody(updateMyProfileSchema), controller.updateMe);

  return router;
}
