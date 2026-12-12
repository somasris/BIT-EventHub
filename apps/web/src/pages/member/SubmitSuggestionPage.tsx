import { createEventSuggestionSchema } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { memberPortalApi } from '../../services/memberPortalApi';
import { fromDatetimeLocalValue } from '../../utils/dateHelpers';

export function SubmitSuggestionPage() {
  useDocumentTitle(`Suggest an Event — ${webEnv.appName}`);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => publicEventsApi.categories(),
  });

  const [title, setTitle] = useState('');
  const [organiser, setOrganiser] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [eventStartDate, setEventStartDate] = useState('');
  const [eventEndDate, setEventEndDate] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: memberPortalApi.createSuggestion,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['member', 'suggestions'] });
      await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
      navigate('/suggestions?submitted=1', { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
        if (err.details) {
          const nextErrors: Record<string, string> = {};
          for (const d of err.details) {
            if (d.field) nextErrors[d.field] = d.message;
          }
          setFieldErrors(nextErrors);
        }
      } else {
        setServerError('Unable to submit event suggestion.');
      }
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const raw = {
      title,
      organiser: organiser || null,
      categoryId: categoryId || null,
      description: description || null,
      officialUrl: officialUrl || null,
      registrationUrl: registrationUrl || null,
      eventStartDate: fromDatetimeLocalValue(eventStartDate),
      eventEndDate: fromDatetimeLocalValue(eventEndDate),
      registrationDeadline: fromDatetimeLocalValue(registrationDeadline),
      additionalInfo: additionalInfo || null,
    };

    const parsed = createEventSuggestionSchema.safeParse(raw);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString();
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setServerError('Please review the highlighted fields before submitting.');
      return;
    }

    mutation.mutate(parsed.data);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/suggestions"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Suggestions
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Suggest an Event
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Found a technical event missing from BIT Event Hub? Share whatever details you have —
            only the event title is required. Admins review every suggestion before creating a
            draft.
          </p>
        </div>
      </div>

      {serverError ? <AlertBanner variant="error">{serverError}</AlertBanner> : null}

      <form onSubmit={handleSubmit} noValidate className="surface-card space-y-6 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField id="sug-title" label="Event Title" required error={fieldErrors.title}>
              <input
                id="sug-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Smart India Hackathon 2026"
                className={INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField id="sug-organiser" label="Organiser" error={fieldErrors.organiser}>
            <input
              id="sug-organiser"
              type="text"
              value={organiser}
              onChange={(e) => setOrganiser(e.target.value)}
              placeholder="e.g., ACM BIT Chapter / IEEE"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="sug-category" label="Category" error={fieldErrors.categoryId}>
            <select
              id="sug-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Select category (optional)</option>
              {(categoriesQuery.data?.items ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </FormField>

          <div className="sm:col-span-2">
            <FormField
              id="sug-description"
              label="Event Description or Announcement"
              error={fieldErrors.description}
            >
              <textarea
                id="sug-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Paste the announcement summary, tracks, or key highlights if known..."
                className={INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField
            id="sug-official-url"
            label="Official Event URL"
            error={fieldErrors.officialUrl}
          >
            <input
              id="sug-official-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://example.org/event"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="sug-registration-url"
            label="Registration URL"
            error={fieldErrors.registrationUrl}
          >
            <input
              id="sug-registration-url"
              type="url"
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://example.org/register"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="sug-reg-deadline"
            label="Registration Deadline (if known)"
            error={fieldErrors.registrationDeadline}
          >
            <input
              id="sug-reg-deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="sug-start-date"
            label="Event Start Date (if known)"
            error={fieldErrors.eventStartDate}
          >
            <input
              id="sug-start-date"
              type="datetime-local"
              value={eventStartDate}
              onChange={(e) => setEventStartDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="sug-end-date"
            label="Event End Date (if known)"
            error={fieldErrors.eventEndDate}
          >
            <input
              id="sug-end-date"
              type="datetime-local"
              value={eventEndDate}
              onChange={(e) => setEventEndDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="sm:col-span-2">
            <FormField
              id="sug-additional-info"
              label="Additional Information"
              error={fieldErrors.additionalInfo}
            >
              <textarea
                id="sug-additional-info"
                rows={3}
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="Any extra context such as eligibility, fees, venue, or prizes..."
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Link
            to="/suggestions"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Send className="h-4 w-4" />
            {mutation.isPending ? 'Submitting...' : 'Submit Suggestion'}
          </button>
        </div>
      </form>
    </div>
  );
}
