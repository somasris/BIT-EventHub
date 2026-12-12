import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_EXPERIENCE_IMAGES,
  MAX_EXPERIENCE_IMAGE_BYTES,
  createExperienceSchema,
  type ExperienceStatus,
  type UploadedAssetDto,
} from '@bit-event-hub/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Send, Trash2, Upload } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { participationApi } from '../../services/phase5Api';
import { experiencesApi, resolveAssetUrl, uploadsApi } from '../../services/phase6Api';
import type { EventDto, ExperienceDto, ParticipationDto } from '@bit-event-hub/shared';

export function ExperienceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useDocumentTitle(`${isEdit ? 'Edit' : 'Write'} Experience — ${webEnv.appName}`);
  const [searchParams] = useSearchParams();
  const initialEventId = searchParams.get('eventId') ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const existingQuery = useQuery({
    queryKey: ['member', 'experiences', 'detail', id],
    queryFn: () => experiencesApi.detailMine(id!),
    enabled: isEdit,
  });

  const eventsQuery = useQuery({
    queryKey: ['events', 'for-experience-form'],
    queryFn: () => publicEventsApi.list({ page: 1, pageSize: 50, sortBy: 'publishedAt' }),
  });

  const participationQuery = useQuery({
    queryKey: ['member', 'participation', 'for-experience-form'],
    queryFn: () => participationApi.list({ page: 1, pageSize: 50 }),
  });

  if (isEdit && existingQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (isEdit && (existingQuery.error || !existingQuery.data?.experience)) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/experiences/mine"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-800 dark:text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Experiences
        </Link>
        <AlertBanner variant="error">Experience post not found.</AlertBanner>
      </div>
    );
  }

  const existing = existingQuery.data?.experience;

  return (
    <ExperienceFormInner
      key={existing ? `${existing.id}-${existing.updatedAt}` : `new-${initialEventId}`}
      isEdit={isEdit}
      recordId={id}
      existing={existing}
      initialEventId={initialEventId}
      events={eventsQuery.data?.items ?? []}
      participations={participationQuery.data?.items ?? []}
      onSaved={async () => {
        await queryClient.invalidateQueries({ queryKey: ['member', 'experiences'] });
        await queryClient.invalidateQueries({ queryKey: ['experiences'] });
        await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
        navigate('/experiences/mine');
      }}
    />
  );
}

