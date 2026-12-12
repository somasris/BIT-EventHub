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
- _(This completion report is committed immediately after in `docs(reports): add Smart Extraction accuracy and registration enhancement report`.)_
