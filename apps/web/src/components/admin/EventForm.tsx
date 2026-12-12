import {
  DIFFICULTY_LEVELS,
  EVENT_MODES,
  PARTICIPATION_TYPES,
  YEAR_OF_STUDY_OPTIONS,
  createEventSchema,
  saveExtractionDraftSchema,
  updateEventSchema,
  type CreateEventInput,
  type DifficultyLevel,
  type EventCategoryDto,
  type EventDto,
  type EventMode,
  type EventRoundInput,
  type ExtractedEventData,
  type ExtractionFieldEvidence,
  type ParticipationType,
  type SaveExtractionDraftInput,
  type UncertainField,
  type UpdateEventInput,
} from '@bit-event-hub/shared';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '../../utils/dateHelpers';
import { formatYearLabel, parseCommaTags } from '../../utils/formHelpers';
import { toSafeExternalHref } from '../../utils/urlHelpers';
import { AlertBanner } from '../AlertBanner';
import { FormField, INPUT_CLASS } from '../FormField';

interface EditableRound {
  key: string;
  id?: string;
  name: string;
  roundType: string;
  beginsText: string;
  endsText: string;
  roundDate: string;
  roundEndDate: string;
  submissionDeadline: string;
  description: string;
  sourceExcerpt: string;
  originalDateText: string;
  isFinale: boolean;
  needsReview: boolean;
}

interface EditableScheduleRow {
  key: string;
  period: string;
  beginsText: string;
  endsText: string;
  startDate: string;
  endDate: string;
  scheduleType: string;
  sourceExcerpt: string;
  needsReview: boolean;
  reviewReason: string;
}

const SCHEDULE_TYPES = [
  'REGISTRATION',
  'SUBMISSION',
  'ROUND',
  'FINALE',
  'RESULT',
  'OTHER',
] as const;

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1]! : '';
}

function fromDateInputToIso(dateStr: string): string | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  return `${trimmed}T00:00:00.000Z`;
}

interface EventFormProps {
  mode: 'create' | 'edit' | 'extraction';
  categories: EventCategoryDto[];
  initialEvent?: EventDto;
  initialExtraction?: ExtractedEventData | null;
  extractionEvidence?: ExtractionFieldEvidence[];
  uncertainFields?: UncertainField[];
  isSubmitting: boolean;
  serverError: string | null;
  serverFieldErrors?: Record<string, string>;
  onSubmitCreate?: (input: CreateEventInput) => void;
  onSubmitEdit?: (input: UpdateEventInput) => void;
  onSubmitExtractionDraft?: (input: Omit<SaveExtractionDraftInput, 'ignoreDuplicates'>) => void;
}

function FieldEvidenceBadge({
  evidence,
  uncertainReason,
}: {
  evidence?: ExtractionFieldEvidence;
  uncertainReason?: string;
}) {
  if (!evidence && !uncertainReason) return null;
  const isUncertain = Boolean(
    uncertainReason || evidence?.status === 'UNCERTAIN' || evidence?.status === 'NEEDS_REVIEW',
  );
  return (
    <div className="mt-1 space-y-1 text-[11px]">
      <div className="flex flex-wrap items-center gap-1.5">
        {isUncertain ? (
          <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
            <AlertTriangle className="h-3 w-3" />
            Needs Review
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            Confirmed
          </span>
        )}
        {uncertainReason || evidence?.reason ? (
          <span className="text-slate-600 dark:text-slate-400">
            {uncertainReason ?? evidence?.reason}
          </span>
        ) : null}
      </div>
      {evidence?.originalText ? (
        <p className="text-slate-500 dark:text-slate-400">
          Original text: <span className="font-mono">{evidence.originalText}</span>
        </p>
      ) : null}
      {evidence?.sourceExcerpt ? (
        <p className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
          Source context: &ldquo;{evidence.sourceExcerpt}&rdquo;
        </p>
      ) : null}
    </div>
  );
}

