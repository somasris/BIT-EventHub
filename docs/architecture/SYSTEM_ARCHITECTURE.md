# System Architecture — BIT Event Hub

## 1. Architectural Style

BIT Event Hub uses a **modular monolith backend** paired with a **single-page React frontend** inside a **pnpm TypeScript monorepo**. This balances clear separation of concerns, strict type sharing, simple local development, and straightforward production deployment without premature microservices overhead.

```text
+-----------------------+          HTTPS / REST (JSON)          +----------------------------+
|   apps/web (React)    | <-----------------------------------> |  apps/api (Express 5)      |
|  Vite + Tailwind CSS  |                                       |  Modular Domain Services   |
|  Router + React Query |                                       |  Zod Validation + Auth     |
+-----------+-----------+                                       +-------------+--------------+
            |                                                                 |
            | imports schemas/types/constants                                 | Prisma ORM
            v                                                                 v
+-----------------------+                                       +----------------------------+
|   packages/shared     |                                       |   PostgreSQL Database      |
| Zod Schemas & Types   |                                       |   (prisma/schema.prisma)   |
+-----------------------+                                       +-------------+--------------+
                                                                              |
                                               +------------------------------+------------------------------+
                                               |                                                             |
                                               v                                                             v
                                 +---------------------------+                                 +---------------------------+
                                 |  Object Storage (Post-0)  |                                 |  AI Extraction Adapter    |
                                 |  Posters, PDFs, CSVs      |                                 |  (Phase 4+ Isolated Svc)  |
                                 +---------------------------+                                 +---------------------------+
```

## 2. Frontend Architecture (`apps/web`)

- **Framework & Build:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4.
- **Routing:** `react-router-dom` with layout-based route grouping (`RootLayout` for public shell; future `MemberLayout` and `AdminLayout` with route guards).
- **Server State:** TanStack Query (`@tanstack/react-query`) manages API caching, background refetches, loading/error states, and optimistic updates where appropriate.
- **Layering:**
  - `pages/`: Route-level entry views.
  - `features/`: Domain-focused hooks, components, and query definitions (e.g., `features/health/`).
  - `components/`: Reusable, stateless or UI-focused building blocks.
  - `layouts/`: Page shells and navigation wrappers.
  - `services/`: Typed HTTP client (`apiClient.ts`) and validated public environment access (`env.ts`).
  - `hooks/`: Cross-cutting React hooks.
  - `routes/` & `styles/`: Central route table and Tailwind stylesheet.

## 3. Backend Architecture (`apps/api`)

- **Runtime & Framework:** Node.js + Express 5 + TypeScript (`NodeNext` ESM).
- **Module Organization:** Domain modules live under `apps/api/src/modules/<domain>/`, each structured cleanly into:
  - `*.routes.ts`: Express router binding HTTP paths, auth/role middleware, and validation.
  - `*.controller.ts`: Request parsing, calling services, formatting responses via `apiResponse.ts`.
  - `*.service.ts`: Business rules, Prisma queries, and domain invariants (introduced per feature phase).
- **Cross-Cutting Layers:**
  - `config/`: Zod-validated environment configuration (`env.ts`) — fails fast on invalid startup config.
  - `middleware/`: Security headers (`helmet`), CORS, request logging, centralized error handling (`errorHandler.ts`), and future auth/RBAC/rate-limiting guards.
  - `services/`: Shared infrastructure adapters (database health/client, future storage and AI adapters).
  - `utils/`: Standardized response envelopes and helper utilities.

## 4. Shared Package Responsibilities (`packages/shared`)

`@bit-event-hub/shared` is the single source of truth for contracts shared between `apps/web` and `apps/api`:

- **Schemas (`src/schemas/`):** Zod schemas for API envelopes, pagination, health payloads, and future request/response DTOs.
- **Types (`src/types/`):** TypeScript types inferred from Zod schemas (`z.infer`) and shared domain unions.
- **Constants (`src/constants/`):** Role names, account statuses, event lifecycle states, API base path, and pagination bounds.

**Boundary Rule:** `packages/shared` must remain 100% environment-agnostic (no Node-only `fs`/`crypto` imports, no browser `window` imports, and zero secrets).

## 5. Database Architecture (`prisma/` + PostgreSQL)

- **Engine:** PostgreSQL accessed via Prisma ORM (`prisma` + `@prisma/adapter-pg` / `pg`).
- **Schema Governance:** `prisma/schema.prisma` and `prisma/migrations/` live at the workspace root so migrations are tracked centrally.
- **Phase 0 State:** Only the generator (`prisma-client` outputting to `apps/api/generated/prisma`) and PostgreSQL datasource are configured. Business tables are deferred to Phases 1–9.

## 6. Authentication Architecture Overview (Planned: Phase 1)

- **Mechanism:** Short-lived JWT access tokens + rotated HTTP-only, `Secure`, `SameSite=Lax` refresh cookies (or opaque server-backed refresh sessions stored hashed in PostgreSQL).
- **Password Hashing:** `argon2id` (or `bcrypt` with cost >= 12) for salted one-way hashing; never stored or logged in plaintext.
- **Approval Gate:** Self-registered accounts start as `PENDING_APPROVAL` and cannot obtain member sessions until an admin transitions them to `ACTIVE`.
- **RBAC Enforcement:** Route-level middleware verifies both authentication and role (`MEMBER`, `ADMIN`) plus account status (`ACTIVE`).

## 7. AI Extraction Service Integration Approach (Planned: Phase 4)

- **Adapter Pattern:** Backend defines an `ExtractionProvider` interface in `apps/api/src/services/` so LLM/OCR providers are swappable without altering domain logic.
- **Asynchronous / Safe Pipeline:**
  1. Admin or system submits raw source (email text, extracted PDF text, poster image, fetched URL metadata, or CSV row).
  2. Extraction adapter calls the AI provider strictly from the backend (API keys never reach the browser) and validates output against a strict Zod event-draft schema.
  3. Extracted fields, confidence notes, and source references are saved as an unverified draft (`PENDING_REVIEW`).
  4. **Mandatory Human-in-the-Loop:** No AI-extracted event is ever auto-published; an admin must inspect, edit if needed, and explicitly approve publication.

## 8. File Storage Integration Approach (Planned: Phase 4)

- **Storage Abstraction:** A `StorageService` interface abstracts file persistence behind signed/controlled access.
- **Development vs Production:** Local disk storage (outside `apps/web` public static root, e.g., an isolated uploads directory with randomized filenames) for local dev; S3-compatible object storage (e.g., AWS S3, Cloudflare R2, or GCS) for production.
- **Validation:** Strict MIME sniffing (magic bytes), extension allowlists (`pdf`, `png`, `jpg`, `webp`, `csv`, `xlsx`), and size limits enforced before persistence.

## 9. Deployment Architecture Overview (Target Production Topology)

- **Frontend (`apps/web`):** Static production bundle (`vite build`) served via CDN / static hosting (e.g., Vercel, Cloudflare Pages, or Nginx) over HTTPS.
- **Backend (`apps/api`):** Containerized Node.js service (`node dist/server.js`) deployed on a managed container platform (e.g., Cloud Run, Railway, Render, or Dockerized VM) behind TLS termination.
- **Database:** Managed PostgreSQL instance with automated daily backups, SSL-enforced connections, and `prisma migrate deploy` executed during release pipelines.
- **Observability:** Structured JSON logs, `/api/v1/health` readiness/liveness probes, and environment-isolated secrets injected via platform secret managers.
