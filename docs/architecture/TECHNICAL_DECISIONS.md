# Technical Decisions — BIT Event Hub

This document records the approved technology stack and key architectural decisions made in Phase 0, along with their rationale and trade-offs.

---

## TD-01: pnpm Monorepo with `apps/*` and `packages/*`

- **Decision:** Use a `pnpm` workspace (`pnpm@12.29.0`) separating `apps/web`, `apps/api`, `packages/shared`, and root `prisma/`.
- **Rationale:**
  - Enforces strict dependency isolation (preventing phantom imports across packages).
  - Enables atomic TypeScript contract changes across frontend and backend via `@bit-event-hub/shared`.
  - Uses fast content-addressable package storage and native parallel script execution without requiring additional build orchestrators like Turborepo in Phase 0.

## TD-02: TypeScript Strict Mode Everywhere (`~5.9.3` on Node 26)

- **Decision:** Enforce `"strict": true`, `"noUncheckedIndexedAccess": true`, and `"noImplicitOverride": true` in `tsconfig.base.json`. Pin TypeScript to `~5.9.3` rather than `7.0.x`.
- **Rationale:**
  - `typescript-eslint@8.75.0` declares peer compatibility `typescript >=4.8.4 <6.1.0`; pinning `~5.9.3` guarantees full compatibility across `tsc`, `eslint`, `prisma@7.10.1`, `vite@8`, and `vitest@5` with zero peer mismatches.
  - Strict index checks catch undefined array/record accesses at compile time.

## TD-03: React 19 + Vite 8 + Tailwind CSS v4 + TanStack Query + React Router

- **Decision:** Build the frontend as a React SPA using Vite (`@vitejs/plugin-react`), Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, and TanStack Query v5.
- **Rationale:**
  - Instant HMR and fast production bundling (`vite build`).
  - TanStack Query eliminates manual loading/caching boilerplate for REST calls.
  - Tailwind CSS v4 simplifies setup (single `@import 'tailwindcss';` without legacy `tailwind.config.js` boilerplate).

## TD-04: Node.js + Express 5 + Zod 4 REST API

- **Decision:** Use Express 5 (`express@^5.3.0`) with modular domain routing, ESM (`"type": "module"`, `NodeNext`), and Zod v4 validation.
- **Rationale:**
  - Express 5 natively forwards rejected promises from `async` route handlers to centralized error middleware, eliminating repetitive `try/catch` wrappers.
  - Zod serves both runtime request/env validation and static TypeScript type inference, shared directly via `@bit-event-hub/shared`.

## TD-05: PostgreSQL + Prisma 7 (`prisma-client` Generator)

- **Decision:** Standardize on PostgreSQL with Prisma ORM (`7.10.1`, avoiding `8.0.0-rc.*` prereleases) configured via `prisma.config.ts` and `provider = "prisma-client"` outputting to `apps/api/generated/prisma`.
- **Rationale:**
  - Pinning `7.10.1` avoids unstable release-candidate tooling while matching `@prisma/client@7.10.1` and `@prisma/adapter-pg@7.10.1`.
  - Explicit `output` in `prisma/schema.prisma` avoids pnpm strict `node_modules/.prisma` resolution pitfalls across workspace packages.
  - Business entities are intentionally omitted in Phase 0 so each feature phase designs only what it implements.

## TD-06: Vitest + Supertest + React Testing Library

- **Decision:** Standardize on Vitest (`5.1.2`) across all three workspace packages, paired with Supertest for HTTP integration tests in `apps/api` and React Testing Library + `jsdom` in `apps/web`.
- **Rationale:** Single fast TypeScript-native test runner across shared, backend, and frontend with unified assertions and minimal configuration.

## TD-07: ESLint 10 Flat Config + Prettier

- **Decision:** Centralize linting in root `eslint.config.mjs` (ESLint 10 + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` + `eslint-config-prettier`) and formatting in `.prettierrc.json`.
- **Rationale:** One consistent rule set across the entire monorepo prevents style drift and catches unused code or React hook bugs early.

## TD-08: Graceful Database-Absent Health Reporting in Phase 0

- **Decision:** `GET /api/v1/health` checks `DATABASE_URL` and reports `database.status` as `not_configured`, `connected`, or `unreachable` without crashing API startup when PostgreSQL is absent locally.
- **Rationale:** Allows Phase 0 foundation verification (API startup, CORS, frontend-to-API health check) to remain honest and reproducible even before PostgreSQL is provisioned, while preparing readiness telemetry for later phases.
