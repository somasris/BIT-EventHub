# BIT Event Hub – Phase 4 Completion Report

**Phase:** Phase 4 — Member Dashboard, Saved Events, Event Suggestions & Calendar  
**Status:** Completed (awaiting user approval before Phase 5)  
**Date:** 2026-12-11

---

## 1. Implemented Features

### Member Dashboard (`/dashboard`)

- Personalized welcome banner displaying member name, department, year of study, role/status badges, temporary-password prompt when applicable, and admin console shortcut for admin users.
- Live summary cards for **Published Events**, **Upcoming Events**, **Saved Events**, and **Closing Soon** (7-day deadline window).
- Quick-access navigation to **Saved Events**, **Event Calendar**, **Suggest an Event**, **My Suggestions**, and **Profile**.
- Dedicated dashboard sections: **Closing Soon**, **Happening Soon**, **Upcoming Opportunities**, **Recently Added**, and **My Activity** (recent saved events, submitted suggestions with live status, and participation records placeholder where available).

### Saved Events / Bookmarks (`/saved-events`)

- Reusable `BookmarkButton` on `EventCard` and `EventDetailPage` allowing authenticated active members to save/unsave published events.
- Public visitors clicking Save receive an inline sign-in prompt linking to `/login` without triggering protected API requests.
- Dedicated `/saved-events` page showing category, mode, registration status badge, deadlines/start/end dates, registration links, and a Remove button.
- Duplicate bookmark prevention enforced by both PostgreSQL `@@unique([userId, eventId])` constraint and API `409 ALREADY_SAVED` check.
- Only `PUBLISHED` events can be newly saved (`409 EVENT_NOT_PUBLISHED` otherwise); previously saved events that are later archived or unpublished remain gracefully visible with `Archived`/`Unpublished` badges and can still be removed.

### Member Event Suggestions & Admin Review Workflow

- **Submit Suggestion (`/suggestions/new`):** Simple form requiring only `title`; all other fields (`organiser`, `categoryId`, `description`, `officialUrl`, `registrationUrl`, `eventStartDate`, `eventEndDate`, `registrationDeadline`, `additionalInfo`) are optional.
- **My Event Suggestions (`/suggestions`):** Status filter (`PENDING`, `APPROVED`, `REJECTED`), submission timestamps, admin rejection reason display, and published/draft status feedback.
- **Admin Suggestions Management (`/admin/suggestions` & `/admin/suggestions/:id`):** Status counts (`total`, `PENDING`, `APPROVED`, `REJECTED`), search by title/organiser/submitter, editable review form (`PATCH /admin/event-suggestions/:id`), rejection with optional reason (`POST .../reject`), and approval (`POST .../approve`).
- **Draft-Only Safety Invariant:** Approved suggestions strictly create unpublished `Event` records with `status: 'DRAFT'` and `publishedAt: null`; admins must explicitly publish drafts via the existing Event Management workflow. Members cannot access Phase 3 Smart Event Extraction (`/admin/extractions*`).

### Event Calendar (`/calendar`)

- Monthly 7-column calendar view with Previous / Today / Next month navigation.
- Color-coded markers for **Closing Soon Deadline**, **Registration Deadline**, **Event Start**, and **Event End**.
- Clickable calendar entries opening `/events/:slug` detail pages.
- Upcoming events & deadlines list and graceful notice for published events missing scheduled dates.
- Accessible directly to members without requiring any saved events first; strictly scoped to `PUBLISHED` events.

### Event Discovery Improvements

- Added shared `getEventRegistrationStatus` helper and `RegistrationStatusBadge` (`Open`, `Closing Soon`, `Closed`, `Opens Soon`, `Dates TBD`) on `EventCard`, `EventDetailPage`, `SavedEventsPage`, and `EventCalendarPage`.
- Updated `EventCard` to include direct external `Register` links (when `registrationUrl` is set), registration status badges, category, mode, participation type, important dates, and bookmark controls.
- Enhanced `ExploreEventsPage` with a **Closing Soon** highlight banner and clear sorting options (Registration Deadline, Upcoming Event Date, Recently Published).

---

## 2. Database Models and Migrations

Added in `prisma/schema.prisma` and applied via `prisma/migrations/20261211125616_phase4_member_portal_saved_suggestions/migration.sql`:

