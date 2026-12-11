import type { UpdateMyProfileInput } from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getMemberProfile, updateMemberProfile } from './profile.service.js';

export function createProfileController(getDb: () => AppDbClient) {
  return {
    async getMe(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const user = await getMemberProfile(getDb(), auth.user.id);
      sendSuccess(res, { user });
    },

    async updateMe(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateMyProfileInput;
      const user = await updateMemberProfile(getDb(), auth.user.id, input);
      sendSuccess(res, {
        user,
        message: 'Profile updated successfully.',
      });
    },
  };
}
