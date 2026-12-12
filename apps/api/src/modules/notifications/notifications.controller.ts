import type { NotificationListQuery } from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import {
  deleteMemberNotification,
  getUnreadNotificationCount,
  listMemberNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service.js';

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function createNotificationsController(getDb: () => AppDbClient) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const query = getValidatedQuery<NotificationListQuery>(res);
      const result = await listMemberNotifications(getDb(), auth.user.id, query);
      sendSuccess(res, result);
    },

    async unreadCount(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const unreadCount = await getUnreadNotificationCount(getDb(), auth.user.id);
      sendSuccess(res, { unreadCount });
    },

    async markRead(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const notification = await markNotificationRead(getDb(), auth.user.id, getParam(req, 'id'));
      sendSuccess(res, { notification });
    },

    async markAllRead(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const updatedCount = await markAllNotificationsRead(getDb(), auth.user.id);
      sendSuccess(res, { updatedCount, message: 'All notifications marked as read.' });
    },

    async remove(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await deleteMemberNotification(getDb(), auth.user.id, getParam(req, 'id'));
      sendSuccess(res, { message: 'Notification dismissed.' });
    },
  };
}
