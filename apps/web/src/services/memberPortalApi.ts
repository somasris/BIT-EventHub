import type {
  AdminApproveSuggestionInput,
  AdminSuggestionListQuery,
  AdminUpdateEventSuggestionInput,
  CreateEventSuggestionInput,
  EventDto,
  EventSuggestionCounts,
  EventSuggestionDto,
  MemberCalendarDto,
  MemberCalendarQuery,
  MemberDashboardDto,
  MemberSuggestionListQuery,
  PaginationMeta,
  SavedEventDto,
} from '@bit-event-hub/shared';
import { apiRequest } from './apiClient';

export interface SuggestionListResponse {
  items: EventSuggestionDto[];
  pagination: PaginationMeta;
}

export interface AdminSuggestionListResponse extends SuggestionListResponse {
  counts: EventSuggestionCounts;
}

export const memberPortalApi = {
  dashboard() {
    return apiRequest<MemberDashboardDto>('/member/dashboard');
  },
  savedEvents() {
    return apiRequest<{ items: SavedEventDto[] }>('/member/saved-events');
  },
  saveEvent(eventId: string) {
    return apiRequest<{ savedEvent: SavedEventDto; message: string }>(
      `/member/saved-events/${encodeURIComponent(eventId)}`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  unsaveEvent(eventId: string) {
    return apiRequest<{ message: string }>(`/member/saved-events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
  },
  createSuggestion(input: CreateEventSuggestionInput) {
    return apiRequest<{ suggestion: EventSuggestionDto; message: string }>(
      '/member/event-suggestions',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  listSuggestions(query: Partial<MemberSuggestionListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.status) params.set('status', query.status);
    const qs = params.toString();
    return apiRequest<SuggestionListResponse>(`/member/event-suggestions${qs ? `?${qs}` : ''}`);
  },
  detailSuggestion(id: string) {
    return apiRequest<{ suggestion: EventSuggestionDto }>(
      `/member/event-suggestions/${encodeURIComponent(id)}`,
    );
  },
  calendar(query: Partial<MemberCalendarQuery> = {}) {
    const params = new URLSearchParams();
    if (query.year) params.set('year', String(query.year));
    if (query.month) params.set('month', String(query.month));
    const qs = params.toString();
    return apiRequest<MemberCalendarDto>(`/member/calendar${qs ? `?${qs}` : ''}`);
  },
};

export const adminSuggestionsApi = {
  list(query: Partial<AdminSuggestionListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.status) params.set('status', query.status);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<AdminSuggestionListResponse>(`/admin/event-suggestions${qs ? `?${qs}` : ''}`);
  },
  detail(id: string) {
    return apiRequest<{ suggestion: EventSuggestionDto }>(
      `/admin/event-suggestions/${encodeURIComponent(id)}`,
    );
  },
  update(id: string, input: AdminUpdateEventSuggestionInput) {
    return apiRequest<{ suggestion: EventSuggestionDto; message: string }>(
      `/admin/event-suggestions/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  approve(id: string, input: Partial<AdminApproveSuggestionInput> = {}) {
    return apiRequest<{ suggestion: EventSuggestionDto; event: EventDto; message: string }>(
      `/admin/event-suggestions/${encodeURIComponent(id)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  reject(id: string, input: { reason?: string | null } = {}) {
    return apiRequest<{ suggestion: EventSuggestionDto; message: string }>(
      `/admin/event-suggestions/${encodeURIComponent(id)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
};
