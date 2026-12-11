import type {
  AdminCreateMemberInput,
  AdminDecisionReasonInput,
  AdminMemberListQuery,
  AdminRoleUpdateInput,
  AdminUpdateMemberInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { EmailService } from '../../services/email.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  approveMember,
  createMemberByAdmin,
  getMemberDetail,
  listMembers,
  reactivateMember,
  rejectMember,
  suspendMember,
  updateMemberByAdmin,
  updateMemberRole,
} from './members.service.js';

function getMemberIdParam(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
}

export function createMembersController(getDb: () => AppDbClient, emailService: EmailService) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<AdminMemberListQuery>(res);
      const result = await listMembers(getDb(), query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const memberId = getMemberIdParam(req);
      const result = await getMemberDetail(getDb(), memberId);
      sendSuccess(res, result);
    },

    async create(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as AdminCreateMemberInput;
      const result = await createMemberByAdmin(
        getDb(),
        emailService,
        auth.user.id,
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, result, 201);
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const memberId = getMemberIdParam(req);
      const input = req.body as AdminUpdateMemberInput;
      const member = await updateMemberByAdmin(
        getDb(),
        auth.user.id,
        memberId,
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { member, message: 'Member details updated successfully.' });
    },

    async approve(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const memberId = getMemberIdParam(req);
      const member = await approveMember(getDb(), auth.user.id, memberId, getRequestMeta(req));
      sendSuccess(res, { member, message: 'Member account approved.' });
    },

    async reject(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const memberId = getMemberIdParam(req);
      const input = req.body as AdminDecisionReasonInput;
      const member = await rejectMember(
        getDb(),
        auth.user.id,
        memberId,
        input.reason,
        getRequestMeta(req),
      );
      sendSuccess(res, { member, message: 'Member registration rejected.' });
    },

    async suspend(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const memberId = getMemberIdParam(req);
      const input = req.body as AdminDecisionReasonInput;
      const member = await suspendMember(
        getDb(),
        auth.user.id,
        memberId,
        input.reason,
        getRequestMeta(req),
      );
      sendSuccess(res, { member, message: 'Member account suspended.' });
    },

    async reactivate(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const memberId = getMemberIdParam(req);
      const member = await reactivateMember(getDb(), auth.user.id, memberId, getRequestMeta(req));
      sendSuccess(res, { member, message: 'Member account reactivated.' });
    },

    async updateRole(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const memberId = getMemberIdParam(req);
      const input = req.body as AdminRoleUpdateInput;
      const member = await updateMemberRole(
        getDb(),
        auth.user.id,
        memberId,
        input.role,
        getRequestMeta(req),
      );
      sendSuccess(res, { member, message: `Member role updated to ${member.role}.` });
    },
  };
}
