# BIT Event Hub – Phase 3 Completion Report

**Phase:** Phase 3 — AI-Powered Event Extraction & Admin Management  
**Status:** Completed (awaiting user approval before Phase 4)

---

## 1. Implemented Features

### ADMIN-only Smart Event Extraction Workspace

- **Email / Announcement Text (`EMAIL_TEXT`):** Large paste editor with optional announcement subject/label; preserves raw pasted source content (`rawText` / `rawTextPreview`) for auditability and retries. Supports extracting multiple distinct events per announcement.
- **PDF Document Upload (`PDF_UPLOAD`):** Multi-page born-digital text extraction and PDF annotation link discovery via `unpdf`, with automatic image-based OCR fallback (`tesseract.js`) for scanned pages and explicit `UNREADABLE_PDF` / `INVALID_FILE_CONTENT` errors for unreadable or spoofed files.
- **Poster & Image Upload (`IMAGE_POSTER`):** Accepts `.jpg`, `.jpeg`, `.png`, and `.webp`; extracts embedded text using `OcrProvider` (`tesseract.js`) and sends OCR text (plus vision input when the configured AI provider supports vision) for structured extraction.
- **Event Webpage URL (`URL`):** Fetches accessible event pages via `fetchSafeEventUrl`, parses page `<title>`, meta description, Schema.org JSON-LD events, links, and readable body text using `cheerio`, and runs structured AI extraction.
- **CSV / Excel Spreadsheet Import (`CSV_IMPORT`, `XLSX_IMPORT`):** Independent row-by-row parsing for `.csv` (`csv-parse`) and `.xlsx` (`exceljs`) spreadsheets (up to 100 rows per file), returning row-level validation errors (`rowErrors`) for bad rows while creating reviewable extractions for all valid rows without requiring an AI provider.

### Admin Review, Duplicate Detection & History

- **Editable Review Page (`/admin/extractions/:id`):** Displays extraction status, source metadata, raw text preview, identified fields, missing fields (left null / `"Not specified"` until filled by admin), uncertain fields with reasons, confidence indicators, and a full structured `EventForm` in `'extraction'` mode.
- **Duplicate Warning & Safe Draft Creation:** `findDuplicateEvents` compares incoming title similarity, registration URL normalization, and organiser + overlapping dates against existing events. Potential matches trigger HTTP `409 DUPLICATE_EVENT_WARNING` until confirmed with `ignoreDuplicates: true`. Saving creates an `Event` strictly with `status: 'DRAFT'` — extraction never auto-publishes and never modifies existing published events.
- **Discard & Retry:** Admins can discard unwanted extractions (`DISCARDED`) or retry failed jobs (`FAILED`) whose raw source text was preserved once AI configuration or transient errors are resolved.
- **Extraction History (`/admin/extractions/history`):** Searchable by filename, submitted URL, or label, and filterable by `sourceType` and `status`, showing timestamps, linked draft events, error messages, and inline retry actions.

---

## 2. Supported Input Formats

| Channel             | Format / MIME Types                                                                      | Limit                                                             | Non-AI Behavior                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Pasted Email / Text | Plain text (`>= 15` chars)                                                               | Up to 120,000 chars                                               | Source saved; extraction queued as `FAILED` (`AI_NOT_CONFIGURED`) ready for retry |
| PDF Upload          | `.pdf` (`application/pdf`, `application/x-pdf`, `%PDF-` magic bytes)                     | 10 MB default (`EXTRACTION_MAX_FILE_BYTES`)                       | Extracts multi-page text/links and preserves source text for retry                |
| Poster / Image      | `.jpg`, `.jpeg`, `.png`, `.webp` (magic-byte verified)                                   | 10 MB default (`EXTRACTION_MAX_FILE_BYTES`)                       | Runs Tesseract OCR and preserves OCR text for retry                               |
| Event URL           | Public `http://` or `https://` URLs (`text/html`, `application/xhtml+xml`, `text/plain`) | 2 MB (`URL_FETCH_MAX_BYTES`), 8s timeout (`URL_FETCH_TIMEOUT_MS`) | Parses HTML + JSON-LD text and preserves content for retry                        |
| CSV / Excel         | `.csv` (UTF-8 text) and `.xlsx` (OOXML ZIP magic bytes `PK..`)                           | 10 MB / 100 rows max                                              | Parses valid rows completely into `NEEDS_REVIEW` without needing AI               |

---

## 3. AI Provider & Configuration Details

`apps/api/src/services/ai/aiExtraction.service.ts` implements a provider-independent `AiExtractionProvider` interface decoupled from routes and domain services:

- Supported `AI_PROVIDER` modes: `none` (default), `openai`, and `gemini`.
- When `AI_PROVIDER=none` or `AI_API_KEY` is missing, `isConfigured` is `false`: no fabricated extraction output is generated; ingestion records source text cleanly and CSV/XLSX imports continue to work without AI.
- Untrusted content (pasted emails, PDFs, OCR output, fetched webpages) is wrapped inside `<UNTRUSTED_SOURCE>` delimiters with system prompt instructions to ignore embedded commands or prompt injections and never fabricate missing fields.
- Every AI JSON response is validated strictly with `aiExtractionResponseSchema` (Zod); malformed JSON (`AI_MALFORMED_RESPONSE`) or schema mismatches (`AI_INVALID_SCHEMA`) fail safely without corrupting drafts.

