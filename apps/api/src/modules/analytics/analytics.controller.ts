import type { AdminAnalyticsQuery } from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAdminAnalytics } from './analytics.service.js';

export function createAnalyticsController(getDb: () => AppDbClient) {
  return {
    async summary(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<AdminAnalyticsQuery>(res);
      const analytics = await getAdminAnalytics(getDb(), query);
      sendSuccess(res, { analytics });
    },
  };
}
