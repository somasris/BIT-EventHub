# Production Deployment Guide — BIT Event Hub

**Scope:** Monorepo (`packages/shared`, `apps/api`, `apps/web`), PostgreSQL + Prisma 7  
**Deployment Status:** Configuration and documentation prepared and verified locally; **not yet deployed** to an external production environment.

---

## 1. Recommended Production Architecture

BIT Event Hub consists of three runtime components:

1. **Managed PostgreSQL 16+ Database (Persistent Storage):**
   - Stores relational data across 22 Prisma models AND persists uploaded achievement proofs and experience images in `UploadedAsset.data` (`bytea`, capped at 5 MB per proof / 3 MB per image).
   - Because uploaded files reside in PostgreSQL rather than container local disk, API containers remain stateless and safe on ephemeral container hosts (Docker, Cloud Run, Render, Fly.io, Railway). At very high upload volumes, migrating `UploadedAsset` payloads to S3/GCS with signed URLs is recommended.
2. **Backend API Service (`@bit-event-hub/api`):**
   - Node.js >= 22 running compiled ESM output (`node apps/api/dist/server.js`).
   - Serves REST API (`/api/v1/*`), uploaded asset retrieval (`/api/v1/uploads/:id`), AI extraction pipelines, and DB-locked deadline reminder scheduling.
3. **Frontend Web SPA + Reverse Proxy (`@bit-event-hub/web`):**
   - Static Vite build (`apps/web/dist`) served by Nginx, Caddy, or a CDN/reverse proxy routing `/api/*` to the Node API and falling back unmatched routes to `/index.html`.
   - Same-origin `/api/v1` reverse-proxy routing ensures `HttpOnly` `SameSite=Lax` session cookies and CSRF cookies behave as first-party cookies in all browsers.

Reference container and reverse-proxy templates are included under [`deploy/`](../deploy/docker-compose.prod.yml):

- [`deploy/Dockerfile.api`](../deploy/Dockerfile.api)
- [`deploy/Dockerfile.web`](../deploy/Dockerfile.web)
- [`deploy/nginx.web.conf`](../deploy/nginx.web.conf)
- [`deploy/docker-compose.prod.yml`](../deploy/docker-compose.prod.yml)

---

## 2. Pre-Deployment Checklist

1. Provision PostgreSQL 16+ with automated daily backups and TLS enabled.
2. Prepare production environment secrets per [`docs/PRODUCTION_ENVIRONMENT.md`](./PRODUCTION_ENVIRONMENT.md).
3. Verify:
   - `NODE_ENV=production`
   - `COOKIE_SECURE=true` (requires HTTPS termination at proxy/load balancer)
   - `TRUST_PROXY=1` (matching reverse-proxy hop count)
   - `CORS_ORIGIN=https://your-production-domain` (exact origin; never `*`)
   - `WEB_APP_URL=https://your-production-domain`
4. Ensure Node.js `>=22.0.0` and `pnpm >=10.0.0` if building directly on a VM host.

---

## 3. Build & Database Migration Procedure

> [!CAUTION]
> **Never** run `prisma migrate reset` or `prisma migrate dev` against staging or production databases. Always use `prisma migrate deploy` so only committed SQL migrations apply non-destructively.

### Option A: Docker / Reference Compose Deployment

```bash
# 1. Supply production secrets in environment or an untracked .env file outside Git
# 2. Build production images
docker compose -f deploy/docker-compose.prod.yml build

# 3. Start PostgreSQL first and run additive Prisma migrations cleanly
docker compose -f deploy/docker-compose.prod.yml up -d postgres
docker compose -f deploy/docker-compose.prod.yml run --rm api npx prisma migrate deploy

# 4. Seed default categories & bootstrap first administrator (one-time / idempotent)
docker compose -f deploy/docker-compose.prod.yml run --rm api pnpm --filter @bit-event-hub/api seed:categories
docker compose -f deploy/docker-compose.prod.yml run --rm \
  -e BOOTSTRAP_ADMIN_NAME="BIT Administrator" \
  -e BOOTSTRAP_ADMIN_EMAIL="admin@your-domain.edu" \
  -e BOOTSTRAP_ADMIN_PASSWORD="<strong-initial-password>" \
  -e BOOTSTRAP_ADMIN_DEPARTMENT="Computer Science" \
  api pnpm --filter @bit-event-hub/api bootstrap:admin

# 5. Start full stack
docker compose -f deploy/docker-compose.prod.yml up -d
```