export function EventForm({
  mode,
  categories,
  initialEvent,
  initialExtraction,
  extractionEvidence,
  uncertainFields,
  isSubmitting,
  serverError,
  serverFieldErrors,
  onSubmitCreate,
  onSubmitEdit,
  onSubmitExtractionDraft,
}: EventFormProps) {
  const seed = initialEvent ?? initialExtraction;

  const evidenceList = extractionEvidence ?? initialExtraction?.evidence ?? [];
  const uncertainList = uncertainFields ?? [];
  const findEvidence = (field: string) => evidenceList.find((e) => e.field === field);
  const findUncertainReason = (field: string) =>
    uncertainList.find((u) => u.field === field)?.reason;

  const [title, setTitle] = useState(seed?.title ?? '');
  const [slug, setSlug] = useState(initialEvent?.slug ?? '');
  const [organiser, setOrganiser] = useState(seed?.organiser ?? '');
  const [categoryId, setCategoryId] = useState(seed?.categoryId ?? categories[0]?.id ?? '');
  const [shortDescription, setShortDescription] = useState(seed?.shortDescription ?? '');
  const [description, setDescription] = useState(seed?.description ?? '');
  const [featured, setFeatured] = useState(initialEvent?.featured ?? false);

  const [eligibleYears, setEligibleYears] = useState<number[]>(seed?.eligibleYears ?? []);
  const [eligibleDepartmentsInput, setEligibleDepartmentsInput] = useState(
    (seed?.eligibleDepartments ?? []).join(', '),
  );
  const [eligibilityDescription, setEligibilityDescription] = useState(
    seed?.eligibilityDescription ?? '',
  );
  const [difficultyLevel, setDifficultyLevel] = useState<string>(seed?.difficultyLevel ?? '');

  const [participationType, setParticipationType] = useState<ParticipationType>(
    seed?.participationType ?? 'INDIVIDUAL',
  );
  const [minimumTeamSize, setMinimumTeamSize] = useState(
    seed?.minimumTeamSize !== null && seed?.minimumTeamSize !== undefined
      ? String(seed.minimumTeamSize)
      : '',
  );
  const [maximumTeamSize, setMaximumTeamSize] = useState(
    seed?.maximumTeamSize !== null && seed?.maximumTeamSize !== undefined
      ? String(seed.maximumTeamSize)
      : '',
  );

  const [registrationStartDate, setRegistrationStartDate] = useState(
    toDatetimeLocalValue(seed?.registrationStartDate),
  );
  const [registrationDeadline, setRegistrationDeadline] = useState(
    toDatetimeLocalValue(seed?.registrationDeadline),
  );
  const [eventStartDate, setEventStartDate] = useState(toDatetimeLocalValue(seed?.eventStartDate));
  const [eventEndDate, setEventEndDate] = useState(toDatetimeLocalValue(seed?.eventEndDate));
  const [submissionDeadline, setSubmissionDeadline] = useState(
    toDatetimeLocalValue(seed?.submissionDeadline),
  );
  const [resultAnnouncementDate, setResultAnnouncementDate] = useState(
    toDatetimeLocalValue(seed?.resultAnnouncementDate),
  );

  const [rounds, setRounds] = useState<EditableRound[]>(() => {
    const rawRounds = initialEvent?.rounds ?? initialExtraction?.rounds ?? [];
    return rawRounds.map((r, idx) => ({
      key: 'id' in r && r.id ? r.id : `round-${idx + 1}`,
      id: 'id' in r ? r.id : undefined,
      name: r.name,
      roundType: r.roundType ?? '',
      beginsText: 'beginsText' in r && r.beginsText ? r.beginsText : '',
      endsText: 'endsText' in r && r.endsText ? r.endsText : '',
      roundDate: toDatetimeLocalValue(r.roundDate),
      roundEndDate: toDatetimeLocalValue(r.roundEndDate),
      submissionDeadline: toDatetimeLocalValue(r.submissionDeadline),
      description: r.description ?? '',
      sourceExcerpt: r.sourceExcerpt ?? '',
      originalDateText: r.originalDateText ?? '',
      isFinale: Boolean(r.isFinale),
      needsReview: 'needsReview' in r ? Boolean(r.needsReview) : false,
    }));
  });

  const [scheduleRows, setScheduleRows] = useState<EditableScheduleRow[]>(() => {
    const rawSchedule = initialExtraction?.scheduleRows ?? [];
    return rawSchedule.map((row, idx) => ({
      key: `sched-${idx + 1}`,
      period: row.period,
      beginsText: row.beginsText ?? '',
      endsText: row.endsText ?? '',
      startDate: toDateInputValue(row.startDate),
      endDate: toDateInputValue(row.endDate),
      scheduleType: row.scheduleType ?? 'ROUND',
      sourceExcerpt: row.sourceExcerpt ?? '',
      needsReview: Boolean(row.needsReview),
      reviewReason: row.reviewReason ?? '',
    }));
  });

  const [officialRegistrationUrl, setOfficialRegistrationUrl] = useState(
    seed?.officialRegistrationUrl ?? seed?.registrationUrl ?? '',
  );
  const [collegeProofSubmissionUrl, setCollegeProofSubmissionUrl] = useState(
    seed?.collegeProofSubmissionUrl ?? '',
  );
  const [registrationFee, setRegistrationFee] = useState(seed?.registrationFee ?? '');
  const [registrationInstructions, setRegistrationInstructions] = useState(
    seed?.registrationInstructions ?? '',
  );

  const [eventMode, setEventMode] = useState<EventMode>(seed?.mode ?? 'ONLINE');
  const [venue, setVenue] = useState(seed?.venue ?? '');
  const [prizeInformation, setPrizeInformation] = useState(seed?.prizeInformation ?? '');
  const [certificateOption, setCertificateOption] = useState<string>(
    seed?.certificateAvailable === true
      ? 'true'
      : seed?.certificateAvailable === false
        ? 'false'
        : '',
  );
  const [officialWebsite, setOfficialWebsite] = useState(seed?.officialWebsite ?? '');

  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const fieldErrors = { ...clientErrors, ...serverFieldErrors };

  function toggleYear(year: number) {
    setEligibleYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year].sort((a, b) => a - b),
    );
  }

  function addRound() {
    setRounds((prev) => [
      ...prev,
      {
        key: `round-new-${Date.now()}-${prev.length}`,
        name: `Round ${prev.length + 1}`,
        roundType: '',
        beginsText: '',
        endsText: '',
        roundDate: '',
        roundEndDate: '',
        submissionDeadline: '',
        description: '',
        sourceExcerpt: '',
        originalDateText: '',
        isFinale: false,
        needsReview: false,
      },
    ]);
  }

  function updateRound(key: string, patch: Partial<EditableRound>) {
    setRounds((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function removeRound(key: string) {
    setRounds((prev) => prev.filter((r) => r.key !== key));
  }

  function syncScheduleRowsToEvent(nextRows: EditableScheduleRow[]) {
    setScheduleRows(nextRows);

    const regRow = nextRows.find((r) => r.scheduleType === 'REGISTRATION');
    if (regRow) {
      if (regRow.startDate) {
        setRegistrationStartDate(toDatetimeLocalValue(fromDateInputToIso(regRow.startDate)));
      } else if (!regRow.startDate && regRow.beginsText) {
        setRegistrationStartDate('');
      }
      if (regRow.endDate) {
        setRegistrationDeadline(toDatetimeLocalValue(fromDateInputToIso(regRow.endDate)));
      }
    }

    const resultRow = nextRows.find((r) => r.scheduleType === 'RESULT');
    if (resultRow && (resultRow.endDate || resultRow.startDate)) {
      setResultAnnouncementDate(
        toDatetimeLocalValue(fromDateInputToIso(resultRow.endDate || resultRow.startDate)),
      );
    }

    const existingByName = new Map(rounds.map((r) => [r.name.trim().toLowerCase(), r]));
    const derivedRounds: EditableRound[] = nextRows
      .filter((r) => r.scheduleType !== 'REGISTRATION' && r.scheduleType !== 'RESULT')
      .map((r, idx) => {
        const prevMatch = existingByName.get(r.period.trim().toLowerCase());
        const startIso = fromDateInputToIso(r.startDate);
        const endIso = fromDateInputToIso(r.endDate);
        const hasRange = Boolean(startIso && endIso);
        const hasOnlyEnd = !startIso && Boolean(endIso);
        const origDateText = [r.beginsText.trim(), r.endsText.trim()].filter(Boolean).join(' — ');
        return {
          key: r.key || `round-sched-${idx + 1}`,
          id: prevMatch?.id,
          name: r.period,
          roundType: r.scheduleType || 'ROUND',
          beginsText: r.beginsText,
          endsText: r.endsText,
          roundDate: toDatetimeLocalValue(startIso),
          roundEndDate: hasRange ? toDatetimeLocalValue(endIso) : '',
          submissionDeadline: hasOnlyEnd ? toDatetimeLocalValue(endIso) : '',
          description: prevMatch?.description ?? '',
          sourceExcerpt: r.sourceExcerpt,
          originalDateText: origDateText,
          isFinale: r.scheduleType === 'FINALE' || /\bfinale\b/i.test(r.period),
          needsReview: r.needsReview,
        };
      });
    setRounds(derivedRounds);
  }

  function addScheduleRow() {
    syncScheduleRowsToEvent([
      ...scheduleRows,
      {
        key: `sched-new-${Date.now()}-${scheduleRows.length}`,
        period: `Round ${scheduleRows.length + 1}`,
        beginsText: '',
        endsText: '',
        startDate: '',
        endDate: '',
        scheduleType: 'ROUND',
        sourceExcerpt: '',
        needsReview: false,
        reviewReason: '',
      },
    ]);
  }

  function updateScheduleRow(key: string, patch: Partial<EditableScheduleRow>) {
    syncScheduleRowsToEvent(
      scheduleRows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function deleteScheduleRow(key: string) {
    syncScheduleRowsToEvent(scheduleRows.filter((row) => row.key !== key));
  }

  function moveScheduleRow(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= scheduleRows.length) return;
    const copy = [...scheduleRows];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved!);
    syncScheduleRowsToEvent(copy);
  }

  function buildPayloadBase() {
    const cleanOfficialUrl = officialRegistrationUrl.trim() || null;
    const roundInputs: EventRoundInput[] = rounds
      .filter((r) => r.name.trim().length > 0)
      .map((r, idx) => ({
        ...(r.id ? { id: r.id } : {}),
        roundOrder: idx + 1,
        name: r.name.trim(),
        roundType: r.roundType.trim() || null,
        beginsText: r.beginsText.trim() || null,
        endsText: r.endsText.trim() || null,
        roundDate: fromDatetimeLocalValue(r.roundDate),
        roundEndDate: fromDatetimeLocalValue(r.roundEndDate),
        submissionDeadline: fromDatetimeLocalValue(r.submissionDeadline),
        description: r.description.trim() || null,
        sourceExcerpt: r.sourceExcerpt.trim() || null,
        originalDateText: r.originalDateText.trim() || null,
        isFinale: r.isFinale,
      }));

    return {
      title,
      ...(slug.trim() ? { slug: slug.trim() } : {}),
      shortDescription,
      description,
      organiser,
      categoryId,
      eligibleYears,
      eligibleDepartments: parseCommaTags(eligibleDepartmentsInput),
      eligibilityDescription: eligibilityDescription.trim() || null,
      difficultyLevel: (difficultyLevel || null) as DifficultyLevel | null,
      participationType,
      minimumTeamSize: minimumTeamSize.trim() ? Number(minimumTeamSize) : null,
      maximumTeamSize: maximumTeamSize.trim() ? Number(maximumTeamSize) : null,
      registrationStartDate: fromDatetimeLocalValue(registrationStartDate),
      registrationDeadline: fromDatetimeLocalValue(registrationDeadline),
      eventStartDate: fromDatetimeLocalValue(eventStartDate),
      eventEndDate: fromDatetimeLocalValue(eventEndDate),
      submissionDeadline: fromDatetimeLocalValue(submissionDeadline),
      resultAnnouncementDate: fromDatetimeLocalValue(resultAnnouncementDate),
      registrationUrl: cleanOfficialUrl,
      officialRegistrationUrl: cleanOfficialUrl,
      collegeProofSubmissionUrl: collegeProofSubmissionUrl.trim() || null,
      registrationFee: registrationFee.trim() || null,
      registrationInstructions: registrationInstructions.trim() || null,
      mode: eventMode,
      venue: venue.trim() || null,
      prizeInformation: prizeInformation.trim() || null,
      certificateAvailable:
        certificateOption === 'true' ? true : certificateOption === 'false' ? false : null,
      officialWebsite: officialWebsite.trim() || null,
      rounds: roundInputs,
      featured,
    };
  }

  function submitForm(targetStatus: 'DRAFT' | 'PUBLISHED') {
    setClientErrors({});
    const base = buildPayloadBase();

    if (mode === 'create' && onSubmitCreate) {
      const parsed = createEventSchema.safeParse({ ...base, status: targetStatus });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? '');
          if (key && !nextErrors[key]) nextErrors[key] = issue.message;
        }
        setClientErrors(nextErrors);
        return;
      }
      onSubmitCreate(parsed.data);
      return;
    }

    if (mode === 'extraction' && onSubmitExtractionDraft) {
      const parsed = saveExtractionDraftSchema.safeParse({ ...base, ignoreDuplicates: false });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? '');
          if (key && !nextErrors[key]) nextErrors[key] = issue.message;
        }
        setClientErrors(nextErrors);
        return;
      }
      const { ignoreDuplicates: _ignored, ...draftPayload } = parsed.data;
      onSubmitExtractionDraft(draftPayload);
      return;
    }

    const parsed = updateEventSchema.safeParse(base);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setClientErrors(nextErrors);
      return;
    }

    if (mode === 'edit' && onSubmitEdit) {
      onSubmitEdit(parsed.data);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitForm('DRAFT');
      }}
      className="space-y-6"
      noValidate
    >
      {serverError ? <AlertBanner variant="error">{serverError}</AlertBanner> : null}

      {/* 1. Basic Information */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          1. Basic Information
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ev-title" label="Event Title" error={fieldErrors.title} required>
            <input
              id="ev-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="BIT National Hackathon 2026"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="ev-slug"
            label="URL Slug"
            hint="Optional. Auto-generated from title if left blank."
            error={fieldErrors.slug}
          >
            <input
              id="ev-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="bit-national-hackathon-2026"
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ev-organiser" label="Organiser" error={fieldErrors.organiser} required>
            <input
              id="ev-organiser"
              type="text"
              value={organiser}
              onChange={(e) => setOrganiser(e.target.value)}
              placeholder="BIT Coding Club / IEEE"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="ev-category" label="Category" error={fieldErrors.categoryId} required>
            <select
              id="ev-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Select category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField
          id="ev-short-desc"
          label="Short Description"
          hint="Concise summary displayed on event discovery cards."
          error={fieldErrors.shortDescription}
          required
        >
          <textarea
            id="ev-short-desc"
            rows={2}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField id="ev-desc" label="Full Description" error={fieldErrors.description} required>
          <textarea
            id="ev-desc"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 bg-white accent-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:accent-slate-100"
          />
          Highlight as Featured Event on the public landing page
        </label>
      </section>

      {/* 2. Eligibility */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">2. Eligibility</h2>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Eligible Years of Study (leave unchecked for all years)
          </p>
          <div className="flex flex-wrap gap-3">
            {YEAR_OF_STUDY_OPTIONS.map((yr) => (
              <label
                key={yr}
                className="surface-subtle inline-flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
              >
                <input
                  type="checkbox"
                  checked={eligibleYears.includes(yr)}
                  onChange={() => toggleYear(yr)}
                  className="h-3.5 w-3.5 rounded border-slate-300 bg-white accent-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:accent-slate-100"
                />
                {formatYearLabel(yr)}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="ev-depts"
            label="Eligible Departments"
            hint="Comma-separated (e.g., CSE, IT, ECE). Leave blank if open to all."
            error={fieldErrors.eligibleDepartments}
          >
            <input
              id="ev-depts"
              type="text"
              value={eligibleDepartmentsInput}
              onChange={(e) => setEligibleDepartmentsInput(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="ev-difficulty"
            label="Difficulty Level"
            error={fieldErrors.difficultyLevel}
          >
            <select
              id="ev-difficulty"
              value={difficultyLevel}
              onChange={(e) => setDifficultyLevel(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Not specified</option>
              {DIFFICULTY_LEVELS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField
          id="ev-eligibility-desc"
          label="Additional Eligibility Notes"
          error={fieldErrors.eligibilityDescription}
        >
          <input
            id="ev-eligibility-desc"
            type="text"
            value={eligibilityDescription}
            onChange={(e) => setEligibilityDescription(e.target.value)}
            placeholder="Open to undergraduate engineering students across India"
            className={INPUT_CLASS}
          />
        </FormField>
      </section>

      {/* 3. Participation */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">3. Participation</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            id="ev-participation"
            label="Participation Type"
            error={fieldErrors.participationType}
          >
            <select
              id="ev-participation"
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

          <FormField id="ev-min-team" label="Minimum Team Size" error={fieldErrors.minimumTeamSize}>
            <input
              id="ev-min-team"
              type="number"
              min={1}
              max={50}
              value={minimumTeamSize}
              onChange={(e) => setMinimumTeamSize(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="ev-max-team" label="Maximum Team Size" error={fieldErrors.maximumTeamSize}>
            <input
              id="ev-max-team"
              type="number"
              min={1}
              max={50}
              value={maximumTeamSize}
              onChange={(e) => setMaximumTeamSize(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>
      </section>

      {/* 4. Important Dates & Event Schedule */}
      <section className="surface-card space-y-5 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            4. Important Dates
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Entered in your local time and stored in UTC. Registration deadline, main event dates,
            and round milestones are tracked separately — leave unknown dates blank.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField
            id="ev-reg-start"
            label="Registration Start Date"
            error={fieldErrors.registrationStartDate}
          >
            <input
              id="ev-reg-start"
              type="datetime-local"
              value={registrationStartDate}
              onChange={(e) => setRegistrationStartDate(e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldEvidenceBadge
              evidence={findEvidence('registrationStartDate')}
              uncertainReason={findUncertainReason('registrationStartDate')}
            />
          </FormField>

          <FormField
            id="ev-reg-deadline"
            label="Registration Deadline"
            error={fieldErrors.registrationDeadline}
          >
            <input
              id="ev-reg-deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldEvidenceBadge
              evidence={findEvidence('registrationDeadline')}
              uncertainReason={findUncertainReason('registrationDeadline')}
            />
          </FormField>

          <FormField
            id="ev-sub-deadline"
            label="General Submission Deadline"
            error={fieldErrors.submissionDeadline}
          >
            <input
              id="ev-sub-deadline"
              type="datetime-local"
              value={submissionDeadline}
              onChange={(e) => setSubmissionDeadline(e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldEvidenceBadge
              evidence={findEvidence('submissionDeadline')}
              uncertainReason={findUncertainReason('submissionDeadline')}
            />
          </FormField>

          <FormField id="ev-start" label="Event Start Date" error={fieldErrors.eventStartDate}>
            <input
              id="ev-start"
              type="datetime-local"
              value={eventStartDate}
              onChange={(e) => setEventStartDate(e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldEvidenceBadge
              evidence={findEvidence('eventStartDate')}
              uncertainReason={findUncertainReason('eventStartDate')}
            />
          </FormField>

          <FormField id="ev-end" label="Event End Date" error={fieldErrors.eventEndDate}>
            <input
              id="ev-end"
              type="datetime-local"
              value={eventEndDate}
              onChange={(e) => setEventEndDate(e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldEvidenceBadge
              evidence={findEvidence('eventEndDate')}
              uncertainReason={findUncertainReason('eventEndDate')}
            />
          </FormField>

          <FormField
            id="ev-result-date"
            label="Result Announcement Date"
            error={fieldErrors.resultAnnouncementDate}
          >
            <input
              id="ev-result-date"
              type="datetime-local"
              value={resultAnnouncementDate}
              onChange={(e) => setResultAnnouncementDate(e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldEvidenceBadge
              evidence={findEvidence('resultAnnouncementDate')}
              uncertainReason={findUncertainReason('resultAnnouncementDate')}
            />
          </FormField>
        </div>

        {/* Extracted Plain-Text Schedule Table (Period | Begins | Ends | Start Date | End Date) */}
        {mode === 'extraction' || scheduleRows.length > 0 ? (
          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <Table2 className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                  Extracted Schedule Table
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review Period, Begins, and Ends columns directly. Textual values like
                  &ldquo;Opens&rdquo; keep Start Date blank until an actual date begins. Edits
                  automatically update event deadlines and rounds below.
                </p>
              </div>
              <button
                type="button"
                onClick={addScheduleRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Schedule Row
              </button>
            </div>

            {scheduleRows.length === 0 ? (
              <p className="surface-subtle px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                No tabular schedule rows extracted from source text. Click &ldquo;Add Schedule
                Row&rdquo; if you want to enter a Period / Begins / Ends schedule table manually.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-950/70 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2.5">Period</th>
                      <th className="px-3 py-2.5">Begins</th>
                      <th className="px-3 py-2.5">Ends</th>
                      <th className="px-3 py-2.5">Start Date</th>
                      <th className="px-3 py-2.5">End Date</th>
                      <th className="px-3 py-2.5">Role / Deadline</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                    {scheduleRows.map((row, idx) => {
                      const isRegDeadline =
                        row.scheduleType === 'REGISTRATION' && Boolean(row.endDate);
                      const isRoundDeadline =
                        row.scheduleType !== 'REGISTRATION' &&
                        row.scheduleType !== 'RESULT' &&
                        !row.startDate &&
                        Boolean(row.endDate);
                      return (
                        <tr key={row.key} className="align-top">
                          <td className="min-w-[200px] px-3 py-2.5">
                            <input
                              type="text"
                              aria-label={`Schedule period row ${idx + 1}`}
                              value={row.period}
                              onChange={(e) =>
                                updateScheduleRow(row.key, { period: e.target.value })
                              }
                              className={`${INPUT_CLASS} py-1.5 text-xs`}
                            />
                            {row.needsReview ? (
                              <p className="mt-1 inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                {row.reviewReason || 'Needs Review'}
                              </p>
                            ) : null}
                            {row.sourceExcerpt ? (
                              <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                Source: &ldquo;{row.sourceExcerpt}&rdquo;
                              </p>
                            ) : null}
                          </td>
                          <td className="min-w-[130px] px-3 py-2.5">
                            <input
                              type="text"
                              aria-label={`Begins text row ${idx + 1}`}
                              value={row.beginsText}
                              placeholder="Opens / Date"
                              onChange={(e) =>
                                updateScheduleRow(row.key, { beginsText: e.target.value })
                              }
                              className={`${INPUT_CLASS} py-1.5 text-xs`}
                            />
                          </td>
                          <td className="min-w-[130px] px-3 py-2.5">
                            <input
                              type="text"
                              aria-label={`Ends text row ${idx + 1}`}
                              value={row.endsText}
                              placeholder="Closing date"
                              onChange={(e) =>
                                updateScheduleRow(row.key, { endsText: e.target.value })
                              }
                              className={`${INPUT_CLASS} py-1.5 text-xs`}
                            />
                          </td>
                          <td className="min-w-[140px] px-3 py-2.5">
                            <input
                              type="date"
                              aria-label={`Start date row ${idx + 1}`}
                              value={row.startDate}
                              onChange={(e) =>
                                updateScheduleRow(row.key, { startDate: e.target.value })
                              }
                              className={`${INPUT_CLASS} py-1.5 text-xs`}
                            />
                            {!row.startDate ? (
                              <span className="mt-1 block text-[10px] text-slate-400 dark:text-slate-500">
                                Not specified
                              </span>
                            ) : null}
                          </td>
                          <td className="min-w-[140px] px-3 py-2.5">
                            <input
                              type="date"
                              aria-label={`End date row ${idx + 1}`}
                              value={row.endDate}
                              onChange={(e) =>
                                updateScheduleRow(row.key, { endDate: e.target.value })
                              }
                              className={`${INPUT_CLASS} py-1.5 text-xs`}
                            />
                            {!row.endDate ? (
                              <span className="mt-1 block text-[10px] text-slate-400 dark:text-slate-500">
                                Not specified
                              </span>
                            ) : null}
                          </td>
                          <td className="min-w-[140px] px-3 py-2.5">
                            <select
                              aria-label={`Schedule type row ${idx + 1}`}
                              value={row.scheduleType}
                              onChange={(e) =>
                                updateScheduleRow(row.key, { scheduleType: e.target.value })
                              }
                              className={`${INPUT_CLASS} py-1.5 text-xs`}
                            >
                              {SCHEDULE_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            {isRegDeadline ? (
                              <span className="mt-1 inline-block rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
                                Registration Deadline
                              </span>
                            ) : isRoundDeadline ? (
                              <span className="mt-1 inline-block rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                                Round Deadline
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveScheduleRow(idx, -1)}
                                aria-label={`Move schedule row ${idx + 1} up`}
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === scheduleRows.length - 1}
                                onClick={() => moveScheduleRow(idx, 1)}
                                aria-label={`Move schedule row ${idx + 1} down`}
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteScheduleRow(row.key)}
                                aria-label={`Delete schedule row ${idx + 1}`}
                                className="rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/15"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {/* Dynamic Event Schedule & Rounds */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Event Schedule &amp; Rounds
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track Round 1, Round 2, Grand Finale, and per-round submission deadlines in order.
              </p>
            </div>
            <button
              type="button"
              onClick={addRound}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Round
            </button>
          </div>

          {rounds.length === 0 ? (
            <p className="surface-subtle px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
              No individual rounds added yet. Click &ldquo;Add Round&rdquo; to define multi-round
              schedules or finale milestones.
            </p>
          ) : (
            <div className="space-y-3">
              {rounds.map((round, index) => (
                <div key={round.key} className="surface-subtle space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-slate-100 dark:text-slate-950">
                        Round {index + 1}
                      </span>
                      {round.isFinale ? (
                        <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                          Finale
                        </span>
                      ) : null}
                      {round.needsReview ? (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                          <AlertTriangle className="h-3 w-3" />
                          Needs Review
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRound(round.key)}
                      aria-label={`Remove round ${index + 1}`}
                      className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField id={`round-name-${round.key}`} label="Round Name" required>
                      <input
                        id={`round-name-${round.key}`}
                        type="text"
                        value={round.name}
                        onChange={(e) => updateRound(round.key, { name: e.target.value })}
                        placeholder="Round 1 — Online Screening"
                        className={INPUT_CLASS}
                      />
                    </FormField>

                    <FormField id={`round-type-${round.key}`} label="Round Type (Optional)">
                      <input
                        id={`round-type-${round.key}`}
                        type="text"
                        value={round.roundType}
                        onChange={(e) => updateRound(round.key, { roundType: e.target.value })}
                        placeholder="Screening / Prototype / Finale"
                        className={INPUT_CLASS}
                      />
                    </FormField>

                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={round.isFinale}
                          onChange={(e) => updateRound(round.key, { isFinale: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300 accent-slate-900 dark:border-slate-600 dark:accent-slate-100"
                        />
                        Mark as Finale / Grand Finale
                      </label>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField id={`round-date-${round.key}`} label="Round Date">
                      <input
                        id={`round-date-${round.key}`}
                        type="datetime-local"
                        value={round.roundDate}
                        onChange={(e) => updateRound(round.key, { roundDate: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </FormField>

                    <FormField id={`round-end-${round.key}`} label="Round End Date (if range)">
                      <input
                        id={`round-end-${round.key}`}
                        type="datetime-local"
                        value={round.roundEndDate}
                        onChange={(e) => updateRound(round.key, { roundEndDate: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </FormField>

                    <FormField
                      id={`round-sub-${round.key}`}
                      label="Round Submission / Reg Deadline"
                    >
                      <input
                        id={`round-sub-${round.key}`}
                        type="datetime-local"
                        value={round.submissionDeadline}
                        onChange={(e) =>
                          updateRound(round.key, { submissionDeadline: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </FormField>
                  </div>

                  <FormField
                    id={`round-desc-${round.key}`}
                    label="Description / Instructions (Optional)"
                  >
                    <input
                      id={`round-desc-${round.key}`}
                      type="text"
                      value={round.description}
                      onChange={(e) => updateRound(round.key, { description: e.target.value })}
                      placeholder="Short round criteria, format, or submission instructions..."
                      className={INPUT_CLASS}
                    />
                  </FormField>

                  {round.originalDateText || round.sourceExcerpt ? (
                    <div className="rounded border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                      {round.originalDateText ? (
                        <p>
                          Original date text:{' '}
                          <span className="font-mono">{round.originalDateText}</span>
                        </p>
                      ) : null}
                      {round.sourceExcerpt ? (
                        <p className="mt-0.5">Source: &ldquo;{round.sourceExcerpt}&rdquo;</p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Registration Links & Fees */}
      <section className="surface-card space-y-4 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            5. Registration
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Keep external organiser registration links separate from internal college proof
            submission forms.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="ev-reg-url"
            label="Official Event Registration URL"
            hint="Organiser portal (Unstop, Devfolio, website, or organiser form)"
            error={fieldErrors.officialRegistrationUrl ?? fieldErrors.registrationUrl}
          >
            <div className="flex items-center gap-2">
              <input
                id="ev-reg-url"
                type="url"
                value={officialRegistrationUrl}
                onChange={(e) => setOfficialRegistrationUrl(e.target.value)}
                placeholder="https://unstop.com/..."
                className={INPUT_CLASS}
              />
              {(() => {
                const safeUrl = toSafeExternalHref(officialRegistrationUrl);
                return safeUrl ? (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Preview official registration link"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Open
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null;
              })()}
            </div>
            <FieldEvidenceBadge
              evidence={findEvidence('officialRegistrationUrl') ?? findEvidence('registrationUrl')}
              uncertainReason={
                findUncertainReason('officialRegistrationUrl') ??
                findUncertainReason('registrationUrl')
              }
            />
          </FormField>

          <FormField
            id="ev-proof-url"
            label="College Registration Proof Submission URL"
            hint="BIT college Google Form to upload registration proof after registering"
            error={fieldErrors.collegeProofSubmissionUrl}
          >
            <div className="flex items-center gap-2">
              <input
                id="ev-proof-url"
                type="url"
                value={collegeProofSubmissionUrl}
                onChange={(e) => setCollegeProofSubmissionUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/..."
                className={INPUT_CLASS}
              />
              {(() => {
                const safeProofUrl = toSafeExternalHref(collegeProofSubmissionUrl);
                return safeProofUrl ? (
                  <a
                    href={safeProofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Preview college proof submission link"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Open
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null;
              })()}
            </div>
            <FieldEvidenceBadge
              evidence={findEvidence('collegeProofSubmissionUrl')}
              uncertainReason={findUncertainReason('collegeProofSubmissionUrl')}
            />
          </FormField>

          <FormField id="ev-reg-fee" label="Registration Fee" error={fieldErrors.registrationFee}>
            <input
              id="ev-reg-fee"
              type="text"
              value={registrationFee}
              onChange={(e) => setRegistrationFee(e.target.value)}
              placeholder="Free / INR 200 per team"
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <FormField
          id="ev-reg-instructions"
          label="Registration Instructions"
          error={fieldErrors.registrationInstructions}
        >
          <textarea
            id="ev-reg-instructions"
            rows={2}
            value={registrationInstructions}
            onChange={(e) => setRegistrationInstructions(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>
      </section>

      {/* 6. Event Details */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">6. Event Details</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="ev-mode" label="Event Mode" error={fieldErrors.mode}>
            <select
              id="ev-mode"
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

          <FormField id="ev-venue" label="Venue" error={fieldErrors.venue}>
            <input
              id="ev-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Main Auditorium / Discord"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="ev-cert"
            label="Certificate Available"
            error={fieldErrors.certificateAvailable}
          >
            <select
              id="ev-cert"
              value={certificateOption}
              onChange={(e) => setCertificateOption(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Not specified</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ev-prizes" label="Prize Information" error={fieldErrors.prizeInformation}>
            <input
              id="ev-prizes"
              type="text"
              value={prizeInformation}
              onChange={(e) => setPrizeInformation(e.target.value)}
              placeholder="INR 50,000 prize pool + internship interviews"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="ev-website" label="Official Website" error={fieldErrors.officialWebsite}>
            <input
              id="ev-website"
              type="url"
              value={officialWebsite}
              onChange={(e) => setOfficialWebsite(e.target.value)}
              placeholder="https://example.edu/hackathon"
              className={INPUT_CLASS}
            />
          </FormField>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {mode === 'create' ? (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => submitForm('DRAFT')}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {isSubmitting ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => submitForm('PUBLISHED')}
              className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Event'}
            </button>
          </>
        ) : mode === 'extraction' ? (
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {isSubmitting ? 'Saving draft...' : 'Save as Draft'}
          </button>
        ) : (
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {isSubmitting ? 'Saving changes...' : 'Save Changes'}
          </button>
        )}
      </div>
    </form>
  );
}
