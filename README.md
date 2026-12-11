# BIT Event Hub

**BIT Event Hub** is a public-facing technical event discovery platform with an approval-gated private member portal and an admin-controlled, AI-assisted event publishing system.

> **Current Status:** **Phase 0 (Project Foundation and Architecture Setup)** complete. Application features begin in Phase 1.

---

## Repository Structure

```text
bit-event-hub/
├── apps/
│   ├── web/                # React 19 + TypeScript + Vite + Tailwind CSS v4 frontend
│   └── api/                # Node.js + Express 5 + TypeScript REST API
├── packages/
│   └── shared/             # Shared Zod schemas, TypeScript types, and constants
├── prisma/
│   ├── schema.prisma       # Initial PostgreSQL Prisma schema (Phase 0 shell)
│   └── migrations/         # Prisma migration history directory
├── docs/
│   ├── architecture/       # System architecture, ADRs, DB design, API conventions
│   ├── requirements/       # Project overview, feature catalog, security requirements
│   ├── roadmap/            # Phases 0–10 development roadmap
│   └── module-reports/     # Phase completion reports
├── .env.example            # Environment variable template (no real credentials)
├── eslint.config.mjs       # Workspace ESLint flat configuration
├── package.json            # Root scripts and dev tooling
├── pnpm-workspace.yaml     # pnpm workspace definition
└── prisma.config.ts        # Prisma 7 configuration
```

---

## Prerequisites

- **Node.js** `>= 22.0.0` (verified on `v26.15.0`)
- **pnpm** `>= 10.0.0` (verified on `12.29.0`)
- **PostgreSQL** `15+` (optional for Phase 0; required from Phase 1 onward)

---

## Quick Start

1. **Install dependencies:**

   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and update values for your local environment:

   ```bash
   cp .env.example .env
   ```

3. **Generate Prisma client:**

   ```bash
   pnpm run db:generate
   ```

4. **Start development servers (API + Web):**
   ```bash
   pnpm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/v1/health`

---

## Available Workspace Scripts

| Command                 | Description                                                   |
| :---------------------- | :------------------------------------------------------------ |
| `pnpm run dev`          | Build `shared` and run `shared`, `api`, and `web` in parallel |
| `pnpm run dev:api`      | Start the Express API server in watch mode                    |
| `pnpm run dev:web`      | Start the Vite React dev server                               |
| `pnpm run build`        | Build `shared`, `api`, and `web` for production               |
| `pnpm run typecheck`    | Run TypeScript strict type checking across all packages       |
| `pnpm run lint`         | Run ESLint across the workspace                               |
| `pnpm run format:check` | Check Prettier formatting across the workspace                |
| `pnpm run test`         | Run Vitest suites across `shared`, `api`, and `web`           |
| `pnpm run db:validate`  | Validate `prisma/schema.prisma`                               |
| `pnpm run db:generate`  | Generate the Prisma client                                    |

---

## Documentation

See [docs/README.md](./docs/README.md) for the complete architecture, requirements, security, and roadmap documentation index.
