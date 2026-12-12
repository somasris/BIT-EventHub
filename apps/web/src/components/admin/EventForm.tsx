import {
  DIFFICULTY_LEVELS,
  EVENT_MODES,
  PARTICIPATION_TYPES,
  YEAR_OF_STUDY_OPTIONS,
  createEventSchema,
  updateEventSchema,
  type CreateEventInput,
  type DifficultyLevel,
  type EventCategoryDto,
  type EventDto,
  type EventMode,
  type ExtractedEventData,
  type ParticipationType,
  type UpdateEventInput,
} from '@bit-event-hub/shared';
import { useState } from 'react';
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '../../utils/dateHelpers';
import { formatYearLabel, parseCommaTags } from '../../utils/formHelpers';
import { AlertBanner } from '../AlertBanner';
import { FormField, INPUT_CLASS } from '../FormField';

interface EventFormProps {
  mode: 'create' | 'edit' | 'extraction';
  categories: EventCategoryDto[];
  initialEvent?: EventDto;
  initialExtraction?: ExtractedEventData | null;
  isSubmitting: boolean;
  serverError: string | null;
  serverFieldErrors?: Record<string, string>;
  onSubmitCreate?: (input: CreateEventInput) => void;
  onSubmitEdit?: (input: UpdateEventInput) => void;
  onSubmitExtractionDraft?: (input: UpdateEventInput) => void;
}

export function EventForm({
  mode,
  categories,
  initialEvent,
  initialExtraction,
  isSubmitting,
  serverError,
  serverFieldErrors,
  onSubmitCreate,
  onSubmitEdit,
  onSubmitExtractionDraft,
}: EventFormProps) {
  const seed = initialEvent ?? initialExtraction;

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

  const [registrationUrl, setRegistrationUrl] = useState(seed?.registrationUrl ?? '');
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

  function buildPayloadBase() {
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
      registrationUrl: registrationUrl.trim() || null,
      registrationFee: registrationFee.trim() || null,
      registrationInstructions: registrationInstructions.trim() || null,
      mode: eventMode,
      venue: venue.trim() || null,
      prizeInformation: prizeInformation.trim() || null,
      certificateAvailable:
        certificateOption === 'true' ? true : certificateOption === 'false' ? false : null,
      officialWebsite: officialWebsite.trim() || null,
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
    } else if (mode === 'extraction' && onSubmitExtractionDraft) {
      onSubmitExtractionDraft(parsed.data);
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

      {/* 4. Important Dates */}
      <section className="surface-card space-y-4 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            4. Important Dates
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Entered in your local time and stored in UTC. Leave blank if unknown; past dates are
            allowed for historical records.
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
          </FormField>

          <FormField
            id="ev-sub-deadline"
            label="Submission Deadline"
            error={fieldErrors.submissionDeadline}
          >
            <input
              id="ev-sub-deadline"
              type="datetime-local"
              value={submissionDeadline}
              onChange={(e) => setSubmissionDeadline(e.target.value)}
              className={INPUT_CLASS}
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
          </FormField>

          <FormField id="ev-end" label="Event End Date" error={fieldErrors.eventEndDate}>
            <input
              id="ev-end"
              type="datetime-local"
              value={eventEndDate}
              onChange={(e) => setEventEndDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>
      </section>

      {/* 5. Registration */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">5. Registration</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ev-reg-url" label="Registration URL" error={fieldErrors.registrationUrl}>
            <input
              id="ev-reg-url"
              type="url"
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://example.edu/register"
              className={INPUT_CLASS}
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
