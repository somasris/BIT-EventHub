# Project Overview — BIT Event Hub

## 1. Problem Statement

Technical event announcements across college communities and student groups (hackathons, workshops, coding contests, symposiums, guest lectures, and paper presentations) arrive fragmented across college emails, WhatsApp forwards, PDF circulars, image posters, spreadsheets, and external event websites. Because there is no single verified source of truth:

- Students and visitors miss deadlines or struggle to filter relevant technical events.
- Group members have no unified place to save events, track their participation, form teams, or record achievements.
- Group administrators spend significant manual effort parsing unstructured posters, emails, and links, leading to delays, duplicate entries, and inconsistent event metadata.

## 2. Project Objectives

BIT Event Hub solves this by providing a centralized, quality-controlled platform with three core goals:

1. **Frictionless Public Discovery:** Allow anyone to browse, search, and filter verified technical events without creating an account.
2. **Structured Member Collaboration:** Provide approved BIT group members a private portal to save events, suggest event announcements, track participation, and (in later phases) form teams and log achievements.
3. **Human-Verified Ingestion Pipeline:** Enable admins to ingest announcements from unstructured sources (copy-pasted emails, PDFs, poster images, official URLs, member submissions, CSV/Excel files), leverage AI for structured field extraction, and enforce mandatory admin review before publication.

## 3. Target Users

- **Public Visitors:** Prospective attendees, students across departments, and external participants looking for upcoming technical events.
- **BIT Group Members:** Registered, admin-approved student group members who actively participate in technical events, suggest announcements, and collaborate with peers.
- **BIT Group Administrators:** Core coordinators and leads responsible for member onboarding/approval, event ingestion, AI extraction verification, publishing, and platform governance.

## 4. Roles and Responsibilities

| Role               | Access Level                     | Primary Capabilities                                                                                                                                                                                                                        |
| :----------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Public Visitor** | Unauthenticated                  | Browse published events, search/filter by category/mode/date, view event details and official registration links.                                                                                                                           |
| **Member**         | Authenticated (`ACTIVE` account) | All public capabilities plus: save/bookmark events, submit event suggestions for admin review, track personal participation status, manage profile, and access post-MVP collaboration tools (calendar, teams, achievements).                |
| **Admin**          | Authenticated (`ADMIN` role)     | Full governance: approve/reject self-registered members, create member accounts directly, ingest raw event sources, trigger/review AI-extracted drafts, edit and publish/archive events, manage submissions, and view audit logs/analytics. |

> **Account Approval Rule:** Both self-registration and admin-created accounts are supported. Self-registered accounts remain in `PENDING_APPROVAL` status until explicitly approved by an admin.

## 5. Main Application Capabilities

1. **Public Event Catalog:** Fast, filterable directory of admin-verified events with structured dates, deadlines, venue/mode, eligibility, and source attribution.
2. **Approval-Gated Member Portal:** Secure member workspace for saving events, suggesting new events, and tracking participation history.
3. **Multi-Channel Admin Ingestion & Review Queue:** Collect announcements from email text, PDFs, poster images, URLs, member suggestions, and CSV/Excel spreadsheets.
4. **AI-Assisted Structured Extraction:** Automated parsing of unstructured inputs into standardized event schemas, strictly gated by human admin approval prior to publishing.
5. **Collaboration & Insights (Post-MVP):** Calendar views, notifications, team formation, achievement repository, and admin analytics.

## 6. Scope of the Initial Release (MVP)

The MVP encompasses **Phases 0–5**, delivering a complete, production-ready core loop:

- **Phase 0:** Monorepo foundation, tooling, CI-ready checks, and architecture documentation.
- **Phase 1:** Authentication, role-based access control, self-registration with admin approval, and admin-created member accounts.
- **Phase 2:** Core event domain model, admin event CRUD, publishing lifecycle (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `ARCHIVED`), and public event discovery UI/API.
- **Phase 3:** Member portal features — saved events, personal participation tracking, and member event suggestion submissions into the admin review queue.
- **Phase 4:** Multi-source ingestion (email copy-paste, PDF, poster image, URL, CSV/Excel) and AI-assisted structured extraction with mandatory admin verification workflow.
- **Phase 5:** Hardening, observability, accessibility/UX polish, end-to-end verification, and MVP release readiness.

## 7. Future Expansion Possibilities (Post-MVP: Phases 6–10)

- **Calendar & Notifications (Phase 6):** Interactive monthly/weekly calendar views, `.ics` export, deadline reminders, and approval/publication notifications.
- **Team Formation (Phase 7):** Member skill profiles, team creation for hackathons/contests, join requests, and role matching.
- **Achievements & Experience Repository (Phase 8):** Verified participation certificates, hackathon/contest results, and reusable senior experience write-ups.
- **Analytics & Reporting (Phase 9):** Engagement metrics, category trends, participation reports, and exportable summaries for department/club reviews.
- **Production Operations & Scaling (Phase 10):** Load testing, security audits, automated backups, and multi-environment deployment automation.
