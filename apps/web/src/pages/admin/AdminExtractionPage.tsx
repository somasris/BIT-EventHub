import { extractTextRequestSchema, extractUrlRequestSchema } from '@bit-event-hub/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  FileSpreadsheet,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { extractionApi, type ExtractionSubmissionResponse } from '../../services/extractionApi';

type InputTab = 'email' | 'pdf' | 'image' | 'url' | 'spreadsheet';

const INPUT_TABS: Array<{ id: InputTab; label: string; icon: typeof Mail }> = [
  { id: 'email', label: 'Paste Email / Text', icon: Mail },
  { id: 'pdf', label: 'Upload PDF', icon: FileText },
  { id: 'image', label: 'Upload Poster / Image', icon: ImageIcon },
  { id: 'url', label: 'Submit Event URL', icon: Globe },
  { id: 'spreadsheet', label: 'Import CSV / Excel', icon: FileSpreadsheet },
];

export function AdminExtractionPage() {
  useDocumentTitle(`Smart Event Extraction — ${webEnv.appName}`);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<InputTab>('email');
  const [sourceLabel, setSourceLabel] = useState('');
  const [rawText, setRawText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<ExtractionSubmissionResponse | null>(
    null,
  );

  const statusQuery = useQuery({
    queryKey: ['admin', 'extractions', 'status'],
    queryFn: () => extractionApi.status(),
  });

  function handleSuccess(res: ExtractionSubmissionResponse) {
    setFormError(null);
    if (res.extractions.length === 1 && res.rowErrors.length === 0) {
      navigate(`/admin/extractions/${res.extractions[0]!.id}`);
      return;
    }
    setSubmissionResult(res);
  }

  function handleError(err: unknown) {
    setSubmissionResult(null);
    setFormError(
      err instanceof ApiClientError
        ? err.message
        : 'Extraction request failed. Please inspect the source and try again.',
    );
  }

  const textMutation = useMutation({
    mutationFn: extractionApi.submitText,
    onSuccess: handleSuccess,
    onError: handleError,
  });

  const pdfMutation = useMutation({
    mutationFn: extractionApi.submitPdf,
    onSuccess: handleSuccess,
    onError: handleError,
  });

  const imageMutation = useMutation({
    mutationFn: extractionApi.submitImage,
    onSuccess: handleSuccess,
    onError: handleError,
  });

  const urlMutation = useMutation({
    mutationFn: extractionApi.submitUrl,
    onSuccess: handleSuccess,
    onError: handleError,
  });

  const spreadsheetMutation = useMutation({
    mutationFn: extractionApi.submitSpreadsheet,
    onSuccess: handleSuccess,
    onError: handleError,
  });

  const isProcessing =
    textMutation.isPending ||
    pdfMutation.isPending ||
    imageMutation.isPending ||
    urlMutation.isPending ||
    spreadsheetMutation.isPending;

  function switchTab(tab: InputTab) {
    setActiveTab(tab);
    setFormError(null);
    setSelectedFile(null);
    setSubmissionResult(null);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSubmissionResult(null);

    if (activeTab === 'email') {
      const parsed = extractTextRequestSchema.safeParse({
        rawText,
        ...(sourceLabel.trim() ? { sourceLabel: sourceLabel.trim() } : {}),
      });
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? 'Invalid announcement text.');
        return;
      }
      textMutation.mutate(parsed.data);
      return;
    }

    if (activeTab === 'url') {
      const parsed = extractUrlRequestSchema.safeParse({ url: urlInput });
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? 'Invalid URL.');
        return;
      }
      urlMutation.mutate(parsed.data);
      return;
    }

    if (!selectedFile) {
      setFormError('Please select a file before submitting.');
      return;
    }

    if (activeTab === 'pdf') {
      pdfMutation.mutate(selectedFile);
    } else if (activeTab === 'image') {
      imageMutation.mutate(selectedFile);
    } else {
      spreadsheetMutation.mutate(selectedFile);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Admin Only • AI Ingestion
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-6 w-6 text-slate-700 dark:text-slate-300" />
            Smart Event Extraction
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ingest emails, PDFs, posters, URLs, or spreadsheets into editable event drafts. All
            drafts require explicit admin review before publishing.
          </p>
        </div>

        <Link
          to="/admin/extractions/history"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <History className="h-4 w-4" />
          Extraction History
        </Link>
      </div>

      {statusQuery.data && !statusQuery.data.aiConfigured ? (
        <AlertBanner variant="warning" title="AI Provider Not Configured">
          Backend <code>AI_PROVIDER</code> / <code>AI_API_KEY</code> are not set. CSV/XLSX imports
          work without AI, and PDF/OCR/URL text capture preserves extracted source text for retry
          once an AI provider is configured.
        </AlertBanner>
      ) : statusQuery.data?.aiConfigured ? (
        <AlertBanner variant="info">
          Active AI provider: <strong>{statusQuery.data.providerName}</strong>
          {statusQuery.data.fallbackModels && statusQuery.data.fallbackModels.length > 0 ? (
            <>
              {' '}
              (fallbacks: <code>{statusQuery.data.fallbackModels.join(', ')}</code>)
            </>
          ) : null}
          . Extracted fields always enter review as unpublished drafts.
        </AlertBanner>
      ) : null}

      {/* Method Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800"
        role="tablist"
      >
        {INPUT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-slate-950 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <section className="surface-card p-6">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

          {activeTab === 'email' ? (
            <>
              <FormField
                id="ext-label"
                label="Announcement Subject / Reference (optional)"
                hint="Helps identify this entry in Extraction History."
              >
                <input
                  id="ext-label"
                  type="text"
                  value={sourceLabel}
                  onChange={(e) => setSourceLabel(e.target.value)}
                  placeholder="Fwd: Smart India Hackathon 2026 Circular"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="ext-raw-text"
                label="College Email or Event Announcement Text"
                hint="Paste forwarded emails, circulars, or copied webpage announcements."
                required
              >
                <textarea
                  id="ext-raw-text"
                  rows={10}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste full event announcement here..."
                  className={INPUT_CLASS}
                />
              </FormField>
            </>
          ) : null}

          {activeTab === 'pdf' ? (
            <FormField
              id="ext-pdf"
              label="Upload PDF Circular or Brochure (.pdf)"
              hint="Supports multi-page PDFs with text extraction and OCR fallback for scanned pages (max 10 MB)."
              required
            >
              <input
                id="ext-pdf"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className={INPUT_CLASS}
              />
            </FormField>
          ) : null}

          {activeTab === 'image' ? (
            <FormField
              id="ext-image"
              label="Upload Event Poster / Image (.jpg, .jpeg, .png, .webp)"
              hint="Runs OCR and/or vision AI extraction on event posters (max 10 MB)."
              required
            >
              <input
                id="ext-image"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className={INPUT_CLASS}
              />
            </FormField>
          ) : null}

          {activeTab === 'url' ? (
            <FormField
              id="ext-url"
              label="Official Event Website URL"
              hint="Fetched securely from the server with SSRF protection (public http/https pages only)."
              required
            >
              <input
                id="ext-url"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.edu/events/hackathon-2026"
                className={INPUT_CLASS}
              />
            </FormField>
          ) : null}

          {activeTab === 'spreadsheet' ? (
            <FormField
              id="ext-spreadsheet"
              label="Upload CSV or Excel Spreadsheet (.csv, .xlsx)"
              hint="Expected columns: title, organiser, short_description, description, category, mode, registration_deadline, event_start_date, registration_url, etc."
              required
            >
              <input
                id="ext-spreadsheet"
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className={INPUT_CLASS}
              />
            </FormField>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={isProcessing}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              <Sparkles className="h-4 w-4" />
              {isProcessing ? 'Processing source...' : 'Extract Event Information'}
            </button>
          </div>
        </form>
      </section>

      {submissionResult ? (
        <section className="surface-card space-y-4 p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Extraction Results
          </h2>

          {submissionResult.rowErrors.length > 0 ? (
            <AlertBanner variant="warning" title="Row Validation Warnings">
              <ul className="mt-1 list-disc pl-4 text-xs space-y-1">
                {submissionResult.rowErrors.map((err) => (
                  <li key={`${err.rowNumber}-${err.message}`}>
                    Row {err.rowNumber}: {err.message}
                  </li>
                ))}
              </ul>
            </AlertBanner>
          ) : null}

          <div className="space-y-3">
            {submissionResult.extractions.map((ext, idx) => (
              <div
                key={ext.id}
                className="surface-subtle flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {ext.extractedData?.title ?? `Candidate #${idx + 1}`}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Status: {ext.status} • Identified {ext.identifiedFields.length} field(s)
                    {ext.errorMessage ? ` • ${ext.errorMessage}` : ''}
                  </p>
                </div>

                <Link
                  to={`/admin/extractions/${ext.id}`}
                  className="rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                >
                  Review &amp; Save Draft
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
