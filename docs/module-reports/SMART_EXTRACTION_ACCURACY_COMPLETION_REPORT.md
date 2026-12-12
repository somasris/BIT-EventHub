# BIT Event Hub – Smart Extraction Accuracy & Registration Details Enhancement Report

**Scope:** Multi-Date / Multi-Round Extraction Accuracy, Separate Registration Links & Evidence Verification  
**Status:** Completed  
**Date:** 2026-12-12

---

## 1. Key Enhancements Implemented

### Accurate Multi-Date & Dynamic Round Schedule Extraction

- **Event-Level Date Distinction:** Separated `registrationStartDate`, `registrationDeadline` (overall last date to register), `submissionDeadline`, `eventStartDate`, `eventEndDate`, and `resultAnnouncementDate` so round dates or first-seen dates are never conflated with main registration deadlines or event start dates.
- **Dynamic Multi-Round Support (`EventRound`):** Supports an unlimited chronological sequence of rounds (`Round 1`, `Round 2`, ..., `Grand Finale`) with `roundOrder`, `name`, `roundType`, `roundDate`, `roundEndDate` (for multi-day rounds/ranges), `submissionDeadline` (per-round deadline distinct from overall registration deadline), `description`, `originalDateText`, `sourceExcerpt`, and `isFinale`.
- **Flexible Date Parsing & Ambiguity Protection (`parseFlexibleDate`):** Supports ISO dates, written dates (`15 January 2027`), and unambiguous `DD/MM/YYYY` / `DD-MM-YYYY` dates. When day and month are both `<= 12` (e.g., `05/06/2027`), the parser refuses to guess blindly, returning `iso: null` and flagging the candidate in `uncertainFields` and `unmappedItems` for admin verification.

### Separate Registration Links & Context Classification

- **`officialRegistrationUrl`:** Stores the organiser's official registration portal URL (e.g. external website, Unstop, Devfolio, organiser form), while keeping legacy `registrationUrl` synchronized strictly with the official link for existing discovery cards and calendar integrations.
- **`collegeProofSubmissionUrl`:** Independently stores the BIT college Google Form or proof upload URL where students submit registration proof after registering externally.
- **Line-Scoped Context Classification (`extractionPostProcessor.ts`):** Analyzes surrounding line context rather than crossing adjacent line boundaries. Automatically reclassifies a college proof-submission Google Form away from `officialRegistrationUrl` into `collegeProofSubmissionUrl` when context matches registration proof instructions, leaves `officialRegistrationUrl` null when only a college proof form exists, and retains unclear URLs in `unmappedItems` (`kind: "URL"`) flagged `NEEDS_REVIEW` rather than discarding or misassigning them.

### Extraction Evidence & Admin Review Workflow

- **Verification Without Fabricated Percentages:** Replaced numeric `%` confidence badges in `AdminExtractionReviewPage` with explicit `Confirmed` vs `Needs Review` statuses backed by verbatim `originalText` and `sourceExcerpt` evidence entries (`ExtractionFieldEvidence`) plus `Unmapped Dates & Links`.
- **Interactive Schedule & Link Editing (`EventForm`, `AdminExtractionReviewPage`):**
  - Added `Result Announcement Date` and dynamic **Event Schedule & Rounds** controls (`Add Round`, `Remove`, `Mark as Finale`, round dates, per-round deadlines, and inline source context).
  - Separated **Official Event Registration URL** and **College Registration Proof Submission URL** with clickable external preview links (`Open`) and inline verification evidence.
- **Public Event Display (`EventDetailPage`):** Shows both `"Register on Official Portal"` and `"Submit College Registration Proof"` action buttons, renders chronological **Event Schedule & Rounds**, and shows `Result Announcement` (displaying `"Not specified"` when absent).
- **Partial Event Update Safety:** Upgraded `updateEventSchema` and `events.service.ts` (`updateEvent`) so omitted fields during `PATCH /api/v1/admin/events/:id` preserve existing `officialRegistrationUrl`, `collegeProofSubmissionUrl`, `resultAnnouncementDate`, and `rounds` instead of accidentally clearing them.

