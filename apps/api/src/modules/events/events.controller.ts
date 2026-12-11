import type {
  AdminEventListQuery,
  CreateEventCategoryInput,
  CreateEventInput,
  PublicEventListQuery,
  UpdateEventCategoryInput,
  UpdateEventInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  createEventCategory,
  deleteEventCategory,
  listAdminCategories,
  listPublicCategories,
  updateEventCategory,
} from './categories.service.js';
import {
  archiveEvent,
  createEvent,
  deleteEvent,
  getAdminEventById,
  getAdminEventDashboard,
  getFeaturedPublicEvents,
  getPublicEventBySlug,
  listAdminEvents,
  listPublicEvents,
  publishEvent,
  restoreArchivedEvent,
  unpublishEvent,
  updateEvent,
} from './events.service.js';

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function createPublicEventsController(getDb: () => AppDbClient) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<PublicEventListQuery>(res);
      const result = await listPublicEvents(getDb(), query);
      sendSuccess(res, result);
    },

    async featured(_req: Request, res: Response): Promise<void> {
      const items = await getFeaturedPublicEvents(getDb());
      sendSuccess(res, { items });
    },

    async categories(_req: Request, res: Response): Promise<void> {
      const items = await listPublicCategories(getDb());
      sendSuccess(res, { items });
    },

    async detailBySlug(req: Request, res: Response): Promise<void> {
      const slug = getParam(req, 'slug');
      const event = await getPublicEventBySlug(getDb(), slug);
      sendSuccess(res, { event });
    },
  };
}

export function createAdminEventsController(getDb: () => AppDbClient) {
  return {
    async dashboard(_req: Request, res: Response): Promise<void> {
      const summary = await getAdminEventDashboard(getDb());
      sendSuccess(res, summary);
    },

    async list(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<AdminEventListQuery>(res);
      const result = await listAdminEvents(getDb(), query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const event = await getAdminEventById(getDb(), getParam(req, 'id'));
      sendSuccess(res, { event });
    },

    async create(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateEventInput;
      const event = await createEvent(getDb(), auth.user.id, input, getRequestMeta(req));
      sendSuccess(res, { event, message: 'Event created successfully.' }, 201);
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateEventInput;
      const event = await updateEvent(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { event, message: 'Event updated successfully.' });
    },

    async publish(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const event = await publishEvent(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getRequestMeta(req),
      );
      sendSuccess(res, { event, message: 'Event published.' });
    },

    async unpublish(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const event = await unpublishEvent(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getRequestMeta(req),
      );
      sendSuccess(res, { event, message: 'Event moved back to draft.' });
    },

    async archive(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const event = await archiveEvent(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getRequestMeta(req),
      );
      sendSuccess(res, { event, message: 'Event archived.' });
    },

    async restore(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const event = await restoreArchivedEvent(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getRequestMeta(req),
      );
      sendSuccess(res, { event, message: 'Archived event restored to draft.' });
    },

    async remove(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await deleteEvent(getDb(), auth.user.id, getParam(req, 'id'), getRequestMeta(req));
      sendSuccess(res, { message: 'Event deleted successfully.' });
    },

    async listCategories(_req: Request, res: Response): Promise<void> {
      const items = await listAdminCategories(getDb());
      sendSuccess(res, { items });
    },

    async createCategory(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateEventCategoryInput;
      const category = await createEventCategory(getDb(), auth.user.id, input, getRequestMeta(req));
      sendSuccess(res, { category, message: 'Category created.' }, 201);
    },

    async updateCategory(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateEventCategoryInput;
      const category = await updateEventCategory(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { category, message: 'Category updated.' });
    },

    async deleteCategory(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await deleteEventCategory(getDb(), auth.user.id, getParam(req, 'id'), getRequestMeta(req));
      sendSuccess(res, { message: 'Category deleted.' });
    },
  };
}
