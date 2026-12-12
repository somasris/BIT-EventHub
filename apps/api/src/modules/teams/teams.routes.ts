import {
  createJoinRequestSchema,
  createTeamSchema,
  inviteTeamMemberSchema,
  rejectJoinRequestSchema,
  teamDiscoverQuerySchema,
  transferLeadershipSchema,
  updateTeamSchema,
} from '@bit-event-hub/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { createTeamsController } from './teams.controller.js';

export function createTeamsRouter(getDb: () => AppDbClient): Router {
  const router = Router();
  const controller = createTeamsController(getDb);

  router.use(requireAuth, requireRole('MEMBER', 'ADMIN'));

  router.get('/discover', validateQuery(teamDiscoverQuerySchema), controller.discover);
  router.get('/requests/mine', controller.myRequests);
  router.get('/', controller.myTeams);
  router.post('/', validateBody(createTeamSchema), controller.create);

  router.get('/:id', controller.detail);
  router.patch('/:id', validateBody(updateTeamSchema), controller.update);
  router.delete('/:id', controller.disband);

  router.post(
    '/:id/join-requests',
    validateBody(createJoinRequestSchema),
    controller.submitJoinRequest,
  );
  router.get('/:id/join-requests', controller.listJoinRequests);
  router.post('/:id/join-requests/:requestId/approve', controller.approveJoinRequest);
  router.post(
    '/:id/join-requests/:requestId/reject',
    validateBody(rejectJoinRequestSchema),
    controller.rejectJoinRequest,
  );
  router.post('/:id/join-requests/:requestId/withdraw', controller.withdrawJoinRequest);

  router.post('/:id/leave', controller.leave);
  router.post(
    '/:id/transfer-leadership',
    validateBody(transferLeadershipSchema),
    controller.transferLeadership,
  );
  router.delete('/:id/members/:memberUserId', controller.removeMember);
  router.post('/:id/invite', validateBody(inviteTeamMemberSchema), controller.invite);

  return router;
}