- **Enum:** `EventSuggestionStatus` (`PENDING`, `APPROVED`, `REJECTED`).
- **`SavedEvent`:**
  - Columns: `id` (UUID PK), `userId`, `eventId`, `createdAt`.
  - Relations: `user` (`onDelete: Cascade`), `event` (`onDelete: Cascade`).
  - Constraints & Indexes: `@@unique([userId, eventId])`, `@@index([userId, createdAt])`, `@@index([eventId])`.
- **`EventSuggestion`:**
  - Columns: `id` (UUID PK), `submittedById`, `title`, `organiser`, `description`, `officialUrl`, `registrationUrl`, `eventStartDate`, `eventEndDate`, `registrationDeadline`, `categoryId`, `additionalInfo`, `status` (default `PENDING`), `adminReason`, `reviewedById`, `reviewedAt`, `approvedEventId`, `createdAt`, `updatedAt`.
  - Relations: `submittedBy` (`onDelete: Cascade`), `reviewedBy` (`onDelete: SetNull`), `category` (`onDelete: SetNull`), `approvedEvent` (`onDelete: SetNull`).
  - Indexes: `@@index([submittedById, createdAt])`, `@@index([status, createdAt])`, `@@index([categoryId])`, `@@index([approvedEventId])`.

---

## 3. API Endpoints (`/api/v1`)

### Member Endpoints (`requireAuth` + `requireRole('MEMBER', 'ADMIN')`)

- `GET /api/v1/member/dashboard` — Member summary counts, upcoming opportunities, recently added, closing soon, happening soon, and `myActivity`.
- `GET /api/v1/member/saved-events` — List authenticated member's saved events with availability status.
- `POST /api/v1/member/saved-events/:eventId` — Bookmark a `PUBLISHED` event (rejects duplicates and non-published events).
- `DELETE /api/v1/member/saved-events/:eventId` — Remove authenticated member's bookmark.
- `POST /api/v1/member/event-suggestions` — Submit a new event suggestion (`PENDING`).
- `GET /api/v1/member/event-suggestions` — Paginated list of authenticated member's own suggestions.
- `GET /api/v1/member/event-suggestions/:id` — View own suggestion details (`403` if owned by another member).
- `GET /api/v1/member/calendar` — Monthly calendar events, upcoming events, and undated published events count.

### Admin Suggestion Endpoints (`requireAuth` + `requireRole('ADMIN')`)

- `GET /api/v1/admin/event-suggestions` — Paginated, searchable, status-filterable suggestion queue with status counts.
- `GET /api/v1/admin/event-suggestions/:id` — View full suggestion details and submitter metadata.
- `PATCH /api/v1/admin/event-suggestions/:id` — Edit pending suggestion fields prior to approval/rejection.
- `POST /api/v1/admin/event-suggestions/:id/approve` — Approve pending suggestion and create an unpublished `Event` (`status: 'DRAFT'`, `publishedAt: null`).
- `POST /api/v1/admin/event-suggestions/:id/reject` — Reject pending suggestion with optional `reason`.

---

## 4. Authorization Rules

- **Public Visitors:** Cannot access `/api/v1/member/*` or `/api/v1/admin/*` (`401 UNAUTHORIZED`); member-only and admin-only links are hidden in `BrandHeader` and guarded by `ProtectedMemberRoute` / `ProtectedAdminRoute`.
- **Pending / Inactive Accounts:** Blocked from authenticating and accessing member or admin endpoints.
- **Member Data Isolation:** All `SavedEvent` and member `EventSuggestion` queries scope strictly to `auth.user.id`; requesting another member's suggestion detail returns `403 FORBIDDEN`, and deleting another member's bookmark returns `404 SAVED_EVENT_NOT_FOUND`.
- **Admin Enforcement:** All `/api/v1/admin/event-suggestions/*` routes enforce `requireAuth, requireRole('ADMIN')` (`403 FORBIDDEN` for `MEMBER`). Phase 3 `/api/v1/admin/extractions/*` permissions remain strictly `ADMIN`-only.
- **Input Validation:** Strict Zod schemas (`z.strictObject`) reject unknown fields, disallowed `http`/`https` URL schemes, invalid date orderings, and attempts to pass `status: 'PUBLISHED'` to suggestion approval.

