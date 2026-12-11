# Development Roadmap — BIT Event Hub (Phases 0–10)

## Summary Matrix

| Phase  | Name                              | Release Tier | Depends On | Primary Outcome                                   |
| :----- | :-------------------------------- | :----------- | :--------- | :------------------------------------------------ |
| **0**  | Project Foundation & Architecture | MVP          | None       | Monorepo, tooling, health API/UI, core docs       |
| **1**  | Auth & Member Management          | MVP          | Phase 0    | Accounts, approval workflow, RBAC sessions        |
| **2**  | Event Core & Public Discovery     | MVP          | Phase 1    | Event schema, admin CRUD, public browsing         |
| **3**  | Member Portal & Submissions       | MVP          | Phase 2    | Saved events, participation tracking, suggestions |
| **4**  | Ingestion & AI Extraction         | MVP          | Phase 2, 3 | Multi-source upload/URL/email + AI review queue   |
| **5**  | MVP Stabilization & Release       | MVP          | Phases 1–4 | E2E tests, UX polish, production MVP readiness    |
| **6**  | Calendar & Notifications          | Post-MVP     | Phase 3    | Calendar views, `.ics` export, deadline alerts    |
| **7**  | Team Formation                    | Post-MVP     | Phase 2, 3 | Event-linked team discovery & join requests       |
| **8**  | Achievements & Experience Repo    | Post-MVP     | Phase 3, 7 | Verified results & peer experience write-ups      |
| **9**  | Analytics & Reporting             | Post-MVP     | Phases 2–8 | Admin dashboards & exportable club reports        |
| **10** | Production Ops & Hardening        | Post-MVP     | Phases 5–9 | Security audit, load testing, automated ops       |

---

## Phase Details

### Phase 0: Project Foundation and Architecture Setup (Current)

- **Scope:** pnpm workspace (`apps/web`, `apps/api`, `packages/shared`, `prisma/`), strict TypeScript, ESLint/Prettier, Zod env validation, `GET /api/v1/health`, React shell with live API check, initial smoke tests, and technical documentation.
- **Completion Criteria:** All builds, typechecks, lint rules, and smoke tests pass; dev servers communicate; `PHASE_0_COMPLETION_REPORT.md` signed off.

### Phase 1: Authentication and Member Management

- **Dependencies:** Phase 0 + live PostgreSQL database.
- **Scope:** `User` and `RefreshSession` Prisma models; password hashing; self-registration (`PENDING_APPROVAL`); admin approval/rejection endpoints and UI; admin-created member accounts; login/logout/refresh; RBAC middleware; audit events for account decisions.
- **Completion Criteria:** Unapproved accounts cannot access member routes; admins can approve/create/suspend members; auth integration tests pass.

### Phase 2: Core Event Management and Public Discovery

- **Dependencies:** Phase 1.
- **Scope:** `Event` and `EventTag`/`Category` models; public read endpoints (`GET /api/v1/events`, `GET /api/v1/events/:slug`); admin CRUD + state transitions (`DRAFT`, `PUBLISHED`, `ARCHIVED`); public catalog UI with search, filters, and detail view.
- **Completion Criteria:** Public visitors browse and filter published events without login; drafts remain strictly hidden from public endpoints.

### Phase 3: Member Portal and Event Suggestions

- **Dependencies:** Phase 2.
- **Scope:** `SavedEvent`, `EventParticipation`, and `EventSubmission` models; member dashboard UI; bookmarking; participation status tracking; member suggestion form feeding the admin review queue.
- **Completion Criteria:** Active members save events, track participation, and submit suggestions that admins can promote or reject.

### Phase 4: Multi-Source Ingestion and AI Extraction

- **Dependencies:** Phases 2–3.
- **Scope:** `IngestionSource` and `ExtractionJob` models; file upload service (PDF, poster images, CSV/Excel); safe URL metadata fetcher; email text parser; AI extraction adapter producing structured `PENDING_REVIEW` drafts; Admin Extraction Review UI.
- **Completion Criteria:** All 6 ingestion channels produce reviewable drafts; zero AI outputs auto-publish without admin approval; upload/SSRF security tests pass.

### Phase 5: MVP Stabilization, Testing, and Release Readiness

- **Dependencies:** Phases 1–4.
- **Scope:** End-to-end test coverage of core journeys, accessibility and responsive layout review, error/empty state consistency, seed scripts, and deployment runbooks.
- **Completion Criteria:** MVP acceptance checklist passes cleanly with zero critical defects.

### Phase 6: Calendar and Notifications

- **Dependencies:** Phase 3.
- **Scope:** Calendar month/week UI, `.ics` export, notification preferences, in-app notification center, and scheduled deadline/approval email alerts.
- **Completion Criteria:** Members view events on a calendar, export `.ics`, and receive timely notifications.

### Phase 7: Team Formation

- **Dependencies:** Phases 2–3.
- **Scope:** Member skill profiles, `Team` and `TeamMember` models, open team listings per event, join requests, and leader approval/removal controls.
- **Completion Criteria:** Members create and join teams for events within configured size limits.

### Phase 8: Achievements and Experience Repository

- **Dependencies:** Phases 3 and 7.
- **Scope:** `Achievement` and `ExperienceNote` models, submission of placement/certificate records, admin verification where applicable, and searchable retrospective notes.
- **Completion Criteria:** Members log outcomes and read verified peer write-ups linked to past events.

### Phase 9: Analytics and Reporting

- **Dependencies:** Phases 2–8.
- **Scope:** Aggregated read queries/views for event counts, ingestion channel breakdown, member engagement, and CSV/printable summary exports.
- **Completion Criteria:** Admin analytics dashboard renders accurate metrics with exportable reports.

### Phase 10: Production Operations, Security Audit, and Scaling

- **Dependencies:** Phases 5–9.
- **Scope:** External/automated security review, load testing, database indexing audit, backup/restore drills, and CI/CD deployment hardening.
- **Completion Criteria:** Production SLA, backup, and security verification criteria met.