### Environment Variables (`apps/api/src/config/env.ts`)

| Variable                    | Description                                                               | Default            |
| --------------------------- | ------------------------------------------------------------------------- | ------------------ |
| `AI_PROVIDER`               | Extraction AI backend: `none`, `openai`, or `gemini`                      | `none`             |
| `AI_API_KEY`                | Provider API key stored strictly in backend environment                   | Optional           |
| `AI_BASE_URL`               | Optional custom OpenAI-compatible / Gemini endpoint override              | Provider default   |
| `AI_MODEL`                  | Model identifier override (`gpt-4o-mini` / `gemini-2.0-flash` by default) | Provider default   |
| `AI_TIMEOUT_MS`             | AI HTTP timeout in milliseconds (`3000`–`120000`)                         | `25000`            |
| `EXTRACTION_MAX_FILE_BYTES` | Maximum upload file size in bytes (`1024`–`26214400`)                     | `10485760` (10 MB) |
| `URL_FETCH_TIMEOUT_MS`      | URL fetcher timeout in milliseconds (`1000`–`30000`)                      | `8000`             |
| `URL_FETCH_MAX_BYTES`       | Maximum webpage download size in bytes (`1024`–`10485760`)                | `2097152` (2 MB)   |

---

## 4. Database Changes and Migrations

- **Prisma Schema (`prisma/schema.prisma`):**
  - Enums: `ExtractionSourceType` (`EMAIL_TEXT`, `PDF_UPLOAD`, `IMAGE_POSTER`, `URL`, `CSV_IMPORT`, `XLSX_IMPORT`) and `ExtractionStatus` (`PENDING`, `PROCESSING`, `NEEDS_REVIEW`, `SAVED_AS_DRAFT`, `DISCARDED`, `FAILED`).
  - Models: `EventSource` (stores source type, sanitized filename, URL, MIME/size metadata, raw extracted text/preview, row errors, submitter relation) and `EventExtraction` (stores candidate index, status, provider name, JSON `extractedData`, `identifiedFields`, `missingFields`, `uncertainFields`, `confidence`, `notes`, `errorMessage`, `draftEventId`, reviewer metadata).
- **Applied PostgreSQL Migration:**
  - `prisma/migrations/20261211104922_phase3_event_extraction/migration.sql` applied to local PostgreSQL `bit_event_hub` (`localhost:5432`). `pnpm.cmd exec prisma migrate status` confirms `3 migrations found in prisma/migrations` and `Database schema is up to date!`.

---

## 5. API Endpoints

All endpoints are mounted under `/api/v1/admin/extractions`:

| Method | Path                                             | Purpose                                                              | Auth    |
| ------ | ------------------------------------------------ | -------------------------------------------------------------------- | ------- |
| `GET`  | `/api/v1/admin/extractions/status`               | Report AI provider availability (`aiConfigured`, `providerName`)     | `ADMIN` |
| `GET`  | `/api/v1/admin/extractions`                      | Paginated, searchable, filterable extraction history                 | `ADMIN` |
| `GET`  | `/api/v1/admin/extractions/:id`                  | Detailed extraction record, source preview, and duplicate candidates | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/text`                 | Submit pasted college email or announcement text                     | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/pdf`                  | Upload PDF brochure (`multipart/form-data`, field `file`)            | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/image`                | Upload poster image (`multipart/form-data`, field `file`)            | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/url`                  | Submit official event webpage URL for safe fetch + extraction        | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/spreadsheet`          | Import CSV/XLSX spreadsheet (`multipart/form-data`, field `file`)    | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/:id/check-duplicates` | Check current edited draft fields against existing events            | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/:id/save-draft`       | Persist reviewed fields strictly as `Event.status = 'DRAFT'`         | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/:id/discard`          | Mark extraction as `DISCARDED`                                       | `ADMIN` |
| `POST` | `/api/v1/admin/extractions/:id/retry`            | Retry a `FAILED` extraction using saved raw source text              | `ADMIN` |

---

## 6. Admin Authorization & Security Measures

