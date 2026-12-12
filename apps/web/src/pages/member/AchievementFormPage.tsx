import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  ALLOWED_PROOF_MIME_TYPES,
  CONTENT_VISIBILITIES,
  MAX_ACHIEVEMENT_PROOF_BYTES,
  createAchievementSchema,
  type AchievementCategory,
  type AchievementLevel,
  type ContentVisibility,
  type UploadedAssetDto,
} from '@bit-event-hub/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Award, FileText, Trash2, Upload } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { achievementsApi, resolveAssetUrl, uploadsApi } from '../../services/phase6Api';
import type { AchievementDto, EventDto } from '@bit-event-hub/shared';
import {
  formatAchievementCategory,
  formatAchievementLevel,
  formatFileSize,
} from '../../utils/formHelpers';

export function AchievementFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useDocumentTitle(`${isEdit ? 'Edit' : 'Add'} Achievement — ${webEnv.appName}`);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const existingQuery = useQuery({
    queryKey: ['member', 'achievements', 'detail', id],
    queryFn: () => achievementsApi.detailMine(id!),
    enabled: isEdit,
  });

  const eventsQuery = useQuery({
    queryKey: ['events', 'for-achievement-select'],
    queryFn: () => publicEventsApi.list({ page: 1, pageSize: 50, sortBy: 'publishedAt' }),
  });

  if (isEdit && existingQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (isEdit && (existingQuery.error || !existingQuery.data?.achievement)) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/achievements"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-800 dark:text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Achievements
        </Link>
        <AlertBanner variant="error">Achievement not found.</AlertBanner>
      </div>
    );
  }

  const existing = existingQuery.data?.achievement;

  return (
    <AchievementFormInner
      key={existing ? `${existing.id}-${existing.updatedAt}` : 'new'}
      isEdit={isEdit}
      recordId={id}
      existing={existing}
      events={eventsQuery.data?.items ?? []}
      onSaved={async () => {
        await queryClient.invalidateQueries({ queryKey: ['member', 'achievements'] });
        await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
        navigate('/achievements');
      }}
    />
  );
}

