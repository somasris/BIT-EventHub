# Feature Catalog — BIT Event Hub

This catalog lists all planned modules and features, explicitly separating **MVP (Phases 0–5)** from **Post-MVP Expansion (Phases 6–10)**.

---

## 1. Platform Foundation (Phase 0 — Current)

- **Scope:** MVP Prerequisite
- Monorepo setup (`apps/web`, `apps/api`, `packages/shared`, `prisma/`).
- Strict TypeScript, ESLint, Prettier, Vitest, and Zod environment validation.
- API health endpoint (`GET /api/v1/health`) and frontend connectivity verification shell.

---

## 2. Authentication & Member Management (Phase 1 — MVP)

- **Public Self-Registration:** Prospective BIT members submit registration details; account enters `PENDING_APPROVAL`.
- **Admin Approval Queue:** Admins review, approve (`ACTIVE`), or reject (`REJECTED`) pending registrations.
- **Admin-Created Accounts:** Admins directly provision member accounts (active or invite-based password setup).
- **Login, Logout & Session Refresh:** Secure JWT + HTTP-only refresh cookie flow, password reset/change.
- **Member Directory & Status Control:** Admins search members, suspend/reactivate accounts, and manage roles.

---

## 3. Public Event Discovery (Phase 2 — MVP)

- **Event Catalog Page:** Browse all `PUBLISHED` events without logging in.
- **Search & Multi-Facet Filtering:** Filter by keyword, event type (hackathon, workshop, contest, seminar), mode (online/offline/hybrid), date range, and registration deadline status.
- **Event Detail Page:** Full description, schedule, eligibility, registration link, organizer details, and attachments/poster preview.
- **SEO & Shareable URLs:** Clean slugs and query-synced filter URLs.

---

## 4. Admin Event Management (Phase 2 — MVP)

- **Event Lifecycle Management:** Create, edit, preview, publish, unpublish, and archive events (`DRAFT` -> `PENDING_REVIEW` -> `PUBLISHED` -> `ARCHIVED`).
- **Source Provenance Tracking:** Record where each event originated (manual, email, PDF, poster, URL, member submission, CSV/Excel).
- **Duplicate Detection Warnings:** Flag potential duplicate events by title, date, or official URL before publishing.

---

## 5. Member Dashboard & Submissions (Phase 3 — MVP)

- **Saved / Bookmarked Events:** Members bookmark events of interest and view their saved list.
- **Participation Tracking:** Members mark events as `INTERESTED`, `REGISTERED`, or `ATTENDED` and review history.
- **Event Suggestion Submission:** Members submit raw event leads (text, URL, or basic details) for admin review; track submission status (`SUBMITTED`, `APPROVED`, `REJECTED`).

---

## 6. Smart Event Extraction & Multi-Source Ingestion (Phase 4 — MVP)

- **Supported Input Channels:**
  - College email copy-paste (plain/rich text).
  - PDF circular uploads.
  - Poster/image uploads (OCR/vision extraction).
  - Official event website URL ingestion (safe server-side fetch & metadata extraction).
  - Bulk CSV / Excel spreadsheet imports.
- **AI Extraction Pipeline:** Extracts title, organizer, dates, deadline, venue/mode, category, eligibility, registration URL, and summary into structured drafts.
- **Admin Verification Studio:** Side-by-side comparison of raw source vs. AI-extracted fields with mandatory human edit/approval before publishing.

---

## 7. MVP Hardening & Polish (Phase 5 — MVP)

- Comprehensive error states, empty states, responsive mobile UX, accessibility audit.
- End-to-end integration tests for critical MVP flows.
- Production build, logging, and deployment checklists.

---

## 8. Calendar & Notifications (Phase 6 — Post-MVP)

- Interactive monthly/weekly event calendar view.
- `.ics` calendar file download / Google Calendar deep links.
- In-app notifications and optional email reminders for registration deadlines and account/submission approvals.

---

## 9. Team Formation (Phase 7 — Post-MVP)

- Member skill tags and interest profiles.
- Create/browse hackathon or competition teams linked to specific published events.
- Join requests, invite links, and team capacity management.

---

## 10. Achievements & Experience Repository (Phase 8 — Post-MVP)

- Log participation outcomes (winner, finalist, participant) with optional verification evidence.
- Senior experience notes, preparation tips, and post-event retrospectives searchable by future members.

---

## 11. Analytics & Reports (Phase 9 — Post-MVP)

- Admin analytics dashboard: event volume by category/source, member engagement, submission conversion rates, and participation trends.
- Exportable CSV/PDF summary reports for department/club documentation.

---

## 12. Testing, Security & Deployment Hardening (Cross-Cutting + Phase 10)

- Unit, integration, and component test suites across `shared`, `api`, and `web`.
- Rate limiting, SSRF protections for URL ingestion, upload sanitization, and immutable admin audit logs.
- CI/CD pipelines, backup verification, and production monitoring.
