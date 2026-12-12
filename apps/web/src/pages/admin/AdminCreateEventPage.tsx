import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { EventForm } from '../../components/admin/EventForm';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';

export function AdminCreateEventPage() {
  useDocumentTitle(`Create Event — ${webEnv.appName}`);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'events', 'categories'],
    queryFn: () => adminEventsApi.categories(),
  });

  const createMutation = useMutation({
    mutationFn: adminEventsApi.create,
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate(`/admin/events/${res.event.id}/edit`, { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
        if (err.details) {
          const nextFields: Record<string, string> = {};
          for (const d of err.details) {
            if (d.field) nextFields[d.field] = d.message;
          }
          setServerFieldErrors(nextFields);
        }
      } else {
        setServerError('Unable to create event right now.');
      }
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Manage Events
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">Create Event</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Save as a draft for further review or publish immediately to public discovery.
        </p>
      </div>

      {categoriesQuery.isLoading ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">Loading event categories...</p>
      ) : categoriesQuery.error ? (
        <AlertBanner variant="error">Unable to load event categories.</AlertBanner>
      ) : (
        <EventForm
          mode="create"
          categories={categoriesQuery.data?.items ?? []}
          isSubmitting={createMutation.isPending}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
          onSubmitCreate={(input) => {
            setServerError(null);
            setServerFieldErrors({});
            createMutation.mutate(input);
          }}
        />
      )}
    </div>
  );
}
