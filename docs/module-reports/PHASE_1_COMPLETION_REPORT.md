# Phase 1 Completion Report — BIT Event Hub

**Phase:** Phase 1 — Authentication & Member Management  
**Status:** Completed  
**Date:** 2026-12-11

---

## 1. Features Implemented

### Authentication & Password Management

- **Self-Registration:** Name, email, password, confirm password, department, year of study (`1`–`5`), and optional bio, skills, and interests validated on both frontend and backend via shared Zod schemas (`registerSchema`). Accounts are created in `PENDING_APPROVAL` status with duplicate-email rejection (`409 EMAIL_ALREADY_EXISTS`).
- **Login & Persistent Sessions:** Email/password verification with generic `401 INVALID_CREDENTIALS` errors, `HttpOnly` opaque session cookie (`beh_session`), persistent session restoration via `GET /api/v1/auth/me`, logout session revocation, and automatic session invalidation upon password reset or account suspension.
- **Status & Role Enforcement:** `PENDING_APPROVAL` accounts are blocked from logging in (`403 ACCOUNT_PENDING_APPROVAL`) and cannot access member dashboards; `REJECTED` and `SUSPENDED` accounts are blocked (`403 ACCOUNT_INACTIVE`).
- **Forgot / Reset / Change Password:** Time-limited, single-use `PasswordResetToken` (stored as SHA-256 hash) with transaction-backed password update and session revocation. Includes `EmailService` abstraction (`nodemailer` SMTP transport when configured, explicit `unconfigured` status reporting without false delivery claims or token logging when SMTP is absent).

### Member Profile & Admin Governance

- **Member Profile:** Active members view and update allowed fields (`name`, `department`, `yearOfStudy`, `bio`, `skills`, `interests`) via `GET/PATCH /api/v1/profile` using strict Zod validation (`z.strictObject`) that rejects protected fields (`role`, `status`, approval metadata).
- **Admin Member Management:** Search by name/email, filter by account status (`PENDING_APPROVAL`, `ACTIVE`, `REJECTED`, `SUSPENDED`) and role (`ADMIN`, `MEMBER`), dedicated pending approval queue, member detail & audit log view, edit basic member info, approve/reject registrations, suspend/reactivate accounts, create member accounts (with one-time temporary password + `mustChangePassword` or setup link), and assign/revoke `ADMIN` role with self-change and last-active-admin protection (`409 LAST_ADMIN_PROTECTED`).
- **Audit Logging:** All registration, admin creation, approval, rejection, suspension, reactivation, profile update by admin, role change, password reset/change, and admin bootstrap actions are recorded in `AuditLog`.

---

## 2. Database Models and Migrations

Configured in `prisma/schema.prisma` with generated PostgreSQL DDL in `prisma/migrations/20261211093000_phase1_auth_and_members/migration.sql`:

- **Enums:** `UserRole` (`ADMIN`, `MEMBER`), `AccountStatus` (`PENDING_APPROVAL`, `ACTIVE`, `REJECTED`, `SUSPENDED`), `AccountCreationMethod` (`SELF_REGISTERED`, `ADMIN_CREATED`).
- **Models:**
  - `User` (unique `email`, `status` & `role+status` & `createdAt` indexes, self-referential `approvedBy` relation, approval/rejection/suspension metadata, `mustChangePassword`).
  - `MemberProfile` (unique `userId`, `department`, `yearOfStudy`, `bio`, `skills[]`, `interests[]`, indexes on `department` and `yearOfStudy`).
  - `AuthSession` (unique `tokenHash`, `expiresAt`, `revokedAt`, `ipAddress`, `userAgent`, indexes on `[userId, revokedAt]` and `expiresAt`).
  - `PasswordResetToken` (unique `tokenHash`, `expiresAt`, `usedAt`, indexes on `[userId, usedAt]` and `expiresAt`).
  - `AuditLog` (`actorId`, `targetUserId`, `action`, `entityType`, `entityId`, `metadata`, indexes on `[action, createdAt]`, `actorId`, `targetUserId`).

---

## 3. API Endpoints (`/api/v1`)

