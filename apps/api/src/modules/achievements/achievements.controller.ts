import type {
  CreateAchievementInput,
  MemberAchievementListQuery,
  UpdateAchievementInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { getRequestAuth, requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  createAchievement,
  deleteAchievement,
  getMemberAchievementById,
  getMemberPublicShowcase,
  listMemberAchievements,
  updateAchievement,
} from './achievements.service.js';

function getParamId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
}

export function createAchievementsController(getDb: () => AppDbClient) {
  return {
    async listMine(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const query = getValidatedQuery<MemberAchievementListQuery>(res);
      const result = await listMemberAchievements(getDb(), auth.user.id, query);
      sendSuccess(res, result);
    },

    async detailMine(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const achievement = await getMemberAchievementById(getDb(), auth.user.id, getParamId(req));
      sendSuccess(res, { achievement });
    },

    async create(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateAchievementInput;
      const achievement = await createAchievement(
        getDb(),
        auth.user.id,
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { achievement, message: 'Achievement added successfully.' }, 201);
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateAchievementInput;
      const achievement = await updateAchievement(
        getDb(),
        auth.user.id,
        getParamId(req),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { achievement, message: 'Achievement updated successfully.' });
    },

    async remove(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await deleteAchievement(getDb(), auth.user.id, getParamId(req), getRequestMeta(req));
      sendSuccess(res, { message: 'Achievement deleted.' });
    },

    async publicShowcase(req: Request, res: Response): Promise<void> {
      const profile = await getMemberPublicShowcase(getDb(), getParamId(req), getRequestAuth(res));
      sendSuccess(res, { profile });
    },
  };
}
