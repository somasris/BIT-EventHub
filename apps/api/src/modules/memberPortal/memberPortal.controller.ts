import type {
  CreateEventSuggestionInput,
  MemberCalendarQuery,
  MemberSuggestionListQuery,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  createMemberSuggestion,
  getMemberSuggestionById,
  listMemberSuggestions,
} from '../suggestions/suggestions.service.js';
import {
  getMemberCalendar,
  getMemberDashboard,
  getMemberPhase6Summary,
  listMemberSavedEvents,
  saveEventForMember,
  unsaveEventForMember,
} from './memberPortal.service.js';

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function createMemberPortalController(getDb: () => AppDbClient) {
  return {
    async dashboard(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const data = await getMemberDashboard(getDb(), auth.user.id);
      sendSuccess(res, data);
    },

    async dashboardSummary(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const summary = await getMemberPhase6Summary(getDb(), auth.user.id);
      sendSuccess(res, { summary });
    },

    async listSavedEvents(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const items = await listMemberSavedEvents(getDb(), auth.user.id);
      sendSuccess(res, { items });
    },

    async saveEvent(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const savedEvent = await saveEventForMember(
        getDb(),
        auth.user.id,
        getParam(req, 'eventId'),
        getRequestMeta(req),
      );
      sendSuccess(res, { savedEvent, message: 'Event saved to your bookmarks.' }, 201);
    },

    async unsaveEvent(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await unsaveEventForMember(
        getDb(),
        auth.user.id,
        getParam(req, 'eventId'),
        getRequestMeta(req),
      );
      sendSuccess(res, { message: 'Event removed from your saved events.' });
    },

    async createSuggestion(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateEventSuggestionInput;
      const suggestion = await createMemberSuggestion(
        getDb(),
        auth.user.id,
        input,
        getRequestMeta(req),
      );
      sendSuccess(
        res,
        {
          suggestion,
          message: 'Event suggestion submitted for admin review.',
        },
        201,
      );
    },

    async listSuggestions(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const query = getValidatedQuery<MemberSuggestionListQuery>(res);
      const result = await listMemberSuggestions(getDb(), auth.user.id, query);
      sendSuccess(res, result);
    },

    async detailSuggestion(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const suggestion = await getMemberSuggestionById(getDb(), auth.user.id, getParam(req, 'id'));
      sendSuccess(res, { suggestion });
    },

    async calendar(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<MemberCalendarQuery>(res);
      const data = await getMemberCalendar(getDb(), query);
      sendSuccess(res, data);
    },
  };
}
