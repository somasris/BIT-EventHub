# Production Environment Variables — BIT Event Hub

Use this guide when configuring production, staging, or containerized environments. **Never commit `.env` files, API keys, database URLs, or SMTP passwords to Git.** Inject production values through your platform secret manager or runtime environment.

---

## 1. Backend API Environment (`apps/api`)

Validated at startup by `apps/api/src/config/env.ts` (`parseEnv`). Startup fails fast with explicit field diagnostics if a required or constrained variable is invalid.

| Variable                     | Required in Prod | Default                           | Allowed / Expected Values & Security Notes                                                                                                                                                 |
| ---------------------------- | ---------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                   | Yes              | `development`                     | Must be `production` in production deployments (redacts stack traces and raw DB health error details).                                                                                     |
| `API_PORT`                   | Recommended      | `4000`                            | Listening TCP port (`1`–`65535`).                                                                                                                                                          |
| `API_HOST`                   | Recommended      | `localhost`                       | Bind `0.0.0.0` inside containers/PaaS, or `127.0.0.1` behind a local reverse proxy on the same VM.                                                                                         |
| `API_PREFIX`                 | No               | `/api/v1`                         | Must start with `/`. Keep synchronized with `VITE_API_BASE_URL`.                                                                                                                           |
| `TRUST_PROXY`                | If behind proxy  | `false`                           | Set to `1` (or exact proxy hop count `0`–`10`, or `true` behind trusted platform proxies) so `req.ip`, rate limiting, and audit log IP addresses reflect the client rather than the proxy. |
| `CORS_ORIGIN`                | Yes              | `http://localhost:5173`           | Exact origin(s), comma-separated (e.g. `https://events.bit.edu`). Wildcard `*` is **rejected** at startup because credentialed cookies are used.                                           |
| `WEB_APP_URL`                | Yes              | `http://localhost:5173`           | Valid HTTPS URL for password-reset and setup email links (e.g. `https://events.bit.edu`).                                                                                                  |
| `LOG_LEVEL`                  | No               | `info`                            | `debug`, `info`, `warn`, or `error`.                                                                                                                                                       |
| `DATABASE_URL`               | Yes              | _(optional in unit tests)_        | PostgreSQL URI starting with `postgresql://` or `postgres://` with SSL parameters required by your DB host (e.g. `?sslmode=require`).                                                      |
| `SESSION_COOKIE_NAME`        | No               | `beh_session`                     | Cookie identifier for the HttpOnly opaque session token.                                                                                                                                   |
| `SESSION_TTL_HOURS`          | No               | `168`                             | Session lifetime (`1`–`720` hours). Default `168` (7 days).                                                                                                                                |
| `PASSWORD_RESET_TTL_MINUTES` | No               | `30`                              | Single-use reset/setup token lifetime (`5`–`120` minutes).                                                                                                                                 |
| `COOKIE_SECURE`              | Yes (`true`)     | `true` when `NODE_ENV=production` | Set `true` in HTTPS production so session and CSRF cookies never travel over plaintext HTTP.                                                                                               |
| `RATE_LIMIT_ENABLED`         | Yes (`true`)     | `true`                            | Must remain `true` in production to enforce auth, password reset, extraction, and upload throttles.                                                                                        |
| `REMINDER_SCHEDULER_ENABLED` | Recommended      | `true`                            | Set `true` when running in-process DB-locked scheduler; set `false` on web dynos if running a dedicated cron/worker running `reminders:run`.                                               |
| `REMINDER_INTERVAL_MINUTES`  | No               | `15`                              | Poll frequency in minutes (`1`–`1440`) when `REMINDER_SCHEDULER_ENABLED=true`.                                                                                                             |

### SMTP Email Delivery (Password Reset & Account Setup Links)

| Variable                  | Notes                                                                           |
| ------------------------- | ------------------------------------------------------------------------------- |
| `SMTP_HOST`               | SMTP relay hostname (e.g., institutional mail relay or transactional provider). |
| `SMTP_PORT`               | `587` (STARTTLS) or `465` (implicit TLS).                                       |
| `SMTP_SECURE`             | `"true"` for port `465`, `"false"` for STARTTLS on `587`.                       |
| `SMTP_USER` / `SMTP_PASS` | Relay credentials from secret manager.                                          |
| `SMTP_FROM`               | Verified sender identity (e.g. `"BIT Event Hub <noreply@events.bit.edu>"`).     |

