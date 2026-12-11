# Security Requirements — BIT Event Hub

This specification defines baseline security controls required across all phases of BIT Event Hub.

---

## 1. Public Access Controls

- Unauthenticated visitors may access **only** `GET /api/v1/health` and public discovery endpoints returning `PUBLISHED` events.
- `DRAFT`, `PENDING_REVIEW`, and `ARCHIVED` events, member PII, raw ingestion uploads, and admin audit records must never be returned on public endpoints.
- CORS must explicitly allowlist configured frontend origins (`CORS_ORIGIN`) rather than using wildcard `*` with credentials.
- Security headers (`helmet`) are enabled by default on the API.

## 2. Member Account Lifecycle & Access

- Self-registered accounts start in `PENDING_APPROVAL` status and are **blocked** from logging in or accessing member portals until explicitly approved (`ACTIVE`) by an admin.
- Suspended (`SUSPENDED`) or rejected (`REJECTED`) accounts are immediately denied new sessions and have active refresh sessions revoked.
- Members may modify only their own saved events, participation statuses, and owned drafts/submissions (strict ownership checks on `:id` routes).

## 3. Admin Permissions

- Administrative endpoints (member approvals, account creation, event publishing, AI extraction review, audit logs) enforce server-side RBAC (`role === 'ADMIN'` and `accountStatus === 'ACTIVE'`).
- Privilege escalation prevention: users cannot set or mutate their own `role` or `accountStatus` via profile endpoints.
- Last-admin protection: prevent accidental self-demotion or suspension of the sole remaining active admin.

## 4. Password Storage

- Passwords must be hashed using **Argon2id** (preferred) or bcrypt (cost factor >= 12) with per-user cryptographic salts.
- Minimum password strength policy (length >= 10 characters, checked against common weak passwords) enforced at registration and password reset.
- Passwords and password hashes must never appear in API responses, error messages, or logs.

## 5. Session Management

- Short-lived JWT access tokens (e.g., 15 minutes) signed with strong environment-injected secrets (`>= 256-bit`).
- Refresh tokens stored in **`HttpOnly`**, **`Secure`** (in production), **`SameSite=Lax`** cookies, persisted as cryptographic hashes (`SHA-256`) in `RefreshSession` to support rotation, reuse detection, and server-side revocation.
- Logout and password changes revoke active refresh sessions.

## 6. File Uploads (Phase 4+)

- Enforce strict allowlists for MIME types and extensions (PDF, PNG, JPEG, WebP, CSV, XLSX) verified via **magic-byte inspection**, not just `Content-Type` or filename extension.
- Enforce strict file-size caps (e.g., <= 10 MB per poster/PDF, <= 5 MB per CSV/Excel).
- Rename uploaded files to random UUIDs; never trust user-supplied paths (prevent path traversal).
- Store files outside the executable/static web root and serve downloads with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` when appropriate.
- Sanitize CSV/Excel cell exports against formula injection (`=`, `+`, `-`, `@` prefixes).

## 7. AI Extraction Safety (Phase 4+)

- AI provider API keys reside strictly on the backend and are never exposed to `apps/web`.
- Treat all extracted text (emails, PDFs, OCR, scraped web pages) as **untrusted input** susceptible to prompt injection:
  - Isolate untrusted content cleanly in structured prompts.
  - Validate AI responses strictly with Zod schemas (types, URL schemes, string lengths).
  - **Never auto-publish** AI-extracted drafts; mandatory human admin review is required before setting `status = PUBLISHED`.
- Redact sensitive personal data (e.g., private phone numbers or internal credentials if accidentally pasted) where feasible before external AI calls.

## 8. External URL Processing (SSRF Prevention, Phase 4+)

- When fetching official event website URLs server-side:
  - Allow **only** `http:` and `https:` schemes.
  - Resolve DNS and block loopback (`127.0.0.0/8`, `::1`), private RFC1918 ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local/cloud metadata IPs (`169.254.0.0/16`), and multicast/reserved ranges.
  - Re-validate redirect targets against the same IP/scheme policy; limit redirect hops (e.g., max 3).
  - Enforce strict request timeouts (e.g., 5–8 seconds) and maximum response byte size caps.
- Reject `javascript:`, `data:`, or `file:` URLs in any stored `officialUrl` or `registrationUrl` fields.

## 9. API Rate Limiting

- Apply tiered rate limiting in production and staging:
  - Strict limits on authentication endpoints (`/auth/login`, `/auth/register`, `/auth/refresh`) to mitigate brute-force and credential stuffing.
  - Moderate limits on AI extraction, file upload, and URL ingestion endpoints to control compute/API costs.
  - Baseline global limit on public read endpoints to prevent scraping abuse.

## 10. Audit Logging

- Record immutable audit events for security-critical actions:
  - Registration approvals/rejections, admin account creation, role/status changes.
  - Login failures (aggregated/rate-checked without logging passwords), password resets.
  - Event publication, unpublishing, archival, and deletion.
  - Ingestion review approvals and bulk imports.
- Audit records capture actor ID, action type, target entity/ID, timestamp, IP address, and non-sensitive context metadata.
