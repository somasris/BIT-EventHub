import type { DuplicateMatchDto, SaveExtractionDraftInput } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EventForm } from '../../components/admin/EventForm';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';
import { extractionApi } from '../../services/extractionApi';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

export function AdminExtractionReviewPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<{
    matches: DuplicateMatchDto[];
    pendingPayload: Omit<SaveExtractionDraftInput, 'ignoreDuplicates'>;
  } | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['admin', 'extractions', 'detail', id],
    queryFn: () => extractionApi.detail(id),
    enabled: Boolean(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'events', 'categories'],
    queryFn: () => adminEventsApi.categories(),
  });

  const extraction = detailQuery.data?.extraction;
  useDocumentTitle(
    extraction?.extractedData?.title
      ? `Review: ${extraction.extractedData.title}`
      : `Review Extraction — ${webEnv.appName}`,
  );

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'extractions'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
  };

  const saveDraftMutation = useMutation({
    mutationFn: ({
      payload,
      ignoreDuplicates,
    }: {
      payload: Omit<SaveExtractionDraftInput, 'ignoreDuplicates'>;
      ignoreDuplicates: boolean;
    }) => extractionApi.saveDraft(id, { ...payload, ignoreDuplicates }),
    onSuccess: async (res) => {
      setDuplicateWarning(null);
      await invalidate();
      navigate(`/admin/events/${res.event.id}/edit`, { replace: true });
    },
    onError: (err, variables) => {
      if (err instanceof ApiClientError && err.code === 'DUPLICATE_EVENT_WARNING') {
        const dataObj = err.data as { duplicates?: DuplicateMatchDto[] } | undefined;
        setDuplicateWarning({
          matches: dataObj?.duplicates ?? [],
          pendingPayload: variables.payload,
        });
        return;
      }

      if (err instanceof ApiClientError) {
        setBanner({ type: 'error', message: err.message });
        if (err.details) {
          const fields: Record<string, string> = {};
          for (const d of err.details) {
            if (d.field) fields[d.field] = d.message;
          }
          setServerFieldErrors(fields);
        }
      } else {
        setBanner({ type: 'error', message: 'Failed to save draft.' });
      }
    },
  });

  const discardMutation = useMutation({
    mutationFn: () => extractionApi.discard(id),
    onSuccess: async () => {
      setShowDiscardConfirm(false);
      await invalidate();
      navigate('/admin/extractions/history', { replace: true });
    },
    onError: (err) => {
      setShowDiscardConfirm(false);
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to discard extraction.',
      });
    },
  });

  const retryMutation = useMutation({
    mutationFn: () => extractionApi.retry(id),
    onSuccess: async () => {
      await invalidate();
      setBanner({ type: 'success', message: 'Extraction retried.' });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Retry failed.',
      });
    },
  });

  if (detailQuery.isLoading || categoriesQuery.isLoading) {
    return (
      <p className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
        Loading extraction details...
      </p>
    );
  }

  if (detailQuery.error || !extraction) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/extractions/history"
          className="inline-flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Extraction History
        </Link>
        <AlertBanner variant="error">Extraction record not found.</AlertBanner>
      </div>
    );
  }

  const initialDuplicates = detailQuery.data?.duplicates ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/admin/extractions/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Extraction History
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Review Extracted Event
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Source: {extraction.source.sourceType}
            {extraction.source.originalFilename ? ` • ${extraction.source.originalFilename}` : ''}
            {extraction.source.submittedUrl ? ` • ${extraction.source.submittedUrl}` : ''} •
            Extracted {formatDateTimeDisplay(extraction.createdAt)} • Status:{' '}
            <strong>{extraction.status}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {extraction.status === 'FAILED' ? (
            <button
              type="button"
              disabled={retryMutation.isPending}
              onClick={() => retryMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {retryMutation.isPending ? 'Retrying...' : 'Retry Extraction'}
            </button>
          ) : null}

          {extraction.status !== 'SAVED_AS_DRAFT' && extraction.status !== 'DISCARDED' ? (
            <button
              type="button"
              onClick={() => setShowDiscardConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Discard Extraction
            </button>
          ) : null}
        </div>
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      {extraction.status === 'FAILED' && extraction.errorMessage ? (
        <AlertBanner variant="error" title="Extraction Failed">
          {extraction.errorMessage}
        </AlertBanner>
      ) : null}

      {extraction.draftEvent ? (
        <AlertBanner variant="success" title="Saved as Draft">
          Linked to unpublished draft{' '}
          <Link
            to={`/admin/events/${extraction.draftEvent.id}/edit`}
            className="font-semibold underline"
          >
            {extraction.draftEvent.title} ({extraction.draftEvent.status})
          </Link>
          .
        </AlertBanner>
      ) : null}

      {initialDuplicates.length > 0 || duplicateWarning ? (
        <AlertBanner variant="warning" title="Potential Duplicate Event(s) Detected">
          <ul className="mt-1 space-y-1 text-xs">
            {(duplicateWarning?.matches ?? initialDuplicates).map((dup) => (
              <li key={dup.id}>
                <Link to={`/admin/events/${dup.id}/edit`} className="font-semibold underline">
                  {dup.title}
                </Link>{' '}
                ({dup.status}) by {dup.organiser} — {dup.matchReasons.join(', ')}
              </li>
            ))}
          </ul>
          {duplicateWarning ? (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={saveDraftMutation.isPending}
                onClick={() =>
                  saveDraftMutation.mutate({
                    payload: duplicateWarning.pendingPayload,
                    ignoreDuplicates: true,
                  })
                }
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
              >
                Create Draft Anyway
              </button>
              <button
                type="button"
                onClick={() => setDuplicateWarning(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
            </div>
          ) : null}
        </AlertBanner>
      ) : null}

      {/* Extraction Diagnostics + Original Source */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="surface-card space-y-4 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Field Analysis
          </h2>

          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Identified ({extraction.identifiedFields.length})
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {extraction.identifiedFields.join(', ') || 'None'}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
              <HelpCircle className="h-3.5 w-3.5" />
              Missing — displays as &ldquo;Not specified&rdquo; ({extraction.missingFields.length})
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {extraction.missingFields.join(', ') || 'None'}
            </p>
          </div>

          {extraction.uncertainFields.length > 0 ? (
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Uncertain / Ambiguous ({extraction.uncertainFields.length})
              </p>
              <ul className="mt-1 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {extraction.uncertainFields.map((u) => (
                  <li key={`${u.field}-${u.reason}`}>
                    <strong>{u.field}:</strong> {u.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {(extraction.evidence ?? extraction.extractedData?.evidence ?? []).length > 0 ? (
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Verification &amp; Source Evidence
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {(extraction.evidence ?? extraction.extractedData?.evidence ?? []).map((ev) => (
                  <li
                    key={`${ev.field}-${ev.originalText ?? ''}`}
                    className="rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950/70"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {ev.field}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          ev.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                        }`}
                      >
                        {ev.status === 'CONFIRMED' ? 'Confirmed' : 'Needs Review'}
                      </span>
                    </div>
                    {ev.originalText ? (
                      <p className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                        {ev.originalText}
                      </p>
                    ) : null}
                    {ev.sourceExcerpt ? (
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        &ldquo;{ev.sourceExcerpt}&rdquo;
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {(extraction.extractedData?.unmappedItems ?? []).length > 0 ? (
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Unmapped Dates &amp; Links ({extraction.extractedData?.unmappedItems.length})
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {(extraction.extractedData?.unmappedItems ?? []).map((item, idx) => (
                  <li
                    key={`${item.kind}-${item.rawValue}-${idx}`}
                    className="rounded border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-[11px] dark:border-amber-500/30 dark:bg-amber-950/20"
                  >
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      [{item.kind}] {item.rawValue}
                    </p>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300">{item.reason}</p>
                    {item.sourceExcerpt ? (
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        &ldquo;{item.sourceExcerpt}&rdquo;
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {extraction.extractedData?.contactInformation ? (
            <div className="surface-subtle p-3 text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Extracted Contact Info
              </p>
              <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                {extraction.extractedData.contactInformation}
              </p>
            </div>
          ) : null}
        </section>

        <section className="surface-card space-y-3 p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Original Source Reference
          </h2>
          <pre className="surface-subtle max-h-72 overflow-auto whitespace-pre-wrap p-4 text-xs text-slate-700 dark:text-slate-300">
            {extraction.source.rawTextPreview || 'No source text preview captured.'}
          </pre>
        </section>
      </div>

      {extraction.status !== 'SAVED_AS_DRAFT' && extraction.status !== 'DISCARDED' ? (
        <EventForm
          key={`${extraction.id}-${extraction.updatedAt}`}
          mode="extraction"
          categories={categoriesQuery.data?.items ?? []}
          initialExtraction={extraction.extractedData}
          extractionEvidence={extraction.evidence ?? extraction.extractedData?.evidence ?? []}
          uncertainFields={extraction.uncertainFields}
          isSubmitting={saveDraftMutation.isPending}
          serverError={null}
          serverFieldErrors={serverFieldErrors}
          onSubmitExtractionDraft={(payload) => {
            setBanner(null);
            setServerFieldErrors({});
            saveDraftMutation.mutate({ payload, ignoreDuplicates: false });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard Extraction?"
        description="Mark this extraction as discarded? The source record remains in extraction history, and no event draft will be created."
        confirmLabel="Discard Extraction"
        variant="danger"
        isPending={discardMutation.isPending}
        onCancel={() => setShowDiscardConfirm(false)}
        onConfirm={() => discardMutation.mutate()}
      />
    </div>
  );
}
