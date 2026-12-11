import type {
  AdminEventListQuery,
  CreateEventCategoryInput,
  CreateEventInput,
  EventCategoryDto,
  EventDto,
  PaginationMeta,
  PublicEventListQuery,
  UpdateEventCategoryInput,
  UpdateEventInput,
} from '@bit-event-hub/shared';
import { apiRequest } from './apiClient';

export interface PublicEventListResponse {
  items: EventDto[];
  pagination: PaginationMeta;
}

export interface AdminEventCounts {
  total: number;
  PUBLISHED: number;
  DRAFT: number;
  ARCHIVED: number;
  upcomingDeadlines: number;
}

export interface AdminEventListResponse {
  items: EventDto[];
  pagination: PaginationMeta;
  counts: AdminEventCounts;
}

export interface AdminEventDashboardResponse {
  counts: AdminEventCounts;
  upcomingDeadlineEvents: EventDto[];
  recentEvents: EventDto[];
}

export const publicEventsApi = {
  list(query: Partial<PublicEventListQuery>) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.search) params.set('search', query.search);
    if (query.category) params.set('category', query.category);
    if (query.mode) params.set('mode', query.mode);
    if (query.difficulty) params.set('difficulty', query.difficulty);
    if (query.eligibleYear) params.set('eligibleYear', String(query.eligibleYear));
    if (query.participationType) params.set('participationType', query.participationType);
    if (query.timeline) params.set('timeline', query.timeline);
    if (query.sortBy) params.set('sortBy', query.sortBy);
    if (query.sortOrder) params.set('sortOrder', query.sortOrder);
    const qs = params.toString();
    return apiRequest<PublicEventListResponse>(`/events${qs ? `?${qs}` : ''}`);
  },
  featured() {
    return apiRequest<{ items: EventDto[] }>('/events/featured');
  },
  categories() {
    return apiRequest<{ items: EventCategoryDto[] }>('/events/categories');
  },
  bySlug(slug: string) {
    return apiRequest<{ event: EventDto }>(`/events/${encodeURIComponent(slug)}`);
  },
};

export const adminEventsApi = {
  dashboard() {
    return apiRequest<AdminEventDashboardResponse>('/admin/events/dashboard');
  },
  list(query: Partial<AdminEventListQuery>) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.search) params.set('search', query.search);
    if (query.categoryId) params.set('categoryId', query.categoryId);
    if (query.status) params.set('status', query.status);
    if (query.featured !== undefined) params.set('featured', String(query.featured));
    if (query.sortBy) params.set('sortBy', query.sortBy);
    if (query.sortOrder) params.set('sortOrder', query.sortOrder);
    const qs = params.toString();
    return apiRequest<AdminEventListResponse>(`/admin/events${qs ? `?${qs}` : ''}`);
  },
  detail(id: string) {
    return apiRequest<{ event: EventDto }>(`/admin/events/${encodeURIComponent(id)}`);
  },
  create(input: CreateEventInput) {
    return apiRequest<{ event: EventDto; message: string }>('/admin/events', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(id: string, input: UpdateEventInput) {
    return apiRequest<{ event: EventDto; message: string }>(
      `/admin/events/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  publish(id: string) {
    return apiRequest<{ event: EventDto; message: string }>(
      `/admin/events/${encodeURIComponent(id)}/publish`,
      { method: 'PATCH', body: JSON.stringify({}) },
    );
  },
  unpublish(id: string) {
    return apiRequest<{ event: EventDto; message: string }>(
      `/admin/events/${encodeURIComponent(id)}/unpublish`,
      { method: 'PATCH', body: JSON.stringify({}) },
    );
  },
  archive(id: string) {
    return apiRequest<{ event: EventDto; message: string }>(
      `/admin/events/${encodeURIComponent(id)}/archive`,
      { method: 'PATCH', body: JSON.stringify({}) },
    );
  },
  restore(id: string) {
    return apiRequest<{ event: EventDto; message: string }>(
      `/admin/events/${encodeURIComponent(id)}/restore`,
      { method: 'PATCH', body: JSON.stringify({}) },
    );
  },
  remove(id: string) {
    return apiRequest<{ message: string }>(`/admin/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  categories() {
    return apiRequest<{ items: EventCategoryDto[] }>('/admin/events/categories');
  },
  createCategory(input: CreateEventCategoryInput) {
    return apiRequest<{ category: EventCategoryDto; message: string }>('/admin/events/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updateCategory(id: string, input: UpdateEventCategoryInput) {
    return apiRequest<{ category: EventCategoryDto; message: string }>(
      `/admin/events/categories/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  deleteCategory(id: string) {
    return apiRequest<{ message: string }>(`/admin/events/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
