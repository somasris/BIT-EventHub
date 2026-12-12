import { notificationListQuerySchema } from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createNotificationsController } from './notifications.controller.js';

export function createNotificationsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createNotificationsController(getDb);

  router.use(requireAuth, requireRole('MEMBER', 'ADMIN'));

  router.get('/', validateQuery(notificationListQuerySchema), controller.list);
  router.get('/unread-count', controller.unreadCount);
  router.patch('/read-all', controller.markAllRead);
  router.patch('/:id/read', controller.markRead);
  router.delete('/:id', controller.remove);

  return router;
}
