import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { memberPortalApi } from '../../services/memberPortalApi';
import { useAuth } from '../auth/useAuth';

export const SAVED_EVENTS_QUERY_KEY = ['member', 'saved-events'] as const;

export function useSavedEvents() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const savedQuery = useQuery({
    queryKey: SAVED_EVENTS_QUERY_KEY,
    queryFn: () => memberPortalApi.savedEvents(),
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const savedEvents = useMemo(() => savedQuery.data?.items ?? [], [savedQuery.data]);

  const savedEventIds = useMemo(
    () => new Set(savedEvents.map((item) => item.eventId)),
    [savedEvents],
  );

  const saveMutation = useMutation({
    mutationFn: (eventId: string) => memberPortalApi.saveEvent(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SAVED_EVENTS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
    },
  });

  const unsaveMutation = useMutation({
    mutationFn: (eventId: string) => memberPortalApi.unsaveEvent(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SAVED_EVENTS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
    },
  });

  function isSaved(eventId: string): boolean {
    return savedEventIds.has(eventId);
  }

  async function toggleSave(eventId: string): Promise<boolean> {
    if (savedEventIds.has(eventId)) {
      await unsaveMutation.mutateAsync(eventId);
      return false;
    }
    await saveMutation.mutateAsync(eventId);
    return true;
  }

  const isMutatingEvent = (eventId: string) =>
    (saveMutation.isPending && saveMutation.variables === eventId) ||
    (unsaveMutation.isPending && unsaveMutation.variables === eventId);

  return {
    savedEvents,
    savedEventIds,
    isLoading: savedQuery.isLoading,
    error: savedQuery.error,
    isSaved,
    toggleSave,
    saveMutation,
    unsaveMutation,
    isMutatingEvent,
  };
}
