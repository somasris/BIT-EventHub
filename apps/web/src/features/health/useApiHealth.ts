import { useQuery } from '@tanstack/react-query';
import { fetchApiHealth } from '../../services/apiClient';

export const HEALTH_QUERY_KEY = ['api', 'health'] as const;

export function useApiHealth() {
  return useQuery({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: fetchApiHealth,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