function ExperienceFormInner({
  isEdit,
  recordId,
  existing,
  initialEventId,
  events,
  participations,
  onSaved,
}: {
  isEdit: boolean;
  recordId: string | undefined;
  existing: ExperienceDto | undefined;
  initialEventId: string;
  events: EventDto[];
  participations: ParticipationDto[];
  onSaved: () => Promise<void>;
}) {
  const [eventId, setEventId] = useState(existing ? (existing.eventId ?? '') : initialEventId);
  const [eventTitle, setEventTitle] = useState(
    existing ? (existing.eventId ? '' : existing.eventTitle) : '',
  );
  const [participationId, setParticipationId] = useState(existing?.participationId ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [whatLearned, setWhatLearned] = useState(existing?.whatLearned ?? '');
  const [challengesFaced, setChallengesFaced] = useState(existing?.challengesFaced ?? '');
  const [tipsForParticipants, setTipsForParticipants] = useState(
    existing?.tipsForParticipants ?? '',
  );
  const [images, setImages] = useState<UploadedAssetDto[]>(existing?.images ?? []);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const matchingParticipations = participations.filter((p) =>
    eventId ? p.eventId === eventId : true,
  );

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setServerError(null);

    if (images.length >= MAX_EXPERIENCE_IMAGES) {
      setServerError(`You can attach up to ${MAX_EXPERIENCE_IMAGES} photos.`);
      return;
    }

    if (file.size > MAX_EXPERIENCE_IMAGE_BYTES) {
      setServerError('Image exceeds the 5 MB size limit.');
      return;
    }

    const allowed: readonly string[] = ALLOWED_IMAGE_MIME_TYPES;
    const normalizedType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    if (normalizedType && !allowed.includes(normalizedType)) {
      setServerError('Allowed image formats are PNG, JPEG, and WEBP.');
      return;
    }

    setIsUploading(true);
    try {
      const res = await uploadsApi.uploadExperienceImage(file);
      setImages((prev) => [...prev, res.asset]);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  }

  async function submitWithStatus(targetStatus: ExperienceStatus) {
    setServerError(null);
    setFieldErrors({});

    const payload = {
      eventId: eventId || null,
      eventTitle: eventId ? null : eventTitle || null,
      participationId: participationId || null,
      title,
      description,
      whatLearned: whatLearned || null,
      challengesFaced: challengesFaced || null,
      tipsForParticipants: tipsForParticipants || null,
      status: targetStatus,
      imageFileIds: images.map((img) => img.id),
    };

    const parsed = createExperienceSchema.safeParse(payload);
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
        await experiencesApi.update(recordId, parsed.data);
      } else {
        await experiencesApi.create(parsed.data);
      }
      await onSaved();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to save experience.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitWithStatus('DRAFT');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/experiences/mine"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Experiences
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          {isEdit ? 'Edit Experience Post' : 'Share Your Event Experience'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Save as a draft anytime, or submit for admin moderation to publish on event pages and the
          Experiences feed.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="surface-card space-y-5 p-6" noValidate>
        {serverError ? <AlertBanner variant="error">{serverError}</AlertBanner> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="exp-event"
            label="BIT Event Hub Event"
            hint="Select an event or enter a custom event name below"
            error={fieldErrors.eventId}
          >
            <select
              id="exp-event"
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value);
                setParticipationId('');
              }}
              className={INPUT_CLASS}
            >
              <option value="">Other / Custom Event</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </FormField>

          {!eventId ? (
            <FormField
              id="exp-custom-event"
              label="Custom Event Title"
              error={fieldErrors.eventTitle}
              required
            >
              <input
                id="exp-custom-event"
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Regional Coding Marathon 2026"
                className={INPUT_CLASS}
              />
            </FormField>
          ) : (
            <FormField
              id="exp-participation"
              label="Link Participation Record (Optional)"
              error={fieldErrors.participationId}
            >
              <select
                id="exp-participation"
                value={participationId}
                onChange={(e) => setParticipationId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">None linked</option>
                {matchingParticipations.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.eventTitle} ({p.status})
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>

        <FormField id="exp-title" label="Post Title" error={fieldErrors.title} required>
          <input
            id="exp-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="24 Hours Building an Edge-AI Prototype at BIT Hackathon"
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="exp-description"
          label="Experience Description"
          hint="Minimum 20 characters"
          error={fieldErrors.description}
          required
        >
          <textarea
            id="exp-description"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Walk members through the problem statement, team workflow, judging rounds, and atmosphere..."
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="exp-learned"
          label="What You Learned (Optional)"
          error={fieldErrors.whatLearned}
        >
          <textarea
            id="exp-learned"
            rows={3}
            value={whatLearned}
            onChange={(e) => setWhatLearned(e.target.value)}
            placeholder="Technical concepts, tools, or presentation skills gained..."
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="exp-challenges"
            label="Challenges Faced (Optional)"
            error={fieldErrors.challengesFaced}
          >
            <textarea
              id="exp-challenges"
              rows={3}
              value={challengesFaced}
              onChange={(e) => setChallengesFaced(e.target.value)}
              placeholder="Time limits, deployment hurdles, or debugging issues..."
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="exp-tips"
            label="Tips for Future Participants (Optional)"
            error={fieldErrors.tipsForParticipants}
          >
            <textarea
              id="exp-tips"
              rows={3}
              value={tipsForParticipants}
              onChange={(e) => setTipsForParticipants(e.target.value)}
              placeholder="Preparation advice, starter templates, or demo strategy..."
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor="exp-image-upload"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Photos (Optional, up to {MAX_EXPERIENCE_IMAGES})
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PNG, JPEG, or WEBP up to 5 MB each.
              </p>
            </div>
            <label
              htmlFor="exp-image-upload"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" />
              {isUploading ? 'Uploading...' : 'Add Photo'}
            </label>
            <input
              id="exp-image-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleImageUpload(e)}
              disabled={isUploading || images.length >= MAX_EXPERIENCE_IMAGES}
              className="sr-only"
            />
          </div>

          {images.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {images.map((img) => (
                <div
                  key={img.id}
                  className="surface-subtle flex items-center justify-between gap-2 p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={resolveAssetUrl(img.url)}
                      alt={img.originalFilename}
                      className="h-12 w-16 rounded object-cover"
                    />
                    <span className="truncate text-xs text-slate-700 dark:text-slate-200">
                      {img.originalFilename}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((item) => item.id !== img.id))}
                    className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                    aria-label={`Remove ${img.originalFilename}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Link
            to="/experiences/mine"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || isUploading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <BookOpen className="h-4 w-4" />
            Save as Draft
          </button>
          <button
            type="button"
            disabled={isSubmitting || isUploading}
            onClick={() => void submitWithStatus('PUBLISHED')}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Send className="h-4 w-4" />
            {isSubmitting ? 'Submitting...' : 'Submit for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
