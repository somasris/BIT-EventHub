# Operations, Monitoring & Backup Runbook — BIT Event Hub

---

## 1. Health Checks & Monitoring

### HTTP Health Endpoint

- **URL:** `GET /api/v1/health`
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "status": "ok",
      "service": "bit-event-hub-api",
      "version": "0.1.0",
      "environment": "production",
      "timestamp": "...",
      "uptimeSeconds": 120.5,
      "database": { "status": "connected" }
    }
  }
  ```
- **Alerting Rule:** Monitor `GET /api/v1/health` every 30s; alert when HTTP status != `200` OR `data.database.status !== "connected"` for two consecutive checks.

### Application & Audit Logs

- Express logs HTTP status and response latency (`requestLogger.ts`) and API errors (`[API ERROR]`) to stdout/stderr for platform log aggregation.
- Critical security and governance mutations (member approvals/suspensions/role changes, password resets, uploads, event publication, suggestion decisions, experience moderation, admin participation edits) persist to the `AuditLog` table.

### Reminder Scheduler Health

- Confirm periodic log lines `[REMINDER_WORKER]` (cron mode) or absence of `[SCHEDULER] Deadline reminder job failed` in API logs.
- Check stale or latest lock lease in SQL if debugging stalled reminders:
  ```sql
  SELECT job_name, locked_by, locked_until, last_run_at FROM "SchedulerLock";
  ```
- Manual one-off trigger via API (ADMIN authenticated + CSRF token):
  `POST /api/v1/admin/notifications/run-reminders`
  Or via CLI worker:
  `pnpm --filter @bit-event-hub/api run reminders:run`

---

## 2. Database Backup & Restoration (PostgreSQL)

`bit_event_hub` stores both structured records AND uploaded file binaries (`UploadedAsset`), so PostgreSQL backups capture complete application state.

### Daily Automated Logical Backup (`pg_dump`)

Run on a secure backup host/cron with restricted permissions (`chmod 600` or encrypted bucket upload):

```bash
BACKUP_FILE="bit_event_hub_$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --no-acl --dbname="$DATABASE_URL" --file="$BACKUP_FILE"
```

Verify backup integrity immediately:

```bash
pg_restore --list "$BACKUP_FILE" >/dev/null && echo "Backup archive valid"
```

### Point-in-Time / Snapshot Restore Drill (`pg_restore`)

Test restoration periodically on an isolated staging database (never overwrite live production without stopping writers first):

```bash
# Restore into an empty staging database for verification
createdb bit_event_hub_restore_test
pg_restore --no-owner --no-acl --clean --if-exists \
  --dbname="postgresql://postgres:password@localhost:5432/bit_event_hub_restore_test" \
  "$BACKUP_FILE"

# Verify migration alignment & row counts
DATABASE_URL="postgresql://postgres:password@localhost:5432/bit_event_hub_restore_test" \
  pnpm exec prisma migrate status
```

**Retention Recommendation:** Retain daily encrypted backups for 30 days, weekly backups for 12 weeks, plus managed provider WAL/Point-in-Time Recovery (PITR) where supported.

---

## 3. Incident Response Checklists

### Compromised Account or Admin Session

1. Suspend the user immediately via Admin Member Management (`POST /api/v1/admin/members/:id/suspend`), which revokes all live `AuthSession` rows in PostgreSQL.
2. Inspect `AuditLog` entries for `actorId` or `targetUserId`.
3. Require password reset (`POST /api/v1/auth/forgot-password`) before reactivating.

### Leaked External API / SMTP Credentials

1. Rotate `AI_API_KEY` or `SMTP_PASS` at the upstream provider immediately.
2. Update secret store and rolling-restart API instances (`pnpm` process manager / container rollout).

### Failed Migration During Release

1. Keep traffic pointed at the previous application build if new migrations did not run (`prisma migrate deploy` runs _before_ starting new API instances).
2. Inspect failed migration status via `pnpm exec prisma migrate status`; resolve cleanly with forward-fix SQL or `prisma migrate resolve`, or restore from the pre-deploy `pg_dump` if partial changes occurred.
