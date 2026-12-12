import type {
  AdminApproveOrRejectExperienceInput,
  AdminExperienceListQuery,
  AdminRemoveExperienceInput,
  CreateExperienceInput,
  MemberExperienceListQuery,
  PublicExperienceListQuery,
  UpdateExperienceInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { getRequestAuth, requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  approveExperience,
  createExperience,
  deleteExperience,
  getAdminExperienceById,
  getMemberExperienceById,
  getPublicExperienceById,
  listAdminExperiences,
  listMemberExperiences,
  listPublicExperiences,
  rejectExperience,
  removeExperienceByModerator,
  updateExperience,
} from './experiences.service.js';

function getParamId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
}

export function createPublicExperiencesController(getDb: () => AppDbClient) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<PublicExperienceListQuery>(res);
      const result = await listPublicExperiences(getDb(), query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const experience = await getPublicExperienceById(
        getDb(),
        getParamId(req),
        getRequestAuth(res),
      );
      sendSuccess(res, { experience });
    },
  };
}

export function createMemberExperiencesController(getDb: () => AppDbClient) {
  return {
    async listMine(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const query = getValidatedQuery<MemberExperienceListQuery>(res);
      const result = await listMemberExperiences(getDb(), auth.user.id, query);
      sendSuccess(res, result);
    },

    async detailMine(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const experience = await getMemberExperienceById(getDb(), auth.user.id, getParamId(req));
      sendSuccess(res, { experience });
    },

    async create(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateExperienceInput;
      const experience = await createExperience(getDb(), auth.user.id, input, getRequestMeta(req));
      sendSuccess(
        res,
        {
          experience,
          message:
            input.status === 'PUBLISHED'
              ? 'Experience submitted for admin review.'
              : 'Experience draft saved.',
        },
        201,
      );
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateExperienceInput;
      const experience = await updateExperience(
        getDb(),
        auth.user.id,
        getParamId(req),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { experience, message: 'Experience updated successfully.' });
    },

    async remove(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await deleteExperience(getDb(), auth.user.id, getParamId(req), getRequestMeta(req));
      sendSuccess(res, { message: 'Experience deleted.' });
    },
  };
}

export function createAdminExperiencesController(getDb: () => AppDbClient) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<AdminExperienceListQuery>(res);
      const result = await listAdminExperiences(getDb(), query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const experience = await getAdminExperienceById(getDb(), getParamId(req));
      sendSuccess(res, { experience });
    },

    async approve(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as AdminApproveOrRejectExperienceInput;
      const experience = await approveExperience(
        getDb(),
        auth.user.id,
        getParamId(req),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { experience, message: 'Experience approved and published.' });
    },

    async reject(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as AdminApproveOrRejectExperienceInput;
      const experience = await rejectExperience(
        getDb(),
        auth.user.id,
        getParamId(req),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { experience, message: 'Experience rejected.' });
    },

    async remove(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as AdminRemoveExperienceInput;
      const experience = await removeExperienceByModerator(
        getDb(),
        auth.user.id,
        getParamId(req),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { experience, message: 'Experience removed from public visibility.' });
    },
  };
}