---

## 2. Database & Migration Changes

Applied via safe additive migration `prisma/migrations/20261212144412_smart_extraction_rounds_and_reg_links/migration.sql` (without resetting or deleting any existing records):

- **`Event` additions:** `resultAnnouncementDate`, `officialRegistrationUrl`, `collegeProofSubmissionUrl`, and `rounds` (`EventRound[]`).
- **`EventRound` model:** `id`, `eventId` (`onDelete: Cascade`), `roundOrder`, `name`, `roundType`, `roundDate`, `roundEndDate`, `submissionDeadline`, `description`, `sourceExcerpt`, `originalDateText`, `isFinale`, timestamps, indexed by `(eventId, roundOrder)`.
- **`EventExtraction` addition:** `evidence` (`Json?`) storing structured verification excerpts alongside `extractedData`, `uncertainFields`, and existing history records.

---

## 3. Verification Results

All checks passed with zero errors and zero warnings after the final code edit:

- **Prisma (`prisma validate` & `pnpm.cmd run db:status`):** Schema valid; PostgreSQL `bit_event_hub` synchronized across all `7` migrations (`Database schema is up to date!`).
- **Format Check (`pnpm.cmd run format:check`):** Passed (`All matched files use Prettier code style!`).
- **Lint (`pnpm.cmd run lint`):** Passed (`0` errors, `0` warnings).
- **TypeScript (`pnpm.cmd run typecheck`):** Passed across `@bit-event-hub/shared`, `@bit-event-hub/api`, and `@bit-event-hub/web`.
- **Automated Test Suites (`pnpm.cmd run test`) — `80/80` tests passed across `20` test files:**
  - `@bit-event-hub/shared`: `1` file, `10/10` passed (`shared.test.ts` including multi-round extraction schemas, round date validation, and partial `updateEventSchema` checks).
  - `@bit-event-hub/api`: `10` files, `47/47` passed (`createInMemoryDb`), including all `8` existing pipeline tests in `extraction.test.ts` plus `3/3` new tests in `extractionAccuracy.test.ts` covering `DD/MM/YYYY`/written/ambiguous date handling, multi-round schedules + Finale + Result dates, official registration vs college proof URL classification, misclassified Google Form recovery, unclear URL/date retention, admin draft editing, and partial `PATCH` preservation.
  - `@bit-event-hub/web`: `9` files, `23/23` passed (mocked `fetch`), including `3/3` in `ExtractionAdmin.test.tsx` verifying dynamic **Add Round**, clickable previews for both registration links, **Verification & Source Evidence** without `%` percentages, and **Unmapped Dates & Links**.
- **Production Builds (`pnpm.cmd run build`):** Passed across `shared`, `api`, and `web` (`dist/index.html` `1.05 kB`, `dist/assets/index-CSsSG9A7.css` `71.41 kB`, `dist/assets/index-B4jRRba5.js` `1,304.49 kB` built in `1.66s`).

---

## 4. Known Limitations

- Live LLM accuracy depends on configured `AI_PROVIDER` (`gemini`/`openai`) behavior in production; automated test suites use deterministic AI mocks combined with the live backend `postProcessExtractionCandidate` verification layer and `inMemoryDb`.

---

## 5. Git Commits Created

- `ec71f61` — `feat(db,shared): add EventRound model, dual registration URLs, and extraction evidence schemas`
- `ed720db` — `feat(api): upgrade extraction pipeline for multi-round dates, proof links, and partial event updates`
- `5c26143` — `feat(web): enhance extraction review and event details with rounds, proof links, and verification evidence`
- `0a96d25` — `test: add multi-round, ambiguous date, dual-URL, and UI extraction accuracy tests`
- `e1404d9` — `docs(reports): add Smart Extraction accuracy and registration enhancement report`

---

## 6. Follow-Up Update: Text-Based Schedule Table Recognition

### Implemented Features