function AchievementFormInner({
  isEdit,
  recordId,
  existing,
  events,
  onSaved,
}: {
  isEdit: boolean;
  recordId: string | undefined;
  existing: AchievementDto | undefined;
  events: EventDto[];
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(existing?.title ?? '');
  const [category, setCategory] = useState<AchievementCategory>(existing?.category ?? 'HACKATHON');
  const [level, setLevel] = useState<AchievementLevel>(existing?.level ?? 'WINNER');
  const [visibility, setVisibility] = useState<ContentVisibility>(existing?.visibility ?? 'MEMBER');
  const [eventName, setEventName] = useState(existing?.eventName ?? '');
  const [organizer, setOrganizer] = useState(existing?.organizer ?? '');
  const [achievementDate, setAchievementDate] = useState(
    existing ? existing.achievementDate.slice(0, 10) : '',
  );
  const [eventId, setEventId] = useState(existing?.eventId ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [proofReference, setProofReference] = useState(existing?.proofReference ?? '');
  const [proofFile, setProofFile] = useState<UploadedAssetDto | null>(existing?.proofFile ?? null);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setServerError(null);

    if (file.size > MAX_ACHIEVEMENT_PROOF_BYTES) {
      setServerError('Certificate/proof file exceeds the 5 MB size limit.');
      return;
    }

    const allowed: readonly string[] = ALLOWED_PROOF_MIME_TYPES;
    const normalizedType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    if (normalizedType && !allowed.includes(normalizedType)) {
      setServerError('Allowed certificate/proof formats are PDF, PNG, JPEG, and WEBP.');
      return;
    }

    setIsUploading(true);
    try {
      const res = await uploadsApi.uploadAchievementProof(file);
      setProofFile(res.asset);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to upload certificate file.');
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const payload = {
      title,
      description: description || null,
      category,
      eventName,
      organizer: organizer || null,
      achievementDate,
      level,
      visibility,
      eventId: eventId || null,
      proofFileId: proofFile?.id ?? null,
      proofReference: proofReference || null,
    };

    const parsed = createAchievementSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && recordId) {
        await achievementsApi.update(recordId, parsed.data);
      } else {
        await achievementsApi.create(parsed.data);
      }
      await onSaved();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to save achievement.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/achievements"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Achievements
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          {isEdit ? 'Edit Achievement' : 'Add Achievement'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Record hackathon placements, certifications, workshops, or competition milestones.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-card space-y-5 p-6"
        noValidate
      >
        {serverError ? <AlertBanner variant="error">{serverError}</AlertBanner> : null}

        <FormField id="ach-title" label="Achievement Title" error={fieldErrors.title} required>
          <input
            id="ach-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="First Place — National Cloud Hackathon"
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="ach-category" label="Category" error={fieldErrors.category} required>
            <select
              id="ach-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AchievementCategory)}
              className={INPUT_CLASS}
            >
              {ACHIEVEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {formatAchievementCategory(c)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="ach-level" label="Achievement Level" error={fieldErrors.level} required>
            <select
              id="ach-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as AchievementLevel)}
              className={INPUT_CLASS}
            >
              {ACHIEVEMENT_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {formatAchievementLevel(l)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="ach-visibility"
            label="Visibility"
            hint="Who can see this achievement"
            error={fieldErrors.visibility}
          >
            <select
              id="ach-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ContentVisibility)}
              className={INPUT_CLASS}
            >
              {CONTENT_VISIBILITIES.map((v) => (
                <option key={v} value={v}>
                  {v === 'PRIVATE'
                    ? 'Private (Only me)'
                    : v === 'MEMBER'
                      ? 'Members Only'
                      : 'Public Profile'}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="ach-event-name"
            label="Event / Certification Name"
            error={fieldErrors.eventName}
            required
          >
            <input
              id="ach-event-name"
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="Smart India Hackathon 2026"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="ach-organizer" label="Organizer" error={fieldErrors.organizer}>
            <input
              id="ach-organizer"
              type="text"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="Ministry of Education / IEEE"
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="ach-date"
            label="Achievement Date"
            error={fieldErrors.achievementDate}
            required
          >
            <input
              id="ach-date"
              type="date"
              value={achievementDate}
              onChange={(e) => setAchievementDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="ach-linked-event"
            label="Related BIT Event Hub Event (Optional)"
            error={fieldErrors.eventId}
          >
            <select
              id="ach-linked-event"
              value={eventId}
              onChange={(e) => {
                const nextId = e.target.value;
                setEventId(nextId);
                if (nextId && !eventName.trim()) {
                  const found = events.find((ev) => ev.id === nextId);
                  if (found) setEventName(found.title);
                }
              }}
              className={INPUT_CLASS}
            >
              <option value="">None / External Event</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField id="ach-desc" label="Description (Optional)" error={fieldErrors.description}>
          <textarea
            id="ach-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize your project, solution, or skills demonstrated..."
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="ach-proof-file"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Certificate / Proof File (Optional)
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PDF, PNG, JPEG, or WEBP up to 5 MB.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="ach-proof-file"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" />
                {isUploading ? 'Uploading...' : proofFile ? 'Replace File' : 'Upload Certificate'}
              </label>
              <input
                id="ach-proof-file"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileChange(e)}
                disabled={isUploading}
                className="sr-only"
              />
            </div>

            {proofFile ? (
              <div className="surface-subtle flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <a
                  href={resolveAssetUrl(proofFile.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 truncate font-medium text-slate-700 hover:underline dark:text-slate-300"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{proofFile.originalFilename}</span>
                  <span className="text-slate-500">({formatFileSize(proofFile.sizeBytes)})</span>
                </a>
                <button
                  type="button"
                  onClick={() => setProofFile(null)}
                  className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
                  aria-label="Remove uploaded certificate"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          <FormField
            id="ach-proof-ref"
            label="External Verification Link / ID (Optional)"
            error={fieldErrors.proofReference}
          >
            <input
              id="ach-proof-ref"
              type="text"
              value={proofReference}
              onChange={(e) => setProofReference(e.target.value)}
              placeholder="Credential URL or certificate serial ID"
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Link
            to="/achievements"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || isUploading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Award className="h-4 w-4" />
            {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Achievement'}
          </button>
        </div>
      </form>
    </div>
  );
}
