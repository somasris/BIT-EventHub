import {
  adminCreateMemberSchema,
  adminDecisionReasonSchema,
  adminMemberListQuerySchema,
  adminRoleUpdateSchema,
  adminUpdateMemberSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { EmailService } from '../../services/email.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createMembersController } from './members.controller.js';

export function createMembersRouter(getDb: () => AppDbClient, emailService: EmailService): Router {
  const router = Router();
  const controller = createMembersController(getDb, emailService);

  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/', validateQuery(adminMemberListQuerySchema), controller.list);
  router.post('/', validateBody(adminCreateMemberSchema), controller.create);
  router.get('/:id', controller.detail);
  router.patch('/:id', validateBody(adminUpdateMemberSchema), controller.update);
  router.post('/:id/approve', controller.approve);
  router.post('/:id/reject', validateBody(adminDecisionReasonSchema), controller.reject);
  router.post('/:id/suspend', validateBody(adminDecisionReasonSchema), controller.suspend);
  router.post('/:id/reactivate', controller.reactivate);
  router.patch('/:id/role', validateBody(adminRoleUpdateSchema), controller.updateRole);

  return router;
}
