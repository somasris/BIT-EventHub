import type { AuthUserDto } from '@bit-event-hub/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, type ReactNode } from 'react';
import { ApiClientError } from '../../services/apiClient';
import { authApi } from '../../services/authApi';
import { AUTH_ME_QUERY_KEY, AuthContext, type AuthContextValue } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await authApi.me();
        return res.user;
      } catch (error) {
        if (error instanceof ApiClientError && error.statusCode === 401) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const setAuthenticatedUser = useCallback(
    (user: AuthUserDto | null) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, user);
    },
    [queryClient],
  );

  const refreshAuth = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'api' });
    }
  }, [queryClient]);

  const user = data ?? null;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user && user.status === 'ACTIVE'),
      isAdmin: Boolean(user && user.status === 'ACTIVE' && user.role === 'ADMIN'),
      setAuthenticatedUser,
      refreshAuth,
      logout,
    }),
    [user, isLoading, setAuthenticatedUser, refreshAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
