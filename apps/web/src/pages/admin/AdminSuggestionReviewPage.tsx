import {
  EVENT_MODES,
  PARTICIPATION_TYPES,
  adminApproveSuggestionSchema,
  adminUpdateEventSuggestionSchema,
  type EventCategoryDto,
  type EventMode,
  type EventSuggestionDto,
  type ParticipationType,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ExternalLink, Save, ShieldAlert, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { EventStatusBadge, SuggestionStatusBadge } from '../../components/EventBadges';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';
import { adminSuggestionsApi } from '../../services/memberPortalApi';
import {
  formatDateTimeDisplay,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from '../../utils/dateHelpers';
import { toSafeExternalHref } from '../../utils/urlHelpers';

interface SuggestionReviewEditorProps {
  suggestion: EventSuggestionDto;
  categories: EventCategoryDto[];
  onRefresh: () => Promise<void>;
}

function SuggestionReviewEditor({
  suggestion,
  categories,
  onRefresh,
}: SuggestionReviewEditorProps) {
  const navigate = useNavigate();

  const [title, setTitle] = useState(suggestion.title);
  const [organiser, setOrganiser] = useState(suggestion.organiser ?? '');
  const [categoryId, setCategoryId] = useState(suggestion.categoryId ?? categories[0]?.id ?? '');
  const [shortDescription, setShortDescription] = useState(
    suggestion.description
      ? suggestion.description.replace(/\s+/g, ' ').trim().slice(0, 240)
      : `Member-suggested event: ${suggestion.title}`,
  );
  const [description, setDescription] = useState(suggestion.description ?? '');
  const [officialUrl, setOfficialUrl] = useState(suggestion.officialUrl ?? '');
  const [registrationUrl, setRegistrationUrl] = useState(suggestion.registrationUrl ?? '');
  const [registrationDeadline, setRegistrationDeadline] = useState(
    toDatetimeLocalValue(suggestion.registrationDeadline),
  );
  const [eventStartDate, setEventStartDate] = useState(
    toDatetimeLocalValue(suggestion.eventStartDate),
  );
  const [eventEndDate, setEventEndDate] = useState(toDatetimeLocalValue(suggestion.eventEndDate));
  const [additionalInfo, setAdditionalInfo] = useState(suggestion.additionalInfo ?? '');
  const [eventMode, setEventMode] = useState<EventMode>('ONLINE');
  const [participationType, setParticipationType] = useState<ParticipationType>('INDIVIDUAL');
  const [venue, setVenue] = useState('');

  const [rejectReason, setRejectReason] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof adminSuggestionsApi.update>[1]) =>
      adminSuggestionsApi.update(suggestion.id, payload),
    onSuccess: async () => {
      await onRefresh();
      setBanner({ type: 'success', message: 'Suggestion edits saved.' });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to save suggestion edits.',
      });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof adminSuggestionsApi.approve>[1]) =>
      adminSuggestionsApi.approve(suggestion.id, payload),
    onSuccess: async (res) => {
      await onRefresh();
      navigate(`/admin/events/${res.event.id}/edit`, { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setBanner({ type: 'error', message: err.message });
        if (err.details) {
          const next: Record<string, string> = {};
          for (const d of err.details) {
            if (d.field) next[d.field] = d.message;
          }
          setFieldErrors(next);
        }
      } else {
        setBanner({ type: 'error', message: 'Unable to approve suggestion.' });
      }
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (reason: string | null) => adminSuggestionsApi.reject(suggestion.id, { reason }),
    onSuccess: async () => {
      await onRefresh();
      setBanner({ type: 'success', message: 'Suggestion rejected.' });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to reject suggestion.',
      });
    },
  });

  function handleSaveEdits() {
    setBanner(null);
    setFieldErrors({});
    const parsed = adminUpdateEventSuggestionSchema.safeParse({
      title,
      organiser: organiser || null,
      categoryId: categoryId || null,
      description: description || null,
      officialUrl: officialUrl || null,
      registrationUrl: registrationUrl || null,
      registrationDeadline: fromDatetimeLocalValue(registrationDeadline),
      eventStartDate: fromDatetimeLocalValue(eventStartDate),
      eventEndDate: fromDatetimeLocalValue(eventEndDate),
      additionalInfo: additionalInfo || null,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString();
        if (key && !next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setBanner({ type: 'error', message: 'Please fix the highlighted fields.' });
      return;
    }

    updateMutation.mutate(parsed.data);
  }

  function handleApproveToDraft() {
    setBanner(null);
    setFieldErrors({});
    const payload = {
      title,
      organiser: organiser || undefined,
      categoryId: categoryId || undefined,
      shortDescription: shortDescription.trim().length >= 10 ? shortDescription.trim() : undefined,
      description: description.trim().length >= 20 ? description.trim() : undefined,
      officialWebsite: officialUrl || null,
      registrationUrl: registrationUrl || null,
      registrationDeadline: fromDatetimeLocalValue(registrationDeadline),
      eventStartDate: fromDatetimeLocalValue(eventStartDate),
      eventEndDate: fromDatetimeLocalValue(eventEndDate),
      mode: eventMode,
      participationType,
      venue: venue || null,
    };

    const parsed = adminApproveSuggestionSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString();
        if (key && !next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setBanner({ type: 'error', message: 'Please review the highlighted draft fields.' });
      return;
    }

    approveMutation.mutate(parsed.data);
  }

  const isPending = suggestion.status === 'PENDING';
  const busy = updateMutation.isPending || approveMutation.isPending || rejectMutation.isPending;

  return (
    <div className="space-y-6">
      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      {isPending ? (
        <>
          <AlertBanner variant="info" title="Untrusted Content Safeguard">
            Member-submitted details are untrusted until verified by an admin. Approving this
            suggestion creates an unpublished <strong>DRAFT</strong> event that must be explicitly
            published.
          </AlertBanner>

          <section className="surface-card space-y-5 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Review &amp; Prepare Event Draft
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FormField id="rev-title" label="Event Title" required error={fieldErrors.title}>
                  <input
                    id="rev-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <FormField id="rev-organiser" label="Organiser" error={fieldErrors.organiser}>
                <input
                  id="rev-organiser"
                  type="text"
                  value={organiser}
                  onChange={(e) => setOrganiser(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="rev-category" label="Category" error={fieldErrors.categoryId}>
                <select
                  id="rev-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="sm:col-span-2">
                <FormField
                  id="rev-short-desc"
                  label="Draft Short Description"
                  error={fieldErrors.shortDescription}
                >
                  <input
                    id="rev-short-desc"
                    type="text"
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <div className="sm:col-span-2">
                <FormField id="rev-desc" label="Description" error={fieldErrors.description}>
                  <textarea
                    id="rev-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <FormField id="rev-mode" label="Event Mode">
                <select
                  id="rev-mode"
                  value={eventMode}
                  onChange={(e) => setEventMode(e.target.value as EventMode)}
                  className={INPUT_CLASS}
                >
                  {EVENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="rev-part" label="Participation Type">
                <select
                  id="rev-part"
                  value={participationType}
                  onChange={(e) => setParticipationType(e.target.value as ParticipationType)}
                  className={INPUT_CLASS}
                >
                  {PARTICIPATION_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                id="rev-official"
                label="Official Event URL"
                error={fieldErrors.officialUrl}
              >
                <input
                  id="rev-official"
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="rev-reg-url"
                label="Registration URL"
                error={fieldErrors.registrationUrl}
              >
                <input
                  id="rev-reg-url"
                  type="url"
                  value={registrationUrl}
                  onChange={(e) => setRegistrationUrl(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="rev-reg-deadline"
                label="Registration Deadline"
                error={fieldErrors.registrationDeadline}
              >
                <input
                  id="rev-reg-deadline"
                  type="datetime-local"
                  value={registrationDeadline}
                  onChange={(e) => setRegistrationDeadline(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="rev-start-date"
                label="Event Start Date"
                error={fieldErrors.eventStartDate}
              >
                <input
                  id="rev-start-date"
                  type="datetime-local"
                  value={eventStartDate}
                  onChange={(e) => setEventStartDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="rev-end-date" label="Event End Date" error={fieldErrors.eventEndDate}>
                <input
                  id="rev-end-date"
                  type="datetime-local"
                  value={eventEndDate}
                  onChange={(e) => setEventEndDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="rev-venue" label="Venue (for draft)">
                <input
                  id="rev-venue"
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Optional venue"
                  className={INPUT_CLASS}
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField
                  id="rev-additional"
                  label="Member Additional Information"
                  error={fieldErrors.additionalInfo}
                >
                  <textarea
                    id="rev-additional"
                    rows={2}
                    value={additionalInfo}
                    onChange={(e) => setAdditionalInfo(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveEdits}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Save className="h-4 w-4" />
                {updateMutation.isPending ? 'Saving...' : 'Save Suggestion Edits'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleApproveToDraft}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {approveMutation.isPending ? 'Creating Draft...' : 'Approve & Create Draft Event'}
              </button>
            </div>
          </section>

          {/* Reject Panel */}
          <section className="space-y-4 rounded-xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-500/30 dark:bg-rose-950/15">
            <h2 className="flex items-center gap-2 text-base font-semibold text-rose-800 dark:text-rose-200">
              <ShieldAlert className="h-4 w-4" />
              Reject Suggestion
            </h2>
            <FormField
              id="rev-reject-reason"
              label="Rejection Reason (optional — visible to the submitting member)"
            >
              <textarea
                id="rev-reject-reason"
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Duplicate of an existing published event or outside technical scope."
                className={INPUT_CLASS}
              />
            </FormField>
            <button
              type="button"
              disabled={busy}
              onClick={() => rejectMutation.mutate(rejectReason.trim() || null)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-600/80 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" />
              {rejectMutation.isPending ? 'Rejecting...' : 'Reject Suggestion'}
            </button>
          </section>
        </>
      ) : (
        <section className="surface-card space-y-4 p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Review Outcome</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Status
              </dt>
              <dd className="mt-1">
                <SuggestionStatusBadge status={suggestion.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Reviewed At
              </dt>
              <dd className="mt-1 text-slate-800 dark:text-slate-200">
                {formatDateTimeDisplay(suggestion.reviewedAt)}
                {suggestion.reviewedBy ? ` by ${suggestion.reviewedBy.name}` : ''}
              </dd>
            </div>
            {suggestion.adminReason ? (
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Admin Note
                </dt>
                <dd className="mt-1 text-slate-800 dark:text-slate-200">
                  {suggestion.adminReason}
                </dd>
              </div>
            ) : null}
          </dl>

          {suggestion.approvedEvent ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/20">
              <div>
                <p className="text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Created Event Record
                </p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {suggestion.approvedEvent.title}
                </p>
                <div className="mt-1">
                  <EventStatusBadge status={suggestion.approvedEvent.status} />
                </div>
              </div>
              <Link
                to={`/admin/events/${suggestion.approvedEvent.id}/edit`}
                className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Open Event Draft / Editor →
              </Link>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}

export function AdminSuggestionReviewPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['admin', 'suggestions', 'detail', id],
    queryFn: () => adminSuggestionsApi.detail(id),
    enabled: Boolean(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'events', 'categories'],
    queryFn: () => adminEventsApi.categories(),
  });

  const suggestion = detailQuery.data?.suggestion;
  useDocumentTitle(
    suggestion
      ? `Review: ${suggestion.title} — ${webEnv.appName}`
      : `Review Suggestion — ${webEnv.appName}`,
  );

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'suggestions'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
  };

  if (detailQuery.isLoading || categoriesQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (detailQuery.error || !suggestion) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/suggestions"
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Event Suggestions
        </Link>
        <AlertBanner variant="error" title="Suggestion Not Found">
          {detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'Unable to load event suggestion.'}
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/admin/suggestions"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Event Suggestions
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {suggestion.title}
            </h1>
            <SuggestionStatusBadge status={suggestion.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Suggested by {suggestion.submittedBy.name}
            {suggestion.submittedBy.email ? ` (${suggestion.submittedBy.email})` : ''} on{' '}
            {formatDateTimeDisplay(suggestion.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(() => {
            const safeOfficial = toSafeExternalHref(suggestion.officialUrl);
            return safeOfficial ? (
              <a
                href={safeOfficial}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Official URL
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null;
          })()}
          {(() => {
            const safeReg = toSafeExternalHref(suggestion.registrationUrl);
            return safeReg ? (
              <a
                href={safeReg}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Registration URL
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null;
          })()}
        </div>
      </div>

      <SuggestionReviewEditor
        key={suggestion.id + suggestion.updatedAt}
        suggestion={suggestion}
        categories={categoriesQuery.data?.items ?? []}
        onRefresh={handleRefresh}
      />
    </div>
  );
}
