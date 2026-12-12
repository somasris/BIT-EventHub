import type {
  AdminCorrectParticipationInput,
  AdminParticipationListQuery,
  AdminParticipationSummaryDto,
  CreateJoinRequestInput,
  CreateParticipationInput,
  CreateTeamInput,
  InviteTeamMemberInput,
  MemberParticipationListQuery,
  NotificationDto,
  NotificationListQuery,
  PaginationMeta,
  ParticipationDto,
  RejectJoinRequestInput,
  TeamDiscoverQuery,
  TeamDto,
  TeamJoinRequestDto,
  TransferLeadershipInput,
  UpdateParticipationInput,
  UpdateTeamInput,
} from '@bit-event-hub/shared';
import { apiRequest } from './apiClient';

export interface NotificationListResponse {
  items: NotificationDto[];
  unreadCount: number;
  pagination: PaginationMeta;
}

export interface TeamDiscoverResponse {
  items: TeamDto[];
  pagination: PaginationMeta;
}

export interface ParticipationListResponse {
  items: ParticipationDto[];
  pagination: PaginationMeta;
}

export const notificationsApi = {
  list(query: Partial<NotificationListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.unreadOnly !== undefined) params.set('unreadOnly', String(query.unreadOnly));
    const qs = params.toString();
    return apiRequest<NotificationListResponse>(`/member/notifications${qs ? `?${qs}` : ''}`);
  },
  unreadCount() {
    return apiRequest<{ unreadCount: number }>('/member/notifications/unread-count');
  },
  markRead(id: string) {
    return apiRequest<{ notification: NotificationDto }>(
      `/member/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH', body: JSON.stringify({}) },
    );
  },
  markAllRead() {
    return apiRequest<{ updatedCount: number; message: string }>('/member/notifications/read-all', {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },
  remove(id: string) {
    return apiRequest<{ message: string }>(`/member/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const teamsApi = {
  discover(query: Partial<TeamDiscoverQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.eventId) params.set('eventId', query.eventId);
    if (query.skill) params.set('skill', query.skill);
    if (query.status) params.set('status', query.status);
    if (query.hasOpenPositions !== undefined) {
      params.set('hasOpenPositions', String(query.hasOpenPositions));
    }
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<TeamDiscoverResponse>(`/member/teams/discover${qs ? `?${qs}` : ''}`);
  },
  myTeams() {
    return apiRequest<{ items: TeamDto[] }>('/member/teams');
  },
  myRequests() {
    return apiRequest<{ items: TeamJoinRequestDto[] }>('/member/teams/requests/mine');
  },
  detail(id: string) {
    return apiRequest<{ team: TeamDto }>(`/member/teams/${encodeURIComponent(id)}`);
  },
  create(input: CreateTeamInput) {
    return apiRequest<{ team: TeamDto; message: string }>('/member/teams', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(id: string, input: Partial<UpdateTeamInput>) {
    return apiRequest<{ team: TeamDto; message: string }>(
      `/member/teams/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  disband(id: string) {
    return apiRequest<{ message: string }>(`/member/teams/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  submitJoinRequest(teamId: string, input: { message?: string | null } = {}) {
    return apiRequest<{ joinRequest: TeamJoinRequestDto; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/join-requests`,
      {
        method: 'POST',
        body: JSON.stringify(input as Partial<CreateJoinRequestInput>),
      },
    );
  },
  listJoinRequests(teamId: string) {
    return apiRequest<{ items: TeamJoinRequestDto[] }>(
      `/member/teams/${encodeURIComponent(teamId)}/join-requests`,
    );
  },
  approveJoinRequest(teamId: string, requestId: string) {
    return apiRequest<{ request: TeamJoinRequestDto; team: TeamDto; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/join-requests/${encodeURIComponent(requestId)}/approve`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  rejectJoinRequest(teamId: string, requestId: string, input: { reason?: string | null } = {}) {
    return apiRequest<{ request: TeamJoinRequestDto; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/join-requests/${encodeURIComponent(requestId)}/reject`,
      { method: 'POST', body: JSON.stringify(input as Partial<RejectJoinRequestInput>) },
    );
  },
  withdrawJoinRequest(teamId: string, requestId: string) {
    return apiRequest<{ request: TeamJoinRequestDto; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/join-requests/${encodeURIComponent(requestId)}/withdraw`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  leave(teamId: string) {
    return apiRequest<{ disbanded: boolean; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/leave`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  transferLeadership(teamId: string, input: TransferLeadershipInput) {
    return apiRequest<{ team: TeamDto; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/transfer-leadership`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  },
  removeMember(teamId: string, memberUserId: string) {
    return apiRequest<{ team: TeamDto; message: string }>(
      `/member/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(memberUserId)}`,
      { method: 'DELETE' },
    );
  },
  invite(teamId: string, input: InviteTeamMemberInput) {
    return apiRequest<{ message: string }>(`/member/teams/${encodeURIComponent(teamId)}/invite`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};

export const participationApi = {
  list(query: Partial<MemberParticipationListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.status) params.set('status', query.status);
    if (query.categoryId) params.set('categoryId', query.categoryId);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<ParticipationListResponse>(`/member/participation${qs ? `?${qs}` : ''}`);
  },
  detail(id: string) {
    return apiRequest<{ participation: ParticipationDto }>(
      `/member/participation/${encodeURIComponent(id)}`,
    );
  },
  create(input: CreateParticipationInput) {
    return apiRequest<{ participation: ParticipationDto; message: string }>(
      '/member/participation',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  update(id: string, input: Partial<UpdateParticipationInput>) {
    return apiRequest<{ participation: ParticipationDto; message: string }>(
      `/member/participation/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  remove(id: string) {
    return apiRequest<{ message: string }>(`/member/participation/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const adminParticipationApi = {
  summary() {
    return apiRequest<AdminParticipationSummaryDto>('/admin/participation/summary');
  },
  list(query: Partial<AdminParticipationListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.eventId) params.set('eventId', query.eventId);
    if (query.userId) params.set('userId', query.userId);
    if (query.categoryId) params.set('categoryId', query.categoryId);
    if (query.status) params.set('status', query.status);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<ParticipationListResponse>(`/admin/participation${qs ? `?${qs}` : ''}`);
  },
  correct(id: string, input: AdminCorrectParticipationInput) {
    return apiRequest<{ participation: ParticipationDto; message: string }>(
      `/admin/participation/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
};
