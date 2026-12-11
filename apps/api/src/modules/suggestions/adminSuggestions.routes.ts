import {
  adminApproveSuggestionSchema,
  adminRejectSuggestionSchema,
  adminSuggestionListQuerySchema,
  adminUpdateEventSuggestionSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAdminSuggestionsController } from './adminSuggestions.controller.js';

export function createAdminSuggestionsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAdminSuggestionsController(getDb);

  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/', validateQuery(adminSuggestionListQuerySchema), controller.list);
  router.get('/:id', controller.detail);
  router.patch('/:id', validateBody(adminUpdateEventSuggestionSchema), controller.update);
  router.post('/:id/approve', validateBody(adminApproveSuggestionSchema), controller.approve);
  router.post('/:id/reject', validateBody(adminRejectSuggestionSchema), controller.reject);

  return router;
}
