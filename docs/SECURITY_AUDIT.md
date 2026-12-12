# Security Audit & Hardening Summary — BIT Event Hub

**Audit Date:** 2026-12-12  
**Audit Scope:** Full monorepo (`packages/shared`, `apps/api`, `apps/web`, `prisma/schema.prisma`, environment & deployment setup).  
**Disclaimer:** This report documents verified code reviews, configuration checks, and automated/live security tests. It does **not** constitute third-party security certification or an exhaustive penetration test of external cloud infrastructure.

---

## 1. Controls Audited & Verified

### Authentication, Passwords & Sessions

- **Password Hashing:** `scrypt` (`N=16384, r=8, p=1, keylen=64`) with per-user 16-byte CSPRNG salt and constant-time comparison (`crypto.timingSafeEqual` in `apps/api/src/utils/crypto.ts`). Non-existent account login performs constant-time dummy verification (`DUMMY_PASSWORD_HASH`) to prevent timing-based account enumeration.
- **Session Cookies & Storage:** 32-byte CSPRNG opaque session tokens stored strictly as SHA-256 hashes in PostgreSQL `AuthSession`. Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` (`COOKIE_SECURE=true` in production).
- **Revocation & Account Status:** Changing/resetting passwords (`resetPasswordWithToken`, `changeAuthenticatedPassword`), suspending/rejecting accounts, and logout revoke active DB sessions (`revokedAt`). Suspended/rejected accounts attempting authenticated requests immediately have sessions revoked and cookies cleared (`auth.middleware.ts`).
- **Password Reset Tokens:** Single-use 32-byte opaque tokens stored hashed (`PasswordResetToken`), TTL-bounded (`PASSWORD_RESET_TTL_MINUTES`), invalidating older unused tokens when issuing a new one.

### CSRF, CORS, Headers & Input Validation

- **CSRF Protection (`csrf.middleware.ts`):** Enforces Origin allowlist check (`CORS_ORIGIN`) plus timing-safe double-submit cookie verification (`beh_csrf` cookie vs `x-csrf-token` header) on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) carrying a session cookie.
- **CORS (`env.ts`, `app.ts`):** Wildcard `*` in `CORS_ORIGIN` is rejected at environment validation startup whenever credentialed cookies are used.
- **Security Headers (`app.ts`, `uploads.controller.ts`):** Helmet middleware applied globally (`x-powered-by` disabled). Uploaded assets (`/api/v1/uploads/:id`) enforce `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: cross-origin` (for cross-origin SPA image loading), and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none';` to prevent script execution under the API origin.
- **Input Validation & Malformed Bodies (`packages/shared`, `errorHandler.ts`):** Strict Zod validation (`strictObject` on DTO inputs) rejects unknown fields; Express JSON parser errors return `400 INVALID_JSON` instead of `500`, and `NODE_ENV=production` masks stack traces and raw DB error messages (including `/api/v1/health`).

### Authorization & Ownership Isolation (RBAC)

- Backend `requireAuth` and `requireRole('MEMBER', 'ADMIN')` / `requireRole('ADMIN')` enforce role and `ACTIVE` account status on every route regardless of frontend guards.
- Strict service-level ownership/isolation checks enforced for: saved events, event suggestions, notifications inbox, team leadership/join requests/collaboration notes (hidden from non-members), participation records (including notes privacy), achievements & private certificate assets, and draft/unmoderated experiences.
- Member suggestions and AI extraction always produce unpublished `DRAFT` items; members cannot publish events or access `/api/v1/admin/extractions/*`.
- Admin moderation, member approvals/suspensions/role changes, and admin participation corrections record immutable `AuditLog` entries with actor, target, reason metadata, IP, and User-Agent.

### Rate Limiting & Reverse Proxy Awareness

- **Proxy Handling (`TRUST_PROXY`):** Configurable `app.set('trust proxy', ...)` ensures `express-rate-limit` and audit logs read the client IP accurately behind reverse proxies.
- **Tiered Limiters (`rateLimit.middleware.ts`):**
  - `authLimiter` applied to `/auth/register`, `/auth/login`, and `/auth/change-password`.
  - `passwordResetLimiter` applied to `/auth/forgot-password` and `/auth/reset-password`.
  - `extractionLimiter` applied to all `/admin/extractions/*` ingestion & retry routes.
  - `uploadLimiter` added to `/uploads/achievement-proof` and `/uploads/experience-image` in Phase 7.

### File Uploads, SSRF & AI Extraction Safety

