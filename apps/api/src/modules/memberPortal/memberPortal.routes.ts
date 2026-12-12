import {
  createEventSuggestionSchema,
  memberCalendarQuerySchema,
  memberSuggestionListQuerySchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createMemberPortalController } from './memberPortal.controller.js';

export function createMemberPortalRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createMemberPortalController(getDb);

  router.use(requireAuth, requireRole('MEMBER', 'ADMIN'));

  router.get('/dashboard', controller.dashboard);
  router.get('/dashboard/summary', controller.dashboardSummary);
  router.get('/saved-events', controller.listSavedEvents);
  router.post('/saved-events/:eventId', controller.saveEvent);
  router.delete('/saved-events/:eventId', controller.unsaveEvent);

  router.post(
    '/event-suggestions',
    validateBody(createEventSuggestionSchema),
    controller.createSuggestion,
  );
  router.get(
    '/event-suggestions',
    validateQuery(memberSuggestionListQuerySchema),
    controller.listSuggestions,
  );
  router.get('/event-suggestions/:id', controller.detailSuggestion);

  router.get('/calendar', validateQuery(memberCalendarQuerySchema), controller.calendar);

  return router;
}