- **Auth:**
  - `GET /auth/csrf` — Issue/read double-submit CSRF cookie.
  - `POST /auth/register` — Self-register member (`PENDING_APPROVAL`, rate-limited).
  - `POST /auth/login` — Authenticate and issue `HttpOnly` session + CSRF cookies (rate-limited).
  - `POST /auth/logout` — Revoke current `AuthSession` and clear cookies (CSRF-protected).
  - `GET /auth/me` — Retrieve authenticated `ACTIVE` user.
  - `POST /auth/forgot-password` — Generate single-use reset token and dispatch email if SMTP configured (rate-limited).
  - `POST /auth/reset-password` — Validate token, update password, revoke sessions (rate-limited).
  - `POST /auth/change-password` — Authenticated password change (revokes other sessions).
- **Profile (Authenticated `ACTIVE` members):**
  - `GET /profile` — Retrieve current user & profile.
  - `PATCH /profile` — Update allowed profile fields only.
- **Admin Members (Authenticated `ACTIVE` `ADMIN` only):**
  - `GET /admin/members` — Paginated, searchable, filterable member listing + status counts.
  - `POST /admin/members` — Create member account (`TEMPORARY_PASSWORD` or `PASSWORD_SETUP_LINK`).
  - `GET /admin/members/:id` — Member details + recent `AuditLog` entries.
  - `PATCH /admin/members/:id` — Update member basic info and profile.
  - `POST /admin/members/:id/approve` — Approve registration.
  - `POST /admin/members/:id/reject` — Reject pending registration with optional reason.
  - `POST /admin/members/:id/suspend` — Suspend active account and revoke all active sessions.
  - `POST /admin/members/:id/reactivate` — Reactivate suspended account.
  - `PATCH /admin/members/:id/role` — Assign/revoke `ADMIN` role with self-change and last-admin protection.

---

## 4. Frontend Pages

- **Public:** `HomePage` (`/`), `LoginPage` (`/login`), `RegisterPage` (`/register`), `PendingApprovalPage` (`/pending-approval`), `ForgotPasswordPage` (`/forgot-password`), `ResetPasswordPage` (`/reset-password`).
- **Member (Protected `ACTIVE`):** `MemberDashboardPage` (`/dashboard`), `ProfilePage` (`/profile`).
- **Admin (Protected `ACTIVE` `ADMIN`):** `AdminDashboardPage` (`/admin`), `AdminMembersPage` (`/admin/members` including pending queue, search/status/role filters, and create-member form), `AdminMemberDetailPage` (`/admin/members/:id` including edit form, governance actions, role management, and audit log).

---

## 5. Authentication and Security Decisions