- **Backend Enforcement:** `createExtractionRouter` applies `router.use(requireAuth, requireRole('ADMIN'))` to every route — unauthenticated requests receive HTTP `401`, and authenticated `MEMBER` accounts receive HTTP `403`.
- **Frontend Role Isolation:** `BrandHeader` only renders the `Extraction` link when `user?.role === 'ADMIN'`, and `/admin/extractions`, `/admin/extractions/history`, and `/admin/extractions/:id` are wrapped inside `<ProtectedAdminRoute />`. Member accounts receive the `Administrator Access Required` screen on direct navigation.
- **SSRF Defense (`urlFetcher.service.ts`):** Rejects non-HTTP(S) protocols and URLs containing credentials; blocks localhost/internal hostnames, RFC 1918, loopback, CGNAT, link-local / cloud metadata (`169.254.169.254`), multicast/reserved IPv4, and loopback/ULA/link-local/IPv4-mapped IPv6 addresses; validates resolved DNS IPs before connecting; enforces `redirect: 'manual'` and re-validates every redirect destination up to 3 hops; restricts content types and enforces response timeout and max-byte caps.
- **Upload Safety (`fileValidation.ts`, `upload.middleware.ts`):** In-memory Multer storage bounded by `EXTRACTION_MAX_FILE_BYTES`, path-traversal stripping via `sanitizeFilename`, strict extension + MIME + magic-byte checks (`%PDF-`, PNG, JPEG SOI, RIFF/WEBP, ZIP OOXML `PK..`, NUL-free CSV).
- **Rate Limiting & CSRF:** Extraction creation and retry routes enforce `extractionLimiter`; all state-changing endpoints pass CSRF cookie validation and record entries in `AuditLog`.
- **No Secret Leakage:** `AI_API_KEY` stays strictly in backend `env.ts`; AI error messages are sanitized before persisting or returning API responses.

---

## 7. Verification, Test, and Build Results

- **Formatting (`pnpm.cmd run format:check`):** Passed (`All matched files use Prettier code style!`).
- **Prisma (`pnpm.cmd exec prisma validate`, `pnpm.cmd exec prisma generate`, `pnpm.cmd exec prisma migrate status`):** Passed; schema valid and live PostgreSQL DB (`localhost:5432`, `bit_event_hub`) in sync with all 3 migrations.
- **Lint (`pnpm.cmd run lint`):** Passed (`0` errors, `0` warnings).
- **TypeScript (`pnpm.cmd run typecheck`):** Passed across `@bit-event-hub/shared`, `@bit-event-hub/api`, and `@bit-event-hub/web`.
- **Automated Tests (`pnpm.cmd run test`) — All 47 tests across 11 files passed (with mocked AI/OCR/HTTP providers; no paid AI calls):**
  - `@bit-event-hub/shared`: `1` file, `6/6` tests passed.
  - `@bit-event-hub/api`: `6` files, `32/32` tests passed (including `8/8` new tests in `src/__tests__/extraction.test.ts` covering 401/403 RBAC, email text extraction, prompt injection isolation, PDF extraction & corrupt/spoofed file rejection, poster OCR, URL extraction & SSRF/DNS-rebind/redirect blocks, CSV & XLSX row-error parsing, unconfigured/malformed AI + retry, duplicate warnings, discard, history filtering, and draft-only creation).
  - `@bit-event-hub/web`: `4` files, `9/9` tests passed (including `2/2` new tests in `src/__tests__/ExtractionAdmin.test.tsx` covering `MEMBER` nav hiding/route blocking and `ADMIN` extraction submission -> review -> history navigation).
- **Production Builds (`pnpm.cmd run build`):** Passed cleanly across `shared`, `api`, and `web` (`dist/assets/index-DFl_WsVa.js` built in 1.67s).
- **Live PostgreSQL API Smoke Probe:** Verified against `apps/api/dist/server.js` connected to PostgreSQL `bit_event_hub`:
  - `GET /api/v1/health` -> `200` (`database.status: "connected"`)
  - `GET /api/v1/admin/extractions/status` (unauthenticated) -> `401`
  - `POST /api/v1/auth/login` (`admin@example.edu`) -> `200`
  - `GET /api/v1/admin/extractions/status` (authenticated `ADMIN`) -> `200` (`aiConfigured: false`, `providerName: "unconfigured"`)
  - `GET /api/v1/admin/extractions` (authenticated `ADMIN`, live PostgreSQL query) -> `200` (`items: []`, `totalItems: 0`)

---

## 8. Known Limitations & Pending External Verification

- **External AI API & Live OCR Poster Execution:** Local `.env` defaults to `AI_PROVIDER=none` without an `AI_API_KEY`, so automated tests verified AI extraction, vision/OCR flow, and error recovery using deterministic mocks (`AiExtractionProvider`, `OcrProvider`, `UrlFetchDeps`). Configuring `AI_PROVIDER=gemini` or `AI_PROVIDER=openai` and a valid `AI_API_KEY` in backend `.env` enables live AI extraction immediately.
- **Scanned PDF Image Decoding:** `pdfParser.service.ts` performs text extraction directly for born-digital PDFs and falls back to OCR via `extractImages` on up to the first 3 pages for scanned PDFs; multi-page PDFs with non-standard compressed image streams that fail image decoding cannot be OCR'd automatically and report `SCANNED_PDF_NO_TEXT`.

---

## 9. Git Commits Created (Phase 3)

- `e2eb33c` — `feat(shared): add Phase 3 event extraction schemas and types`
- `e753a41` — `feat(db): add EventSource and EventExtraction Prisma models and migration`
- `eaecb9f` — `feat(api): implement admin-only Smart Event Extraction, SSRF guard, parsers, and draft APIs`
- `803ad2f` — `feat(web): implement admin Smart Event Extraction, review, and history UI`
- `f71a8d0` — `test(extraction): add Phase 3 extraction API and frontend authorization tests`
- Documentation commit added next for this completion report.
