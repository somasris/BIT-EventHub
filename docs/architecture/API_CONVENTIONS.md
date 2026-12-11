# API Conventions — BIT Event Hub

All backend REST endpoints follow consistent versioning, naming, payload envelopes, validation, error reporting, and authorization rules.

---

## 1. Versioning & Base Path

- All REST endpoints are prefixed with `/api/v1` (configured via `API_PREFIX`, defaulting to `/api/v1`).
- Breaking changes to response contracts or semantics require introducing `/api/v2` while supporting a documented deprecation window for `/api/v1`.
- Non-breaking additive fields may be added to `/api/v1` responses without bumping the version.

---

## 2. Route Naming Conventions

- Use lowercase `kebab-case` plural resource nouns:
  - `/api/v1/health`
  - `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/refresh`, `/api/v1/auth/logout`
  - `/api/v1/members`, `/api/v1/members/:id/approve`
  - `/api/v1/events`, `/api/v1/events/:slug`
  - `/api/v1/submissions`, `/api/v1/ingestion/sources`
- Avoid verbs in collection paths; use sub-resource action endpoints (`POST /events/:id/publish`, `POST /members/:id/approve`) only for explicit state transitions.
- Use standard HTTP methods:
  - `GET`: Safe, idempotent reads.
  - `POST`: Resource creation or state-transition commands.
  - `PATCH`: Partial updates.
  - `DELETE`: Resource removal / soft-delete trigger.

---

## 3. Standard Response Format

### Success Envelope

Every successful JSON response returns:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "timestamp": "2026-12-11T09:00:00.000Z",
    "requestId": "optional-correlation-id"
  }
}
```

Paginated list endpoints return `{ items: [...], pagination: { page, pageSize, totalItems, totalPages } }` inside `data` (or `pagination` inside `meta` consistently per endpoint contract validated by `@bit-event-hub/shared`).

### Error Envelope

Every error response (`4xx` / `5xx`) returns:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable summary of the error.",
    "details": [
      {
        "field": "email",
        "message": "Invalid email address",
        "code": "invalid_format"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-11T09:00:00.000Z"
  }
}
```

### Standard HTTP Status Codes

- `200 OK`: Successful read, update, or health response.
- `201 Created`: Resource created.
- `204 No Content`: Successful action with no body (optional; JSON envelope preferred for consistency).
- `400 Bad Request`: Validation or malformed request error (`VALIDATION_ERROR`).
- `401 Unauthorized`: Missing, expired, or invalid authentication credentials (`UNAUTHORIZED`).
- `403 Forbidden`: Authenticated user lacks required role or `ACTIVE` status (`FORBIDDEN`).
- `404 Not Found`: Resource or route does not exist (`NOT_FOUND`, `ROUTE_NOT_FOUND`).
- `409 Conflict`: Uniqueness or invalid state-transition conflict (`CONFLICT`).
- `429 Too Many Requests`: Rate limit exceeded (`RATE_LIMITED`).
- `500 Internal Server Error`: Unexpected failure without leaking stack traces in production (`INTERNAL_SERVER_ERROR`).

---

## 4. Request Validation

- All `body`, `query`, and `params` inputs are validated with **Zod** schemas from `@bit-event-hub/shared` (or module-specific schemas) before reaching service logic.
- Unknown fields should be stripped or rejected (`z.strictObject` for sensitive admin/auth mutations).
- Express 5 async errors and `ZodError` instances flow automatically to the centralized `errorHandler` middleware.

---

## 5. Authentication & Authorization Expectations (Phases 1+)

- **Public Routes:** Explicitly read-only and scoped strictly to `PUBLISHED` events and `/api/v1/health`.
- **Member Routes:** Require valid access token + `accountStatus === 'ACTIVE'`.
- **Admin Routes:** Require valid access token + `role === 'ADMIN'` + `accountStatus === 'ACTIVE'`.
- Authorization checks occur server-side on every protected endpoint; never trust client-supplied role/status fields.

---

## 6. Pagination Conventions

- Query parameters:
  - `page` (positive integer, default `1`).
  - `pageSize` (positive integer, default `20`, hard cap `100`).
  - `sortBy` and `sortOrder` (`asc` | `desc`) validated against an explicit allowlist per resource.
- Response metadata:
  - `page`, `pageSize`, `totalItems`, `totalPages`.
- Defined once via `paginationQuerySchema` and `paginationMetaSchema` in `@bit-event-hub/shared`.
