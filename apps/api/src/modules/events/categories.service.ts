import {
  DEFAULT_EVENT_CATEGORIES,
  type CreateEventCategoryInput,
  type EventCategoryDto,
  type UpdateEventCategoryInput,
} from '@bit-event-hub/shared';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toEventCategoryDto } from '../../utils/eventMapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { slugifyText } from '../../utils/slug.js';

export async function ensureDefaultCategories(db: AppDbClient): Promise<void> {
  const existingCount = await db.eventCategory.count();
  if (existingCount > 0) {
    return;
  }

  await db.$transaction(async (tx) => {
    for (const cat of DEFAULT_EVENT_CATEGORIES) {
      const existing = await tx.eventCategory.findUnique({ where: { slug: cat.slug } });
      if (!existing) {
        await tx.eventCategory.create({
          data: {
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            sortOrder: cat.sortOrder,
          },
        });
      }
    }
  });
}

export async function listPublicCategories(db: AppDbClient): Promise<EventCategoryDto[]> {
  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          events: {
            where: { status: 'PUBLISHED' },
          },
        },
      },
    },
  });

  return categories.map(toEventCategoryDto);
}

export async function listAdminCategories(db: AppDbClient): Promise<EventCategoryDto[]> {
  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          events: true,
        },
      },
    },
  });

  return categories.map(toEventCategoryDto);
}

export async function createEventCategory(
  db: AppDbClient,
  actorId: string,
  input: CreateEventCategoryInput,
  meta: RequestMeta,
): Promise<EventCategoryDto> {
  const slug = input.slug ?? (slugifyText(input.name) || 'category');

  const [byName, bySlug] = await Promise.all([
    db.eventCategory.findUnique({ where: { name: input.name } }),
    db.eventCategory.findUnique({ where: { slug } }),
  ]);

  if (byName || bySlug) {
    throw new HttpError(
      409,
      'CATEGORY_ALREADY_EXISTS',
      'An event category with that name or slug already exists.',
    );
  }

  const created = await db.$transaction(async (tx) => {
    const category = await tx.eventCategory.create({
      data: {
        name: input.name,
        slug,
        description: input.description ?? null,
        sortOrder: input.sortOrder ?? 100,
      },
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_CATEGORY_CREATED',
      entityType: 'EventCategory',
      entityId: category.id,
      metadata: { name: category.name, slug: category.slug },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return category;
  });

  return toEventCategoryDto(created);
}

export async function updateEventCategory(
  db: AppDbClient,
  actorId: string,
  categoryId: string,
  input: UpdateEventCategoryInput,
  meta: RequestMeta,
): Promise<EventCategoryDto> {
  const existing = await db.eventCategory.findUnique({ where: { id: categoryId } });
  if (!existing) {
    throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Event category was not found.');
  }

  const nextName = input.name ?? existing.name;
  const nextSlug = input.slug ?? existing.slug;

  if (nextName !== existing.name) {
    const dupName = await db.eventCategory.findUnique({ where: { name: nextName } });
    if (dupName && dupName.id !== categoryId) {
      throw new HttpError(409, 'CATEGORY_ALREADY_EXISTS', 'Category name already exists.');
    }
  }

  if (nextSlug !== existing.slug) {
    const dupSlug = await db.eventCategory.findUnique({ where: { slug: nextSlug } });
    if (dupSlug && dupSlug.id !== categoryId) {
      throw new HttpError(409, 'CATEGORY_ALREADY_EXISTS', 'Category slug already exists.');
    }
  }

  const updated = await db.$transaction(async (tx) => {
    const category = await tx.eventCategory.update({
      where: { id: categoryId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_CATEGORY_UPDATED',
      entityType: 'EventCategory',
      entityId: category.id,
      metadata: { name: category.name, slug: category.slug },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return category;
  });

  return toEventCategoryDto(updated);
}

export async function deleteEventCategory(
  db: AppDbClient,
  actorId: string,
  categoryId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.eventCategory.findUnique({ where: { id: categoryId } });
  if (!existing) {
    throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Event category was not found.');
  }

  const attachedEvents = await db.event.count({ where: { categoryId } });
  if (attachedEvents > 0) {
    throw new HttpError(
      409,
      'CATEGORY_IN_USE',
      'Cannot delete a category that is assigned to existing events.',
    );
  }

  await db.$transaction(async (tx) => {
    await tx.eventCategory.delete({ where: { id: categoryId } });

    await recordAuditLog(tx, {
      actorId,
      action: 'EVENT_CATEGORY_DELETED',
      entityType: 'EventCategory',
      entityId: categoryId,
      metadata: { name: existing.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}
