import type {
  AdminCorrectParticipationInput,
  AdminParticipationListQuery,
  CreateParticipationInput,
  MemberParticipationListQuery,
  UpdateParticipationInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  adminCorrectParticipation,
  createParticipation,
  deleteMemberParticipation,
  getAdminParticipationSummary,
  getMemberParticipationById,
  listAdminParticipations,
  listMemberParticipations,
  updateMemberParticipation,
} from './participation.service.js';

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function createMemberParticipationController(getDb: () => AppDbClient) {
  return {
    async create(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateParticipationInput;
      const participation = await createParticipation(
        getDb(),
        auth.user.id,
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { participation, message: 'Participation record created.' }, 201);
    },

    async list(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const query = getValidatedQuery<MemberParticipationListQuery>(res);
      const result = await listMemberParticipations(getDb(), auth.user.id, query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const participation = await getMemberParticipationById(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
      );
      sendSuccess(res, { participation });
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateParticipationInput;
      const participation = await updateMemberParticipation(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { participation, message: 'Participation record updated.' });
    },

    async remove(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await deleteMemberParticipation(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getRequestMeta(req),
      );
      sendSuccess(res, { message: 'Participation record deleted.' });
    },
  };
}

export function createAdminParticipationController(getDb: () => AppDbClient) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<AdminParticipationListQuery>(res);
      const result = await listAdminParticipations(getDb(), query);
      sendSuccess(res, result);
    },

    async summary(_req: Request, res: Response): Promise<void> {
      const summary = await getAdminParticipationSummary(getDb());
      sendSuccess(res, summary);
    },

    async correct(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as AdminCorrectParticipationInput;
      const participation = await adminCorrectParticipation(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, {
        participation,
        message: 'Participation record updated and logged to audit trail.',
      });
    },
  };
}