---

## 5. Test Results

All automated checks passed after final code edits:

- **Prisma (`db:validate`, `db:generate`, `db:status`):** Valid schema, Prisma Client `7.10.1` generated, and live PostgreSQL `bit_event_hub` synchronized with all 4 migrations (`Database schema is up to date!`).
- **Format Check (`pnpm.cmd run format:check`):** Passed (`All matched files use Prettier code style!`).
- **Lint (`pnpm.cmd run lint`):** Passed (`0` errors, `0` warnings).
- **TypeScript (`pnpm.cmd run typecheck`):** Passed across `@bit-event-hub/shared`, `@bit-event-hub/api`, and `@bit-event-hub/web`.
- **Unit & Integration Tests (`pnpm.cmd run test`) — 55/55 tests passed across 13 files:**
  - `@bit-event-hub/shared`: `1` file, `7/7` tests passed (`shared.test.ts` including Phase 4 suggestion validation & `getEventRegistrationStatus`).
  - `@bit-event-hub/api`: `7` files, `36/36` tests passed (including `4/4` new integration tests in `src/__tests__/memberPortal.test.ts` covering 401/403 RBAC, saved events & duplicate prevention, archived saved handling, member isolation, dashboard & calendar published-only data, suggestion validation, admin edits/rejection, and draft-only approval). API integration suites use the stateful `createInMemoryDb` test double.
  - `@bit-event-hub/web`: `5` files, `12/12` tests passed (including `3/3` new tests in `src/__tests__/MemberPortal.test.tsx` with mocked `fetch` covering public Save sign-in prompt, Member Dashboard/Saved Events/Suggestions/Calendar flows, and Admin suggestion review -> draft flow).
- **Live PostgreSQL API Smoke Probe:** Verified `apps/api/dist/server.js` against PostgreSQL `bit_event_hub` (`localhost:5432`):
  - `GET /api/v1/health` -> `200` (`database.status: "connected"`)
  - `GET /api/v1/member/dashboard` (unauthenticated) -> `401`
  - `POST /api/v1/auth/login` (`admin@example.edu`) -> `200`
  - `GET /api/v1/member/dashboard` (authenticated) -> `200`
  - `GET /api/v1/member/calendar` (authenticated) -> `200`
  - `GET /api/v1/admin/event-suggestions` (authenticated `ADMIN`) -> `200`

---

## 6. Build Results

- `pnpm.cmd run build` passed across all packages (`@bit-event-hub/shared` `tsc`, `@bit-event-hub/api` `tsc`, `@bit-event-hub/web` `tsc --noEmit && vite build` producing `dist/assets/index-5frQ7xB_.js` (`959.18 kB`) and `dist/assets/index-DdJRCHO7.css` (`43.32 kB`) in `2.26s`).

---

## 7. Known Limitations & Pending Verification

- **Participation Records:** No participation tracking table was added in Phase 4 per scope boundaries; the Dashboard **My Activity** panel displays a clean empty-state placeholder until participation tracking is introduced.
- **Test Environment Scope:** Automated API integration tests run against `inMemoryDb` (supplemented by the live PostgreSQL migration and smoke probe above), and frontend Vitest tests use mocked `fetch` responses rather than a live browser E2E runner (E2E browser flows remain scheduled for Phase 5 stabilization).
- **Bundle Size Notice:** Vite production build continues to emit an informational chunk-size warning (>500 kB) due to single-bundle SPA routing; route-level code splitting can be introduced in Phase 5.

---

## 8. Git Commits Created (Phase 4)

- `1258487` — `feat(shared): add Phase 4 member portal schemas, types, and registration status helper`
- `d4a71e9` — `feat(db): add SavedEvent and EventSuggestion Prisma models and migration`
- `fd1a860` — `feat(api): implement member dashboard, saved events, suggestions, calendar, and admin suggestion APIs`
- `2e1597e` — `feat(web): implement member dashboard, bookmarks, suggestions, calendar, and admin review UI`
- `b5de568` — `test(member-portal): add Phase 4 shared, API integration, and frontend tests`
- _(This completion report is recorded in the immediately following `docs(reports)` commit.)_
