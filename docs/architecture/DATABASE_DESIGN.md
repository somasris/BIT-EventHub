# Conceptual Database Design — BIT Event Hub

> **Phase 0 Scope Note:** This document defines the **conceptual** entity-relationship blueprint across future phases. In accordance with Phase 0 rules, **no business tables are implemented in `prisma/schema.prisma` yet**; concrete Prisma models and migrations will be introduced incrementally in Phases 1–9.

---

## 1. Conceptual Entity-Relationship Overview

```text
+---------------+       1:N       +--------------------+
|     User      | --------------> |   RefreshSession   |
+---------------+                 +--------------------+
   |    |    |
   |    |    +------- 1:N -------> +--------------------+
   |    |                          |   EventSubmission  |
   |    |                          +--------------------+
   |    |                                    | (promotes to)
   |    +------- M:N (SavedEvent)            v
   |    +------- M:N (Participation) ---> +--------+       1:N       +-------------------+
   |                                      | Event  | <-------------- |  IngestionSource  |
   |                                      +--------+                 +-------------------+
   |                                         |  ^                             |
   |                                         |  | 1:N                         | 1:N
   |                                         |  +-------------+               v
   |                                         v                |      +-------------------+
   |                                  +-------------+         |      |   ExtractionJob   |
   |                                  |    Team     |         |      +-------------------+
   |                                  +-------------+         |
   |                                         | 1:N            |
   |                                         v                |
   |                                  +-------------+         |
   +--------------------------------> | TeamMember  |         |
   |                                  +-------------+         |
   |                                                          |
   +------- 1:N --------------------> +--------------------+ -+
   |                                  |  Achievement / Exp |
   |                                  +--------------------+
   |
   +------- 1:N --------------------> +--------------------+
                                      |      AuditLog      |
                                      +--------------------+
```

---

## 2. Planned Core Entities by Phase

### Phase 1: Identity & Access Management

- **`User`**
  - Attributes: `id` (UUID), `email` (unique), `passwordHash`, `fullName`, `department`, `graduationYear`, `role` (`MEMBER` | `ADMIN`), `accountStatus` (`PENDING_APPROVAL` | `ACTIVE` | `SUSPENDED` | `REJECTED`), `createdVia` (`SELF_REGISTERED` | `ADMIN_CREATED`), `approvedById`, `approvedAt`, `createdAt`, `updatedAt`.
  - Relationships: Self-referential approval link; owns sessions, saved events, participations, submissions, and audit records.
- **`RefreshSession`**
  - Attributes: `id`, `userId`, `tokenHash`, `userAgent`, `ipAddress`, `expiresAt`, `revokedAt`, `createdAt`.
  - Purpose: Supports secure refresh-token rotation and immediate session revocation.

### Phase 2: Events & Discovery

- **`Event`**
  - Attributes: `id`, `slug` (unique), `title`, `summary`, `description`, `category` (hackathon, workshop, contest, seminar, etc.), `mode` (`ONLINE` | `OFFLINE` | `HYBRID`), `venue`, `organizerName`, `officialUrl`, `registrationDeadline`, `startsAt`, `endsAt`, `eligibility`, `status` (`DRAFT` | `PENDING_REVIEW` | `PUBLISHED` | `ARCHIVED`), `posterAssetId`, `createdById`, `publishedById`, `publishedAt`, `createdAt`, `updatedAt`.
- **`Tag` / `EventTag`**
  - Many-to-many normalized tags (e.g., `AI/ML`, `Web`, `Cybersecurity`, `IEEE`) for fast filtering.

### Phase 3: Member Engagement & Submissions

- **`SavedEvent`** (composite key `userId + eventId`)
  - Tracks bookmarked events per member.
- **`EventParticipation`** (composite key `userId + eventId`)
  - Tracks member state (`INTERESTED` | `REGISTERED` | `ATTENDED`), notes, and timestamps.
- **`EventSubmission`**
  - Attributes: `id`, `submittedById`, `rawTitle`, `rawDescription`, `sourceUrl`, `notes`, `status` (`SUBMITTED` | `UNDER_REVIEW` | `APPROVED` | `REJECTED`), `reviewerNotes`, `linkedEventId`, `createdAt`.

### Phase 4: Multi-Source Ingestion & AI Extraction

- **`IngestionSource`**
  - Attributes: `id`, `channel` (`EMAIL_TEXT` | `PDF_UPLOAD` | `IMAGE_POSTER` | `URL` | `CSV_IMPORT` | `MEMBER_SUBMISSION`), `rawContent`, `storageKey`, `originalFilename`, `mimeType`, `sourceUrl`, `uploadedById`, `createdAt`.
- **`ExtractionJob`**
  - Attributes: `id`, `ingestionSourceId`, `providerName`, `status` (`QUEUED` | `PROCESSING` | `COMPLETED` | `FAILED`), `extractedPayloadJson`, `confidenceScore`, `errorMessage`, `reviewedById`, `reviewedAt`, `resultingEventId`, `createdAt`.
  - Invariant: `resultingEventId` starts in `PENDING_REVIEW` and requires explicit admin transition to `PUBLISHED`.

### Phase 6: Notifications (Post-MVP)

- **`Notification`**
  - Attributes: `id`, `userId`, `type`, `title`, `body`, `linkUrl`, `readAt`, `createdAt`.

### Phase 7: Team Formation (Post-MVP)

- **`Team`** & **`TeamMember`**
  - `Team` links to `Event` and `leaderId`; `TeamMember` tracks role, status (`PENDING` | `ACCEPTED` | `LEFT`), and skills.

### Phase 8: Achievements & Experience Repository (Post-MVP)

- **`Achievement`**
  - Links `User`, optional `Event`, placement/award title, proof attachment reference, and verification status.
- **`ExperienceNote`**
  - Member-authored preparation tips, interview/hackathon takeaways, and ratings linked to `Event`.

### Cross-Cutting Governance (Phases 1+)

- **`AuditLog`**
  - Append-only record of sensitive actions: `id`, `actorId`, `action`, `targetType`, `targetId`, `metadataJson`, `ipAddress`, `createdAt`.

---

## 3. Indexing & Integrity Principles

- Unique indexes on `User.email`, `Event.slug`, and composite join keys (`SavedEvent`, `EventParticipation`).
- Composite indexes on `Event(status, startsAt)` and `Event(status, registrationDeadline)` to keep public discovery queries fast.
- Foreign keys use explicit `ON DELETE` policies (`RESTRICT` or `SET NULL` for audit/provenance integrity; `CASCADE` only for owned child records like sessions/bookmarks).
