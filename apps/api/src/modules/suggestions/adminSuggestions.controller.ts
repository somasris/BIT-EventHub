import type {
  AdminApproveSuggestionInput,
  AdminRejectSuggestionInput,
  AdminSuggestionListQuery,
  AdminUpdateEventSuggestionInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  approveAdminSuggestion,
  getAdminSuggestionById,
  listAdminSuggestions,
  rejectAdminSuggestion,
  updateAdminSuggestion,
} from './suggestions.service.js';

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function createAdminSuggestionsController(getDb: () => AppDbClient) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<AdminSuggestionListQuery>(res);
      const result = await listAdminSuggestions(getDb(), query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const suggestion = await getAdminSuggestionById(getDb(), getParam(req, 'id'));
      sendSuccess(res, { suggestion });
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as AdminUpdateEventSuggestionInput;
      const suggestion = await updateAdminSuggestion(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { suggestion, message: 'Event suggestion updated.' });
    },

    async approve(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = (req.body ?? {}) as AdminApproveSuggestionInput;
      const result = await approveAdminSuggestion(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, {
        ...result,
        message: 'Suggestion approved and saved as an unpublished event draft.',
      });
    },

    async reject(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = (req.body ?? {}) as AdminRejectSuggestionInput;
      const suggestion = await rejectAdminSuggestion(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { suggestion, message: 'Event suggestion rejected.' });
    },
  };
}