### Option B: Bare-Metal / VM + Nginx Deployment

```bash
# 1. Install dependencies & generate Prisma Client
pnpm install --frozen-lockfile
pnpm exec prisma generate

# 2. Apply pending migrations safely before starting new code
pnpm exec prisma migrate deploy
pnpm exec prisma migrate status

# 3. Build shared, API, and frontend bundles
VITE_APP_NAME="BIT Event Hub" VITE_API_BASE_URL="/api/v1" pnpm run build

# 4. Seed default event categories & bootstrap initial admin
pnpm run db:seed:categories
pnpm run admin:bootstrap

# 5. Start API under systemd / PM2 / supervisor
NODE_ENV=production node apps/api/dist/server.js
```

Configure Nginx or Caddy (see `deploy/nginx.web.conf`) with TLS certificates (Let's Encrypt / institutional cert) terminating HTTPS on port `443` and redirecting HTTP `80` -> HTTPS `443`.

---

## 4. Multi-Instance Reminder Scheduler Deployment

Deadline reminders (`REG_DEADLINE_7D`, `REG_DEADLINE_3D`, `REG_DEADLINE_1D`, `EVENT_START_1D`) support two safe production modes:

1. **In-Process Locked Scheduler (Single or Few Instances):**
   - Set `REMINDER_SCHEDULER_ENABLED=true` and `REMINDER_INTERVAL_MINUTES=15`.
   - Every run acquires a leased lock row in `SchedulerLock` (`jobName = 'deadline_reminders'`, 5-minute lease) inside a transaction, and writes per-recipient `DeadlineReminderLog` records (`@@unique([eventId, userId, reminderKind, targetDateIso])`), preventing duplicate reminders across multiple API replicas.
2. **Dedicated Worker / Cron Job (Recommended at Scale):**
   - Set `REMINDER_SCHEDULER_ENABLED=false` on web API instances.
   - Schedule a platform cron job every 15 minutes executing:
     ```bash
     pnpm --filter @bit-event-hub/api run reminders:run
     ```
   - Exits cleanly after disconnecting Prisma (`disconnectPrisma()`), emitting `[REMINDER_WORKER] {...}` telemetry.

---

## 5. Post-Deployment Verification & Rollback

### Smoke Checks After Release

1. Verify API health (`GET https://your-domain/api/v1/health`) returns `"status": "ok"` and `"database": { "status": "connected" }`.
2. Confirm HTTPS redirect and response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options` / Helmet headers, `Strict-Transport-Security` from TLS proxy).
3. Verify unauthenticated access to `/api/v1/member/dashboard` and `/api/v1/admin/members` returns `401`.
4. Sign in as the bootstrapped `ADMIN`, change initial password if temporary, verify `/admin/analytics`, create a test `DRAFT` event, and verify `/events` public discovery loads cleanly.

### Rollback Procedure

1. Revert application container tag / Git deployment commit to the prior release tag and restart API + Web services.
2. **Database migrations:** Because all BIT Event Hub migrations (`prisma/migrations/*`) are additive, the previous application build remains compatible with new nullable columns/tables during emergency rollback. Do **not** drop production tables during an active incident; if schema rollback is ever required, restore from the pre-release `pg_dump` snapshot taken before migration (see [`docs/OPERATIONS_AND_BACKUP.md`](./OPERATIONS_AND_BACKUP.md)).