- **Upload Validation (`uploads.service.ts`):** Validates non-empty payload, size limit (5 MB proofs, 3 MB experience images), magic-byte binary inspection (`%PDF-`, PNG, JPEG, RIFF/WEBP), consistency with declared MIME, and filename sanitization (`[a-zA-Z0-9._-]`).
- **Asset Access Control:** Achievement proofs enforce `PUBLIC` / `MEMBER` / `PRIVATE` visibility (`401`/`403`), experience images require `PUBLISHED + APPROVED` for public access, and unlinked draft assets are restricted to uploader or admin.
- **SSRF Hardening (`urlFetcher.service.ts`):** Restricts schemes strictly to `http:` / `https:` without embedded credentials, blocks internal hostnames (`.localhost`, `.local`, `.internal`, `metadata.google.internal`), resolves DNS and rejects private/loopback/CGNAT/link-local IPv4 ranges AND normalized 128-bit IPv6 ranges (including uncollapsed loopback `0:0:0:0:0:0:0:1`, `::ffff:0:0/96`, `::/96`, ULA `fc00::/7`, link-local `fe80::/10`, Teredo `2001::/32`, 6to4 `2002::/16`), manually follows up to 3 redirects with re-validation on every hop, and caps timeouts & response size.
- **AI Prompt Injection & XSS Prevention:** Untrusted sources are isolated inside `<UNTRUSTED_SOURCE>` tags with strict system instructions and output Zod validation. Frontend external anchor links pass through `toSafeExternalHref` (`apps/web/src/utils/urlHelpers.ts`) to block `javascript:` / `data:` links even in unsaved admin form previews; zero `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, or `$queryRawUnsafe` calls exist in application code.

---

## 2. Phase 7 Security Fixes Applied

| ID     | Severity | Finding                                                                                                                                                                               | Resolution Applied                                                                                                                                                                                              |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SEC-01 | P1       | IPv6 SSRF filter relied on compressed literal prefixes (`::1`, `::ffff:`), allowing non-canonical representations like `0:0:0:0:0:0:0:1` or `::127.0.0.1` to slip past string checks. | Replaced with full 8-group 128-bit IPv6 parser `parseIpv6ToGroups` covering canonical/expanded loopback, IPv4-compatible/mapped, ULA, link-local, multicast, Teredo, and 6to4 ranges (`urlFetcher.service.ts`). |
| SEC-02 | P1       | Member upload endpoints (`/api/v1/uploads/achievement-proof`, `/experience-image`) and `/auth/change-password` lacked rate limiters.                                                  | Added `uploadLimiter` to upload routes and `authLimiter` to `/change-password` (`rateLimit.middleware.ts`, `uploads.routes.ts`, `auth.routes.ts`).                                                              |
| SEC-03 | P1       | Default Helmet `Cross-Origin-Resource-Policy: same-origin` could block split-origin `<img src>` uploaded assets, while served PDFs lacked restrictive CSP on the API origin.          | Set `Cross-Origin-Resource-Policy: cross-origin` and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none';` on `serveAsset` (`uploads.controller.ts`).                                          |
| SEC-04 | P1       | Missing `TRUST_PROXY` configuration risked shared proxy IP rate-limit collisions behind Nginx/load balancers; wildcard `CORS_ORIGIN=*` was not rejected at startup.                   | Added `TRUST_PROXY` setting in `env.ts`/`app.ts` and rejected `CORS_ORIGIN=*` in `parseEnv`.                                                                                                                    |
| SEC-05 | P2       | `GET /api/v1/health` returned raw PostgreSQL driver error details when DB was unreachable; malformed JSON threw `500` instead of `400`.                                               | Redacted DB health failure strings when `NODE_ENV=production` (`database.service.ts`) and handled Express JSON `SyntaxError` as `400 INVALID_JSON` (`errorHandler.ts`).                                         |
| SEC-06 | P2       | Unsaved URL inputs in `EventForm` / rendered external links relied on simple `.startsWith` checks rather than `new URL` protocol parsing.                                             | Added shared `toSafeExternalHref` guard (`apps/web/src/utils/urlHelpers.ts`) across event cards, event details, saved events, suggestions, and `EventForm`.                                                     |

---

## 3. Remaining Known Risks / P2–P3 Backlog

1. **In-Memory Rate Limit Store (Multi-Instance Scaling):** `express-rate-limit` uses default per-process memory storage. For multi-replica horizontal scaling behind a load balancer, swap in a shared Redis store (`rate-limit-redis`).
2. **DNS Rebinding TOCTOU Window in URL Extraction:** `fetchSafeEventUrl` resolves DNS immediately prior to `fetch()`, which relies on runtime DNS caching rather than a custom socket-pinned HTTP agent. Using an `undici` custom lookup agent that connects directly to the validated IP further closes DNS-rebinding windows if external scraping expands.
3. **PostgreSQL Blob Storage Growth:** `UploadedAsset.data` stores binary files in PostgreSQL (`bytea`). Suitable for campus MVP scale, but migrate to S3/GCS presigned object storage if upload volume grows significantly.
4. **Live Browser / Production Infra Pen-Testing:** Automated suite and live local PostgreSQL API probes passed; full TLS reverse-proxy headers and multi-viewport Chrome interactive checks should be verified once staged on target hosting.