- **Password Hashing:** Node.js `crypto.scrypt` (`N=16384, r=8, p=1, keylen=64`) with 16-byte cryptographic salt and `crypto.timingSafeEqual` verification.
- **Session Storage:** Opaque 32-byte random tokens stored exclusively in `HttpOnly`, `SameSite=Lax` cookies (`Secure` when `COOKIE_SECURE=true` / production), persisted as SHA-256 hashes in `AuthSession`. No tokens stored in `localStorage`.
- **CSRF Protection:** Double-submit cookie (`beh_csrf` + `x-csrf-token` header verified with `timingSafeEqual`) enforced on all authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`), plus `Origin` allowlist verification against `CORS_ORIGIN`.
- **Rate Limiting:** `express-rate-limit` on `/auth/register`, `/auth/login`, `/auth/forgot-password`, and `/auth/reset-password`.
- **Anti-Enumeration & Zero Secret Leakage:** Login returns identical generic `401` errors for unknown email vs. wrong password (checking password first with dummy timing work); forgot-password returns a generic message; DTO mappers omit `passwordHash`, `tokenHash`, and reset tokens.

---

## 6. Tests Executed and Actual Results

- **`pnpm.cmd run db:validate` & `pnpm.cmd run db:generate`:** Passed — Prisma schema valid and Prisma Client `7.10.1` generated to `apps/api/src/generated/prisma`.
- **`pnpm.cmd run format:check`:** Passed — all files conform to Prettier.
- **`pnpm.cmd run lint`:** Passed — 0 ESLint errors, 0 warnings.
- **`pnpm.cmd run typecheck`:** Passed — 0 TypeScript errors across `shared`, `api`, and `web`.
- **`pnpm.cmd run test`:** Passed (**28/28 tests across 7 test files**):
  - `@bit-event-hub/shared`: 1 file, 5 tests passed (constants, schemas, password confirmation, strict profile rejection).
  - `@bit-event-hub/api`: 4 files, 19 tests passed (`env.test.ts`: 2, `health.test.ts`: 3, `auth.test.ts`: 9, `members.test.ts`: 5) exercising real Express 5 routes, Zod validation, scrypt hashing, cookies, CSRF, rate limiting, RBAC, approval/rejection, suspension session revocation, temporary password change, and last-admin protection.
  - `@bit-event-hub/web`: 2 files, 4 tests passed (`App.test.tsx`: 1, `AuthFlows.test.tsx`: 3) verifying public shell, unauthenticated redirect to `/login`, registration -> pending approval navigation, and `MEMBER` block on `/admin/members`.
  - **Test Scope Note:** Because PostgreSQL is not installed on this machine, `auth.test.ts` and `members.test.ts` executed against a stateful in-memory `AppDbClient` test double (`apps/api/src/__tests__/helpers/inMemoryDb.ts`), and `AuthFlows.test.tsx` mocked `fetch`.

---

## 7. Build Results

- `pnpm.cmd run build` passed across all packages (`@bit-event-hub/shared` `tsc`, `@bit-event-hub/api` `tsc`, `@bit-event-hub/web` `tsc --noEmit && vite build` producing `dist/` in 1.58s).

---

## 8. Environment Variables Required

See `.env.example` for placeholders:

- Core: `NODE_ENV`, `API_PORT`, `API_HOST`, `API_PREFIX`, `CORS_ORIGIN`, `WEB_APP_URL`, `DATABASE_URL`, `VITE_APP_NAME`, `VITE_API_BASE_URL`
- Auth & Security: `SESSION_COOKIE_NAME`, `SESSION_TTL_HOURS`, `PASSWORD_RESET_TTL_MINUTES`, `COOKIE_SECURE`, `RATE_LIMIT_ENABLED`
- Optional SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- Bootstrap CLI: `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_DEPARTMENT`

---

## 9. How to Create / Bootstrap the First Admin Account Securely

No hardcoded admin credentials exist in code or migrations. Once PostgreSQL is running and migrations are applied:

```bash
# Set one-time bootstrap environment variables (never commit these)
$env:BOOTSTRAP_ADMIN_NAME="BIT Group Lead"
$env:BOOTSTRAP_ADMIN_EMAIL="lead@college.edu"
$env:BOOTSTRAP_ADMIN_PASSWORD="StrongUniquePassword123"
$env:BOOTSTRAP_ADMIN_DEPARTMENT="Computer Science"

pnpm.cmd run admin:bootstrap
```

The script (`apps/api/src/scripts/bootstrapAdmin.ts`) validates password complexity, aborts if the email already exists, creates an `ACTIVE` `ADMIN` user + `MemberProfile`, and writes an `ADMIN_BOOTSTRAPPED` `AuditLog` entry inside a transaction.

---

## 10. Manual Setup Steps (Before Running Live DB Flows)

1. Provision PostgreSQL 15+ locally (or via Docker) and create database `bit_event_hub`.
2. Copy `.env.example` to `.env` and configure `DATABASE_URL`.
3. Apply the Phase 1 migration: `pnpm.cmd exec prisma migrate deploy`.
4. Bootstrap the first admin via `pnpm.cmd run admin:bootstrap`.
5. Optionally configure a local SMTP test server (e.g., Mailpit on `localhost:1025`) in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`) to test outgoing password-reset emails.

---

## 11. Known Limitations

- **PostgreSQL Unavailable Locally:** `prisma migrate deploy` and live PostgreSQL queries could not be executed in this environment because no PostgreSQL server or `psql` binary is installed (`localhost:5432` closed). Only offline schema validation (`prisma validate`), client generation (`prisma generate`), migration SQL diff generation (`prisma migrate diff`), and in-memory Supertest integration runs were performed.
- **SMTP Unconfigured by Default:** Password reset / account setup emails return `{ delivered: false, mode: "unconfigured" }` until `SMTP_HOST` and `SMTP_FROM` are configured.

---

## 12. Git Commit Hashes

- `f183b61` — `feat(shared): add Phase 1 auth, profile, and member schemas`
- `95d5c19` — `feat(db): add User, MemberProfile, AuthSession, PasswordResetToken, and AuditLog schema and migration`
- `2cf667f` — `feat(api): implement authentication, profile, and admin member management APIs`
- `99427ae` — `feat(web): implement auth, member portal, and admin member management UI`
- _(This report is recorded in the immediately following `docs(reports)` commit.)_