If `SMTP_HOST` or `SMTP_FROM` is omitted, password reset links cannot be emailed and requests log `[Email] SMTP not configured` cleanly without crashing.

### Smart Event Extraction (AI & Fetching Limits)

| Variable                    | Default                      | Notes                                                                                                                                                                                  |
| --------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AI_PROVIDER`               | `none`                       | `none`, `openai`, or `gemini`. When `none`, admins receive clear `503 AI_PROVIDER_NOT_CONFIGURED` diagnostics instead of mock data.                                                    |
| `AI_API_KEY`                | _(unset)_                    | Backend-only secret. Never expose with `VITE_*`.                                                                                                                                       |
| `AI_BASE_URL`               | _(provider default)_         | Optional custom OpenAI-compatible or Gemini API base URL.                                                                                                                              |
| `AI_MODEL`                  | _(provider default)_         | Optional explicit primary model override (Gemini default: `gemini-3.5-flash-lite`; OpenAI default: `gpt-4o-mini`).                                                                     |
| `AI_FALLBACK_MODELS`        | _(verified Gemini defaults)_ | Comma-separated fallback models tried on `503`/`429`/transient `5xx` (Gemini default: `gemini-3.1-flash-lite,gemini-3-flash-preview,gemini-flash-lite-latest`; set `none` to disable). |
| `AI_TIMEOUT_MS`             | `60000`                      | Total upstream LLM extraction deadline across primary and fallback attempts (`3000`–`180000` ms).                                                                                      |
| `EXTRACTION_MAX_FILE_BYTES` | `10485760` (10 MB)           | Max PDF/image/spreadsheet size (`1024`–`26214400` bytes).                                                                                                                              |
| `URL_FETCH_TIMEOUT_MS`      | `8000`                       | External event URL fetch timeout (`1000`–`30000` ms).                                                                                                                                  |
| `URL_FETCH_MAX_BYTES`       | `2097152` (2 MB)             | Max HTML/plain-text response body for URL extraction.                                                                                                                                  |

### Initial Admin Bootstrap (One-Time Setup Only)

Used solely when manually running `pnpm run admin:bootstrap`:

- `BOOTSTRAP_ADMIN_NAME`
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD` (must satisfy password complexity policy; rotate after initial sign-in if temporary)
- `BOOTSTRAP_ADMIN_DEPARTMENT`

---

## 2. Frontend Build Environment (`apps/web`)

Vite inlines `VITE_*` variables **at build time** into static assets. Never place secrets in `VITE_*` variables.

| Variable            | Example Same-Origin (Nginx) | Example Split-Origin                | Notes                                                                                                                       |
| ------------------- | --------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `VITE_APP_NAME`     | `BIT Event Hub`             | `BIT Event Hub`                     | Displayed in page titles and sidebar header.                                                                                |
| `VITE_API_BASE_URL` | `/api/v1`                   | `https://api.events.bit.edu/api/v1` | Must match the reachable public API prefix. Same-origin `/api/v1` via reverse proxy avoids third-party cookie restrictions. |

---

## 3. Cookie & Same-Origin Architecture Note

Session authentication uses an `HttpOnly`, `SameSite=Lax` cookie plus a readable `beh_csrf` double-submit cookie:

- **Recommended topology:** Serve frontend and `/api/v1` under the same site/origin (for example `https://events.bit.edu` with Nginx/load balancer routing `/api/*` to the Node API, or `https://app.bit.edu` + `https://api.bit.edu` sharing the registrable parent domain if needed).
- When `apps/web` and `apps/api` sit on completely unrelated domains (e.g. `vercel.app` + `onrender.com`), modern browsers may treat cookies as cross-site unless proxied behind the frontend domain. Using reverse-proxy path routing (`/api/` -> backend) keeps cookies strictly first-party and avoids Safari/ITP blocking.
