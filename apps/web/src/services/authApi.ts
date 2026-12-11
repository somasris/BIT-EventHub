import type {
  AdminCreateMemberInput,
  AdminMemberListQuery,
  AdminUpdateMemberInput,
  AuthRole,
  AuthUserDto,
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  PaginationMeta,
  RegisterInput,
  ResetPasswordInput,
  UpdateMyProfileInput,
} from '@bit-event-hub/shared';
import { apiRequest } from './apiClient';

export interface EmailDeliveryInfo {
  delivered: boolean;
  mode: 'smtp' | 'unconfigured';
  reason?: string;
}

export const authApi = {
  me() {
    return apiRequest<{ user: AuthUserDto; csrfToken: string }>('/auth/me');
  },
  register(input: RegisterInput) {
    return apiRequest<{ user: AuthUserDto; message: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  login(input: LoginInput) {
    return apiRequest<{ user: AuthUserDto; csrfToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  logout() {
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },
  forgotPassword(input: ForgotPasswordInput) {
    return apiRequest<{ message: string; emailDelivery: EmailDeliveryInfo }>(
      '/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  resetPassword(input: ResetPasswordInput) {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  changePassword(input: ChangePasswordInput) {
    return apiRequest<{ user: AuthUserDto; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};

export const profileApi = {
  getMe() {
    return apiRequest<{ user: AuthUserDto }>('/profile');
  },
  updateMe(input: UpdateMyProfileInput) {
    return apiRequest<{ user: AuthUserDto; message: string }>('/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
};

export interface MemberStatusCounts {
  total: number;
  PENDING_APPROVAL: number;
  ACTIVE: number;
  REJECTED: number;
  SUSPENDED: number;
}

export interface AdminMemberListResponse {
  items: AuthUserDto[];
  pagination: PaginationMeta;
  counts: MemberStatusCounts;
}

export interface MemberAuditEntry {
  id: string;
  action: string;
  actorName: string | null;
  actorEmail: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface AdminMemberDetailResponse {
  member: AuthUserDto;
  auditLogs: MemberAuditEntry[];
}

export interface AdminCreateMemberResponse {
  member: AuthUserDto;
  temporaryPassword?: string;
  emailDelivery?: EmailDeliveryInfo;
}

export const adminMembersApi = {
  list(query: Partial<AdminMemberListQuery>) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.search) params.set('search', query.search);
    if (query.status) params.set('status', query.status);
    if (query.role) params.set('role', query.role);
    const qs = params.toString();
    return apiRequest<AdminMemberListResponse>(`/admin/members${qs ? `?${qs}` : ''}`);
  },
  detail(id: string) {
    return apiRequest<AdminMemberDetailResponse>(`/admin/members/${encodeURIComponent(id)}`);
  },
  create(input: AdminCreateMemberInput) {
    return apiRequest<AdminCreateMemberResponse>('/admin/members', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(id: string, input: AdminUpdateMemberInput) {
    return apiRequest<{ member: AuthUserDto; message: string }>(
      `/admin/members/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },
  approve(id: string) {
    return apiRequest<{ member: AuthUserDto; message: string }>(
      `/admin/members/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  reject(id: string, reason?: string) {
    return apiRequest<{ member: AuthUserDto; message: string }>(
      `/admin/members/${encodeURIComponent(id)}/reject`,
      { method: 'POST', body: JSON.stringify({ ...(reason ? { reason } : {}) }) },
    );
  },
  suspend(id: string, reason?: string) {
    return apiRequest<{ member: AuthUserDto; message: string }>(
      `/admin/members/${encodeURIComponent(id)}/suspend`,
      { method: 'POST', body: JSON.stringify({ ...(reason ? { reason } : {}) }) },
    );
  },
  reactivate(id: string) {
    return apiRequest<{ member: AuthUserDto; message: string }>(
      `/admin/members/${encodeURIComponent(id)}/reactivate`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  updateRole(id: string, role: AuthRole) {
    return apiRequest<{ member: AuthUserDto; message: string }>(
      `/admin/members/${encodeURIComponent(id)}/role`,
      { method: 'PATCH', body: JSON.stringify({ role }) },
    );
  },
};
