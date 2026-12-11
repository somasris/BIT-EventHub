import {
  adminEventListQuerySchema,
  createEventCategorySchema,
  createEventSchema,
  updateEventCategorySchema,
  updateEventSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createAdminEventsController } from './events.controller.js';

export function createAdminEventsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createAdminEventsController(getDb);

  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/dashboard', controller.dashboard);
  router.get('/categories', controller.listCategories);
  router.post('/categories', validateBody(createEventCategorySchema), controller.createCategory);
  router.patch(
    '/categories/:id',
    validateBody(updateEventCategorySchema),
    controller.updateCategory,
  );
  router.delete('/categories/:id', controller.deleteCategory);

  router.get('/', validateQuery(adminEventListQuerySchema), controller.list);
  router.post('/', validateBody(createEventSchema), controller.create);
  router.get('/:id', controller.detail);
  router.patch('/:id', validateBody(updateEventSchema), controller.update);
  router.patch('/:id/publish', controller.publish);
  router.patch('/:id/unpublish', controller.unpublish);
  router.patch('/:id/archive', controller.archive);
  router.patch('/:id/restore', controller.restore);
  router.delete('/:id', controller.remove);

  return router;
}
