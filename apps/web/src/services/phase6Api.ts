import type {
  AchievementDto,
  AdminAnalyticsDto,
  AdminAnalyticsQuery,
  AdminApproveOrRejectExperienceInput,
  AdminExperienceListQuery,
  AdminRemoveExperienceInput,
  CreateAchievementInput,
  CreateExperienceInput,
  ExperienceDto,
  MemberAchievementListQuery,
  MemberExperienceListQuery,
  MemberPhase6SummaryDto,
  PaginationMeta,
  PublicExperienceListQuery,
  PublicMemberProfileDto,
  UpdateAchievementInput,
  UpdateExperienceInput,
  UploadedAssetDto,
} from '@bit-event-hub/shared';
import { apiRequest } from './apiClient';
import { webEnv } from './env';

export interface AchievementListResponse {
  items: AchievementDto[];
  pagination: PaginationMeta;
}

export interface ExperienceListResponse {
  items: ExperienceDto[];
  pagination: PaginationMeta;
}

export function resolveAssetUrl(urlPath: string): string {
  if (urlPath.startsWith('http://') || urlPath.startsWith('https://')) {
    return urlPath;
  }
  const baseOrigin = webEnv.apiBaseUrl.replace(/\/api\/v1\/?$/, '');
  return `${baseOrigin}${urlPath}`;
}

export const uploadsApi = {
  uploadAchievementProof(file: File) {
    const form = new FormData();
    form.append('file', file);
    return apiRequest<{ asset: UploadedAssetDto }>('/uploads/achievement-proof', {
      method: 'POST',
      body: form,
    });
  },
  uploadExperienceImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    return apiRequest<{ asset: UploadedAssetDto }>('/uploads/experience-image', {
      method: 'POST',
      body: form,
    });
  },
};

export const achievementsApi = {
  listMine(query: Partial<MemberAchievementListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.category) params.set('category', query.category);
    if (query.level) params.set('level', query.level);
    if (query.visibility) params.set('visibility', query.visibility);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<AchievementListResponse>(`/member/achievements${qs ? `?${qs}` : ''}`);
  },
  detailMine(id: string) {
    return apiRequest<{ achievement: AchievementDto }>(
      `/member/achievements/${encodeURIComponent(id)}`,
    );
  },
  create(input: CreateAchievementInput) {
    return apiRequest<{ achievement: AchievementDto; message: string }>('/member/achievements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(id: string, input: UpdateAchievementInput) {
    return apiRequest<{ achievement: AchievementDto; message: string }>(
      `/member/achievements/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  remove(id: string) {
    return apiRequest<{ message: string }>(`/member/achievements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  publicShowcase(userId: string) {
    return apiRequest<{ profile: PublicMemberProfileDto }>(
      `/members/${encodeURIComponent(userId)}/showcase`,
    );
  },
  dashboardSummary() {
    return apiRequest<{ summary: MemberPhase6SummaryDto }>('/member/dashboard/summary');
  },
};

export const experiencesApi = {
  listPublic(query: Partial<PublicExperienceListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.eventId) params.set('eventId', query.eventId);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<ExperienceListResponse>(`/experiences${qs ? `?${qs}` : ''}`);
  },
  detailPublic(id: string) {
    return apiRequest<{ experience: ExperienceDto }>(`/experiences/${encodeURIComponent(id)}`);
  },
  listMine(query: Partial<MemberExperienceListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.status) params.set('status', query.status);
    if (query.moderationStatus) params.set('moderationStatus', query.moderationStatus);
    if (query.eventId) params.set('eventId', query.eventId);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<ExperienceListResponse>(`/member/experiences${qs ? `?${qs}` : ''}`);
  },
  detailMine(id: string) {
    return apiRequest<{ experience: ExperienceDto }>(
      `/member/experiences/${encodeURIComponent(id)}`,
    );
  },
  create(input: CreateExperienceInput) {
    return apiRequest<{ experience: ExperienceDto; message: string }>('/member/experiences', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(id: string, input: UpdateExperienceInput) {
    return apiRequest<{ experience: ExperienceDto; message: string }>(
      `/member/experiences/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  remove(id: string) {
    return apiRequest<{ message: string }>(`/member/experiences/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const adminExperiencesApi = {
  list(query: Partial<AdminExperienceListQuery> = {}) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.status) params.set('status', query.status);
    if (query.moderationStatus) params.set('moderationStatus', query.moderationStatus);
    if (query.eventId) params.set('eventId', query.eventId);
    if (query.search) params.set('search', query.search);
    const qs = params.toString();
    return apiRequest<ExperienceListResponse>(`/admin/experiences${qs ? `?${qs}` : ''}`);
  },
  detail(id: string) {
    return apiRequest<{ experience: ExperienceDto }>(
      `/admin/experiences/${encodeURIComponent(id)}`,
    );
  },
  approve(id: string, input: Partial<AdminApproveOrRejectExperienceInput> = {}) {
    return apiRequest<{ experience: ExperienceDto; message: string }>(
      `/admin/experiences/${encodeURIComponent(id)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  reject(id: string, input: Partial<AdminApproveOrRejectExperienceInput> = {}) {
    return apiRequest<{ experience: ExperienceDto; message: string }>(
      `/admin/experiences/${encodeURIComponent(id)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  remove(id: string, input: AdminRemoveExperienceInput) {
    return apiRequest<{ experience: ExperienceDto; message: string }>(
      `/admin/experiences/${encodeURIComponent(id)}/remove`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
};

export const adminAnalyticsApi = {
  summary(query: Partial<AdminAnalyticsQuery> = {}) {
    const params = new URLSearchParams();
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
    const qs = params.toString();
    return apiRequest<{ analytics: AdminAnalyticsDto }>(`/admin/analytics${qs ? `?${qs}` : ''}`);
  },
};