- **Plain-Text Schedule Table Parser (`apps/api/src/services/extraction/scheduleTableParser.ts`):**
  - Extracts multi-column `Period | Begins | Ends` tables copied as plain text from Gmail/Outlook announcements, handling irregular whitespace, tabs, multi-line wrapped period names (such as `Round 2 - 72-Hour Full` + `Software Clone Finale`), and multiple schedule tables per email.
  - Preserves textual values such as `"Opens"` in `beginsText` with `startDate: null` instead of forcing text into dates, while keeping exact source dates/years without year rewriting.
  - Flags incomplete, missing-column, or ambiguous numeric rows (`needsReview: true`, `reviewReason`) instead of silently merging or discarding rows.
- **Schedule Row & Round Reconciliation (`extractionPostProcessor.ts` & `aiExtraction.service.ts`):**
  - Maps `Registration` row `Ends` dates to `registrationDeadline` (and explicit non-textual `Begins` dates to `registrationStartDate`), `Result` rows to `resultAnnouncementDate`, and dynamic round rows (`Round 1`, `Round 2`, `Idea Submission`, `Screening`, `Prototype`, `Finale`, custom stages) to ordered `EventRound` entries preserving `beginsText` and `endsText`.
  - Prevents round submission deadlines from overriding the overall event registration deadline.
- **Database, Shared & Editable Schedule Table UI:**
  - Applied additive migration `prisma/migrations/20261212150638_schedule_begins_ends_text/migration.sql` adding `beginsText` and `endsText` columns on `EventRound` (`prisma/schema.prisma`), plus `extractedScheduleRowSchema` (`scheduleRows`) in `@bit-event-hub/shared`.
  - Updated `EventForm` (`apps/web/src/components/admin/EventForm.tsx`) with an **Extracted Schedule Table** (`Period`, `Begins`, `Ends`, `Start Date`, `End Date`, `Role / Deadline`) supporting inline editing of text and dates, row reordering (Up/Down), adding/deleting rows, review flags, and automatic syncing into `EventRound` drafts; updated `EventDetailPage` to display textual `beginsText`/`endsText` cleanly when dates are unspecified.

### Latest Verification Results

- **Prisma (`prisma validate` & `pnpm.cmd run db:status`):** Valid schema; PostgreSQL `bit_event_hub` up to date across all `8` migrations.
- **Format (`pnpm.cmd run format:check`), Lint (`pnpm.cmd run lint`), Typecheck (`pnpm.cmd run typecheck`):** Passed with `0` errors and `0` warnings.
- **Full Test Suite (`pnpm.cmd run test`) — `83/83` tests passed across `20` test files:**
  - `@bit-event-hub/shared`: `1` file, `10/10` passed.
  - `@bit-event-hub/api`: `10` files, `49/49` passed (including all `5` tests in `extractionAccuracy.test.ts` covering the exact `Period | Begins | Ends` sample schedule, wrapped multi-line periods, tabs, missing columns, multiple schedule tables, and ambiguous dates).
  - `@bit-event-hub/web`: `9` files, `24/24` passed (including `4/4` tests in `ExtractionAdmin.test.tsx` verifying the editable schedule table UI and draft payload sync).
- **Production Builds (`pnpm.cmd run build`):** Passed across `shared`, `api`, and `web` (`dist/index.html` `1.05 kB`, `dist/assets/index-BSGjiGF2.css` `71.53 kB`, `dist/assets/index-BNMFyoS_.js` `1,317.31 kB` built in `1.59s`).

### Git Commits Created (Text-Based Schedule Table Recognition)

- `8c50ee9` — `feat(db,shared): add schedule beginsText/endsText fields and scheduleRows schemas`
- `775c5b1` — `feat(api): add plain-text schedule table parser and AI schedule reconciliation`
- `2109e18` — `feat(web): add editable Period/Begins/Ends schedule table UI to Extraction Review`
- `80d3369` — `test: add plain-text schedule table parser, API, and UI tests`
- _(Updated report committed in `docs(reports): update report with schedule table recognition details`.)_
