import crypto from 'node:crypto';
import type {
  AccountCreationMethod,
  AccountStatus,
  Achievement,
  AchievementCategory,
  AchievementLevel,
  AuditLog,
  AuthSession,
  ContentVisibility,
  DeadlineReminderLog,
  DifficultyLevel,
  Event,
  EventCategory,
  EventExtraction,
  EventMode,
  EventRound,
  EventSource,
  EventStatus,
  EventSuggestion,
  EventSuggestionStatus,
  Experience,
  ExperienceImage,
  ExperienceModerationStatus,
  ExperienceStatus,
  ExtractionSourceType,
  ExtractionStatus,
  MemberProfile,
  Notification,
  NotificationType,
  Participation,
  ParticipationStatus,
  ParticipationType,
  PasswordResetToken,
  Prisma,
  SavedEvent,
  SchedulerLock,
  Team,
  TeamJoinRequest,
  TeamJoinRequestStatus,
  TeamMember,
  TeamMemberRole,
  TeamStatus,
  UploadedAsset,
  UploadedAssetPurpose,
  User,
  UserRole,
} from '../../generated/prisma/client.js';
import type { AppDbClient } from '../../services/prisma.service.js';

interface StoreState {
  users: User[];
  profiles: MemberProfile[];
  sessions: AuthSession[];
  resetTokens: PasswordResetToken[];
  auditLogs: AuditLog[];
  categories: EventCategory[];
  events: Event[];
  eventRounds: EventRound[];
  sources: EventSource[];
  extractions: EventExtraction[];
  savedEvents: SavedEvent[];
  suggestions: EventSuggestion[];
  notifications: Notification[];
  deadlineReminderLogs: DeadlineReminderLog[];
  schedulerLocks: SchedulerLock[];
  teams: Team[];
  teamMembers: TeamMember[];
  teamJoinRequests: TeamJoinRequest[];
  participations: Participation[];
  uploadedAssets: UploadedAsset[];
  achievements: Achievement[];
  experiences: Experience[];
  experienceImages: ExperienceImage[];
}

function groupByRows<T extends Record<string, unknown>>(rows: T[], by: string[]) {
  const map = new Map<string, Record<string, unknown> & { _count: { _all: number } }>();
  for (const row of rows) {
    const keyParts = by.map((f) => String(row[f] ?? '__null__'));
    const key = keyParts.join('::');
    let entry = map.get(key);
    if (!entry) {
      entry = { _count: { _all: 0 } };
      for (const f of by) {
        entry[f] = row[f] ?? null;
      }
      map.set(key, entry);
    }
    entry._count._all += 1;
  }
  return [...map.values()];
}

function cloneState(state: StoreState): StoreState {
  return structuredClone(state);
}

function matchesWhereUser(user: User, where: Record<string, unknown> | undefined): boolean {
  if (!where) return true;

  if (typeof where.id === 'string' && user.id !== where.id) return false;
  if (typeof where.id === 'object' && where.id !== null) {
    const idFilter = where.id as { not?: string; in?: string[] };
    if (idFilter.not !== undefined && user.id === idFilter.not) return false;
    if (Array.isArray(idFilter.in) && !idFilter.in.includes(user.id)) return false;
  }
  if (typeof where.email === 'string' && user.email !== where.email) return false;
  if (typeof where.status === 'string' && user.status !== where.status) return false;
  if (typeof where.role === 'string' && user.role !== where.role) return false;
  if ('createdAt' in where && !matchesDateFilter(user.createdAt, where.createdAt)) return false;

  if (Array.isArray(where.OR)) {
    const matched = where.OR.some((clause: Record<string, unknown>) => {
      if (clause.name && typeof clause.name === 'object') {
        const contains = String(
          (clause.name as { contains?: string }).contains ?? '',
        ).toLowerCase();
        if (user.name.toLowerCase().includes(contains)) return true;
      }
      if (clause.email && typeof clause.email === 'object') {
        const contains = String(
          (clause.email as { contains?: string }).contains ?? '',
        ).toLowerCase();
        if (user.email.toLowerCase().includes(contains)) return true;
      }
      return false;
    });
    if (!matched) return false;
  }

  return true;
}

function matchesDateFilter(val: Date | null, filter: unknown): boolean {
  if (filter === null) return val === null;
  if (filter instanceof Date) return val?.getTime() === filter.getTime();
  if (typeof filter === 'object' && filter !== null) {
    const f = filter as { gte?: Date; lte?: Date };
    if (!val) return false;
    if (f.gte && val < f.gte) return false;
    if (f.lte && val > f.lte) return false;
    return true;
  }
  return true;
}

function matchesWhereEvent(
  event: Event,
  where: Record<string, unknown> | undefined,
  categories: EventCategory[],
): boolean {
  if (!where) return true;

  if (Array.isArray(where.AND)) {
    const allMatch = where.AND.every((sub: Record<string, unknown>) =>
      matchesWhereEvent(event, sub, categories),
    );
    if (!allMatch) return false;
  }

  if (Array.isArray(where.OR)) {
    const anyMatch = where.OR.some((sub: Record<string, unknown>) =>
      matchesWhereEvent(event, sub, categories),
    );
    if (!anyMatch) return false;
  }

  if (typeof where.id === 'string' && event.id !== where.id) return false;
  if (typeof where.slug === 'string' && event.slug !== where.slug) return false;
  if (typeof where.status === 'string' && event.status !== where.status) return false;
  if (typeof where.categoryId === 'string' && event.categoryId !== where.categoryId) return false;
  if (typeof where.mode === 'string' && event.mode !== where.mode) return false;
  if (
    typeof where.difficultyLevel === 'string' &&
    event.difficultyLevel !== where.difficultyLevel
  ) {
    return false;
  }
  if (
    typeof where.participationType === 'string' &&
    event.participationType !== where.participationType
  ) {
    return false;
  }
  if (typeof where.featured === 'boolean' && event.featured !== where.featured) return false;

  if (where.category && typeof where.category === 'object') {
    const catWhere = where.category as { slug?: string };
    const cat = categories.find((c) => c.id === event.categoryId);
    if (catWhere.slug && cat?.slug !== catWhere.slug) return false;
  }

  for (const field of ['title', 'organiser', 'shortDescription', 'slug'] as const) {
    const cond = where[field];
    if (cond && typeof cond === 'object' && 'contains' in cond) {
      const needle = String((cond as { contains: string }).contains).toLowerCase();
      if (!event[field].toLowerCase().includes(needle)) return false;
    }
  }

  if (where.eligibleYears && typeof where.eligibleYears === 'object') {
    const yf = where.eligibleYears as { has?: number; isEmpty?: boolean };
    if (yf.has !== undefined && !event.eligibleYears.includes(yf.has)) return false;
    if (yf.isEmpty === true && event.eligibleYears.length !== 0) return false;
  }

  for (const dateField of [
    'registrationDeadline',
    'eventStartDate',
    'eventEndDate',
    'submissionDeadline',
    'publishedAt',
    'createdAt',
  ] as const) {
    if (dateField in where) {
      if (!matchesDateFilter(event[dateField], where[dateField])) return false;
    }
  }

  return true;
}

function compareEvents(
  a: Event,
  b: Event,
  orderByList: Record<string, unknown>[] | undefined,
): number {
  if (!orderByList || orderByList.length === 0) {
    return b.createdAt.getTime() - a.createdAt.getTime();
  }

  for (const spec of orderByList) {
    for (const [field, rule] of Object.entries(spec)) {
      const sort =
        typeof rule === 'string'
          ? (rule as 'asc' | 'desc')
          : ((rule as { sort: 'asc' | 'desc'; nulls?: 'first' | 'last' }).sort ?? 'asc');
      const nulls =
        typeof rule === 'object' && rule !== null
          ? (rule as { nulls?: 'first' | 'last' }).nulls
          : undefined;

      const valA = a[field as keyof Event];
      const valB = b[field as keyof Event];

      if (valA === null && valB === null) continue;
      if (valA === null) return nulls === 'last' ? 1 : -1;
      if (valB === null) return nulls === 'last' ? -1 : 1;

      if (valA instanceof Date && valB instanceof Date) {
        const diff = valA.getTime() - valB.getTime();
        if (diff !== 0) return sort === 'asc' ? diff : -diff;
      } else if (typeof valA === 'string' && typeof valB === 'string') {
        const diff = valA.localeCompare(valB);
        if (diff !== 0) return sort === 'asc' ? diff : -diff;
      }
    }
  }

  return 0;
}

export function createInMemoryDb(): AppDbClient & { _state: StoreState } {
  let state: StoreState = {
    users: [],
    profiles: [],
    sessions: [],
    resetTokens: [],
    auditLogs: [],
    categories: [],
    events: [],
    eventRounds: [],
    sources: [],
    extractions: [],
    savedEvents: [],
    suggestions: [],
    notifications: [],
    deadlineReminderLogs: [],
    schedulerLocks: [],
    teams: [],
    teamMembers: [],
    teamJoinRequests: [],
    participations: [],
    uploadedAssets: [],
    achievements: [],
    experiences: [],
    experienceImages: [],
  };

  function buildDelegates(getState: () => StoreState) {
    const hydrateUser = (user: User) => ({
      ...user,
      profile: getState().profiles.find((p) => p.userId === user.id) ?? null,
    });

    const hydrateEvent = (event: Event) => {
      const current = getState();
      const category = current.categories.find((c) => c.id === event.categoryId)!;
      const creator = event.createdById
        ? current.users.find((u) => u.id === event.createdById)
        : undefined;
      const rounds = current.eventRounds
        .filter((r) => r.eventId === event.id)
        .slice()
        .sort((a, b) => a.roundOrder - b.roundOrder)
        .map((r) => ({ ...r }));
      return {
        ...event,
        category: { ...category },
        createdBy: creator ? { id: creator.id, name: creator.name } : null,
        rounds,
      };
    };

    const hydrateExtraction = (extraction: EventExtraction) => {
      const current = getState();
      const source = current.sources.find((s) => s.id === extraction.sourceId)!;
      const draftEvent = extraction.draftEventId
        ? current.events.find((e) => e.id === extraction.draftEventId)
        : undefined;
      return {
        ...extraction,
        source: { ...source },
        draftEvent: draftEvent
          ? {
              id: draftEvent.id,
              title: draftEvent.title,
              slug: draftEvent.slug,
              status: draftEvent.status,
            }
          : null,
      };
    };

    const hydrateSavedEvent = (saved: SavedEvent) => {
      const current = getState();
      const event = current.events.find((e) => e.id === saved.eventId)!;
      return {
        ...saved,
        event: hydrateEvent(event),
      };
    };

    const hydrateSuggestion = (suggestion: EventSuggestion) => {
      const current = getState();
      const submitter = current.users.find((u) => u.id === suggestion.submittedById)!;
      const reviewer = suggestion.reviewedById
        ? current.users.find((u) => u.id === suggestion.reviewedById)
        : undefined;
      const category = suggestion.categoryId
        ? current.categories.find((c) => c.id === suggestion.categoryId)
        : undefined;
      const approvedEvent = suggestion.approvedEventId
        ? current.events.find((e) => e.id === suggestion.approvedEventId)
        : undefined;

      return {
        ...suggestion,
        submittedBy: {
          id: submitter.id,
          name: submitter.name,
          email: submitter.email,
        },
        reviewedBy: reviewer ? { id: reviewer.id, name: reviewer.name } : null,
        category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
        approvedEvent: approvedEvent
          ? {
              id: approvedEvent.id,
              title: approvedEvent.title,
              slug: approvedEvent.slug,
              status: approvedEvent.status,
            }
          : null,
      };
    };

    const matchesWhereSuggestion = (
      suggestion: EventSuggestion,
      where: Record<string, unknown> | undefined,
    ): boolean => {
      if (!where) return true;
      const current = getState();
      if (typeof where.id === 'string' && suggestion.id !== where.id) return false;
      if (
        typeof where.submittedById === 'string' &&
        suggestion.submittedById !== where.submittedById
      ) {
        return false;
      }
      if (typeof where.status === 'string' && suggestion.status !== where.status) return false;
      if ('createdAt' in where && !matchesDateFilter(suggestion.createdAt, where.createdAt)) {
        return false;
      }

      if (Array.isArray(where.OR)) {
        const submitter = current.users.find((u) => u.id === suggestion.submittedById);
        const matched = where.OR.some((clause: Record<string, unknown>) => {
          if (clause.title && typeof clause.title === 'object') {
            const needle = String((clause.title as { contains: string }).contains).toLowerCase();
            if (suggestion.title.toLowerCase().includes(needle)) return true;
          }
          if (clause.organiser && typeof clause.organiser === 'object') {
            const needle = String(
              (clause.organiser as { contains: string }).contains,
            ).toLowerCase();
            if ((suggestion.organiser ?? '').toLowerCase().includes(needle)) return true;
          }
          if (clause.submittedBy && typeof clause.submittedBy === 'object' && submitter) {
            const sub = clause.submittedBy as {
              name?: { contains: string };
              email?: { contains: string };
            };
            if (
              sub.name?.contains &&
              submitter.name.toLowerCase().includes(sub.name.contains.toLowerCase())
            ) {
              return true;
            }
            if (
              sub.email?.contains &&
              submitter.email.toLowerCase().includes(sub.email.contains.toLowerCase())
            ) {
              return true;
            }
          }
          return false;
        });
        if (!matched) return false;
      }
      return true;
    };

    const matchesWhereExtraction = (
      extraction: EventExtraction,
      where: Record<string, unknown> | undefined,
    ): boolean => {
      if (!where) return true;
      const current = getState();
      const source = current.sources.find((s) => s.id === extraction.sourceId);

      if (typeof where.status === 'string' && extraction.status !== where.status) {
        return false;
      }

      if (where.source && typeof where.source === 'object') {
        const sw = where.source as Record<string, unknown>;
        if (!source) return false;
        if (typeof sw.sourceType === 'string' && source.sourceType !== sw.sourceType) {
          return false;
        }
        for (const field of ['originalFilename', 'submittedUrl', 'sourceLabel'] as const) {
          const cond = sw[field];
          if (cond && typeof cond === 'object' && 'contains' in cond) {
            const needle = String((cond as { contains: string }).contains).toLowerCase();
            const val = source[field];
            if (!val || !val.toLowerCase().includes(needle)) return false;
          }
        }
      }

      if (Array.isArray(where.OR)) {
        const matched = where.OR.some((sub: Record<string, unknown>) =>
          matchesWhereExtraction(extraction, sub),
        );
        if (!matched) return false;
      }

      return true;
    };

    return {
      user: {
        findUnique: async (args: {
          where: { id?: string; email?: string };
          include?: { profile?: boolean };
        }) => {
          const current = getState();
          const found = current.users.find((u) =>
            args.where.id ? u.id === args.where.id : u.email === args.where.email,
          );
          if (!found) return null;
          return args.include?.profile ? hydrateUser(found) : { ...found };
        },
        findMany: async (args?: {
          where?: Record<string, unknown>;
          include?: { profile?: boolean };
          orderBy?: { createdAt?: 'asc' | 'desc' };
          skip?: number;
          take?: number;
        }) => {
          const current = getState();
          let list = current.users.filter((u) => matchesWhereUser(u, args?.where));
          if (args?.orderBy?.createdAt === 'desc') {
            list = [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          }
          const skip = args?.skip ?? 0;
          const take = args?.take ?? list.length;
          const sliced = list.slice(skip, skip + take);
          return sliced.map((u) => (args?.include?.profile ? hydrateUser(u) : { ...u }));
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          return getState().users.filter((u) => matchesWhereUser(u, args?.where)).length;
        },
        create: async (args: {
          data: {
            name: string;
            email: string;
            passwordHash: string;
            role?: UserRole;
            status?: AccountStatus;
            createdVia?: AccountCreationMethod;
            mustChangePassword?: boolean;
            approvedById?: string | null;
            approvedAt?: Date | null;
            profile?: {
              create: {
                department: string;
                yearOfStudy: number;
                bio?: string | null;
                skills?: string[];
                interests?: string[];
              };
            };
          };
          include?: { profile?: boolean };
        }) => {
          const current = getState();
          if (current.users.some((u) => u.email === args.data.email)) {
            throw new Error('Unique constraint failed on User.email');
          }
          const now = new Date();
          const user: User = {
            id: crypto.randomUUID(),
            name: args.data.name,
            email: args.data.email,
            passwordHash: args.data.passwordHash,
            role: args.data.role ?? 'MEMBER',
            status: args.data.status ?? 'PENDING_APPROVAL',
            createdVia: args.data.createdVia ?? 'SELF_REGISTERED',
            mustChangePassword: args.data.mustChangePassword ?? false,
            approvedById: args.data.approvedById ?? null,
            approvedAt: args.data.approvedAt ?? null,
            rejectedById: null,
            rejectedAt: null,
            rejectedReason: null,
            suspendedById: null,
            suspendedAt: null,
            suspendedReason: null,
            createdAt: now,
            updatedAt: now,
          };
          current.users.push(user);

          if (args.data.profile?.create) {
            const p = args.data.profile.create;
            current.profiles.push({
              id: crypto.randomUUID(),
              userId: user.id,
              department: p.department,
              yearOfStudy: p.yearOfStudy,
              bio: p.bio ?? null,
              skills: p.skills ?? [],
              interests: p.interests ?? [],
              createdAt: now,
              updatedAt: now,
            });
          }

          return args.include?.profile ? hydrateUser(user) : { ...user };
        },
        update: async (args: {
          where: { id: string };
          data: Partial<User>;
          include?: { profile?: boolean };
        }) => {
          const current = getState();
          const idx = current.users.findIndex((u) => u.id === args.where.id);
          if (idx === -1) throw new Error('User not found');
          const updated: User = {
            ...current.users[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.users[idx] = updated;
          return args.include?.profile ? hydrateUser(updated) : { ...updated };
        },
      },

      memberProfile: {
        findUnique: async (args: { where: { userId?: string; id?: string } }) => {
          const current = getState();
          const found = current.profiles.find((p) =>
            args.where.userId ? p.userId === args.where.userId : p.id === args.where.id,
          );
          return found ? { ...found } : null;
        },
        upsert: async (args: {
          where: { userId: string };
          update: Partial<MemberProfile>;
          create: {
            userId: string;
            department: string;
            yearOfStudy: number;
            bio?: string | null;
            skills?: string[];
            interests?: string[];
          };
        }) => {
          const current = getState();
          const idx = current.profiles.findIndex((p) => p.userId === args.where.userId);
          const now = new Date();
          if (idx >= 0) {
            const next: MemberProfile = {
              ...current.profiles[idx]!,
              ...args.update,
              updatedAt: now,
            };
            current.profiles[idx] = next;
            return { ...next };
          }
          const created: MemberProfile = {
            id: crypto.randomUUID(),
            userId: args.create.userId,
            department: args.create.department,
            yearOfStudy: args.create.yearOfStudy,
            bio: args.create.bio ?? null,
            skills: args.create.skills ?? [],
            interests: args.create.interests ?? [],
            createdAt: now,
            updatedAt: now,
          };
          current.profiles.push(created);
          return { ...created };
        },
      },

      authSession: {
        findUnique: async (args: {
          where: { tokenHash?: string; id?: string };
          include?: { user?: { include?: { profile?: boolean } } };
        }) => {
          const current = getState();
          const session = current.sessions.find((s) =>
            args.where.tokenHash ? s.tokenHash === args.where.tokenHash : s.id === args.where.id,
          );
          if (!session) return null;
          if (!args.include?.user) return { ...session };
          const user = current.users.find((u) => u.id === session.userId);
          if (!user) return null;
          return {
            ...session,
            user: args.include.user.include?.profile ? hydrateUser(user) : { ...user },
          };
        },
        create: async (args: {
          data: {
            userId: string;
            tokenHash: string;
            expiresAt: Date;
            ipAddress?: string | null;
            userAgent?: string | null;
          };
        }) => {
          const current = getState();
          const now = new Date();
          const created: AuthSession = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            tokenHash: args.data.tokenHash,
            ipAddress: args.data.ipAddress ?? null,
            userAgent: args.data.userAgent ?? null,
            expiresAt: args.data.expiresAt,
            revokedAt: null,
            lastUsedAt: now,
            createdAt: now,
          };
          current.sessions.push(created);
          return { ...created };
        },
        update: async (args: { where: { id: string }; data: Partial<AuthSession> }) => {
          const current = getState();
          const idx = current.sessions.findIndex((s) => s.id === args.where.id);
          if (idx === -1) throw new Error('Session not found');
          const next = { ...current.sessions[idx]!, ...args.data };
          current.sessions[idx] = next;
          return { ...next };
        },
        updateMany: async (args: {
          where: { id?: string | { not?: string }; userId?: string; revokedAt?: null };
          data: Partial<AuthSession>;
        }) => {
          const current = getState();
          let count = 0;
          current.sessions = current.sessions.map((s) => {
            if (typeof args.where.id === 'string' && s.id !== args.where.id) return s;
            if (
              typeof args.where.id === 'object' &&
              args.where.id !== null &&
              args.where.id.not &&
              s.id === args.where.id.not
            ) {
              return s;
            }
            if (args.where.userId && s.userId !== args.where.userId) return s;
            if (args.where.revokedAt === null && s.revokedAt !== null) return s;
            count += 1;
            return { ...s, ...args.data };
          });
          return { count };
        },
      },

      passwordResetToken: {
        findUnique: async (args: {
          where: { tokenHash: string };
          include?: { user?: boolean };
        }) => {
          const current = getState();
          const found = current.resetTokens.find((t) => t.tokenHash === args.where.tokenHash);
          if (!found) return null;
          if (!args.include?.user) return { ...found };
          const user = current.users.find((u) => u.id === found.userId);
          if (!user) return null;
          return { ...found, user: { ...user } };
        },
        create: async (args: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
          const current = getState();
          const created: PasswordResetToken = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            tokenHash: args.data.tokenHash,
            expiresAt: args.data.expiresAt,
            usedAt: null,
            createdAt: new Date(),
          };
          current.resetTokens.push(created);
          return { ...created };
        },
        update: async (args: { where: { id: string }; data: Partial<PasswordResetToken> }) => {
          const current = getState();
          const idx = current.resetTokens.findIndex((t) => t.id === args.where.id);
          if (idx === -1) throw new Error('Token not found');
          const next = { ...current.resetTokens[idx]!, ...args.data };
          current.resetTokens[idx] = next;
          return { ...next };
        },
        updateMany: async (args: {
          where: { userId?: string; usedAt?: null };
          data: Partial<PasswordResetToken>;
        }) => {
          const current = getState();
          let count = 0;
          current.resetTokens = current.resetTokens.map((t) => {
            if (args.where.userId && t.userId !== args.where.userId) return t;
            if (args.where.usedAt === null && t.usedAt !== null) return t;
            count += 1;
            return { ...t, ...args.data };
          });
          return { count };
        },
      },

      auditLog: {
        create: async (args: {
          data: {
            actorId?: string | null;
            targetUserId?: string | null;
            action: string;
            entityType: string;
            entityId: string;
            metadata?: unknown;
            ipAddress?: string | null;
            userAgent?: string | null;
          };
        }) => {
          const current = getState();
          const created: AuditLog = {
            id: crypto.randomUUID(),
            actorId: args.data.actorId ?? null,
            targetUserId: args.data.targetUserId ?? null,
            action: args.data.action,
            entityType: args.data.entityType,
            entityId: args.data.entityId,
            metadata: (args.data.metadata ?? null) as AuditLog['metadata'],
            ipAddress: args.data.ipAddress ?? null,
            userAgent: args.data.userAgent ?? null,
            createdAt: new Date(),
          };
          current.auditLogs.push(created);
          return { ...created };
        },
        findMany: async (args?: {
          where?: { targetUserId?: string };
          include?: { actor?: { select?: { id?: boolean; name?: boolean; email?: boolean } } };
          orderBy?: { createdAt?: 'asc' | 'desc' };
          take?: number;
        }) => {
          const current = getState();
          let list = current.auditLogs.filter((l) =>
            args?.where?.targetUserId ? l.targetUserId === args.where.targetUserId : true,
          );
          if (args?.orderBy?.createdAt === 'desc') {
            list = [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          }
          if (args?.take !== undefined) {
            list = list.slice(0, args.take);
          }
          return list.map((l) => ({
            ...l,
            actor: l.actorId
              ? (() => {
                  const a = current.users.find((u) => u.id === l.actorId);
                  return a ? { id: a.id, name: a.name, email: a.email } : null;
                })()
              : null,
          }));
        },
      },

      eventCategory: {
        count: async () => getState().categories.length,
        findUnique: async (args: { where: { id?: string; name?: string; slug?: string } }) => {
          const found = getState().categories.find((c) => {
            if (args.where.id) return c.id === args.where.id;
            if (args.where.name) return c.name === args.where.name;
            if (args.where.slug) return c.slug === args.where.slug;
            return false;
          });
          return found ? { ...found } : null;
        },
        findMany: async (args?: {
          include?: {
            _count?: { select?: { events?: boolean | { where?: Record<string, unknown> } } };
          };
        }) => {
          const current = getState();
          const sorted = [...current.categories].sort((a, b) =>
            a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.name.localeCompare(b.name),
          );
          return sorted.map((c) => {
            if (!args?.include?._count?.select?.events) {
              return { ...c };
            }
            const evSpec = args.include._count.select.events;
            const evWhere = typeof evSpec === 'object' ? evSpec.where : undefined;
            const count = current.events.filter(
              (ev) => ev.categoryId === c.id && matchesWhereEvent(ev, evWhere, current.categories),
            ).length;
            return { ...c, _count: { events: count } };
          });
        },
        create: async (args: {
          data: {
            name: string;
            slug: string;
            description?: string | null;
            sortOrder?: number;
          };
        }) => {
          const current = getState();
          const now = new Date();
          const created: EventCategory = {
            id: crypto.randomUUID(),
            name: args.data.name,
            slug: args.data.slug,
            description: args.data.description ?? null,
            sortOrder: args.data.sortOrder ?? 0,
            createdAt: now,
            updatedAt: now,
          };
          current.categories.push(created);
          return { ...created };
        },
        update: async (args: { where: { id: string }; data: Partial<EventCategory> }) => {
          const current = getState();
          const idx = current.categories.findIndex((c) => c.id === args.where.id);
          if (idx === -1) throw new Error('Category not found');
          const updated: EventCategory = {
            ...current.categories[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.categories[idx] = updated;
          return { ...updated };
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.categories.findIndex((c) => c.id === args.where.id);
          if (idx === -1) throw new Error('Category not found');
          const [removed] = current.categories.splice(idx, 1);
          return removed!;
        },
      },

      event: {
        findUnique: async (args: { where: { id?: string; slug?: string }; include?: unknown }) => {
          const current = getState();
          const found = current.events.find((e) =>
            args.where.id ? e.id === args.where.id : e.slug === args.where.slug,
          );
          if (!found) return null;
          return args.include ? hydrateEvent(found) : { ...found };
        },
        findMany: async (args?: {
          where?: Record<string, unknown>;
          orderBy?: Record<string, unknown>[];
          skip?: number;
          take?: number;
          include?: unknown;
        }) => {
          const current = getState();
          const filtered = current.events.filter((e) =>
            matchesWhereEvent(e, args?.where, current.categories),
          );
          const sorted = [...filtered].sort((a, b) => compareEvents(a, b, args?.orderBy));
          const skip = args?.skip ?? 0;
          const take = args?.take ?? sorted.length;
          const sliced = sorted.slice(skip, skip + take);
          return sliced.map((e) => (args?.include ? hydrateEvent(e) : { ...e }));
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          const current = getState();
          return current.events.filter((e) => matchesWhereEvent(e, args?.where, current.categories))
            .length;
        },
        groupBy: async (args: { by: string[]; where?: Record<string, unknown> }) => {
          const current = getState();
          const filtered = current.events.filter((e) =>
            matchesWhereEvent(e, args.where, current.categories),
          );
          return groupByRows(filtered, args.by);
        },
        create: async (args: {
          data: {
            title: string;
            slug: string;
            shortDescription: string;
            description: string;
            organiser: string;
            categoryId: string;
            eligibleYears?: number[];
            eligibleDepartments?: string[];
            eligibilityDescription?: string | null;
            difficultyLevel?: DifficultyLevel | null;
            participationType?: ParticipationType;
            minimumTeamSize?: number | null;
            maximumTeamSize?: number | null;
            registrationStartDate?: Date | null;
            registrationDeadline?: Date | null;
            eventStartDate?: Date | null;
            eventEndDate?: Date | null;
            submissionDeadline?: Date | null;
            resultAnnouncementDate?: Date | null;
            registrationUrl?: string | null;
            officialRegistrationUrl?: string | null;
            collegeProofSubmissionUrl?: string | null;
            registrationFee?: string | null;
            registrationInstructions?: string | null;
            mode?: EventMode;
            venue?: string | null;
            prizeInformation?: string | null;
            certificateAvailable?: boolean | null;
            officialWebsite?: string | null;
            status?: EventStatus;
            featured?: boolean;
            createdById?: string | null;
            publishedAt?: Date | null;
            archivedAt?: Date | null;
            rounds?: {
              create: Array<{
                roundOrder: number;
                name: string;
                roundType?: string | null;
                beginsText?: string | null;
                endsText?: string | null;
                roundDate?: Date | null;
                roundEndDate?: Date | null;
                submissionDeadline?: Date | null;
                description?: string | null;
                sourceExcerpt?: string | null;
                originalDateText?: string | null;
                isFinale?: boolean;
              }>;
            };
          };
          include?: unknown;
        }) => {
          const current = getState();
          if (current.events.some((e) => e.slug === args.data.slug)) {
            throw new Error('Unique constraint failed on Event.slug');
          }
          const now = new Date();
          const created: Event = {
            id: crypto.randomUUID(),
            title: args.data.title,
            slug: args.data.slug,
            shortDescription: args.data.shortDescription,
            description: args.data.description,
            organiser: args.data.organiser,
            categoryId: args.data.categoryId,
            eligibleYears: args.data.eligibleYears ?? [],
            eligibleDepartments: args.data.eligibleDepartments ?? [],
            eligibilityDescription: args.data.eligibilityDescription ?? null,
            difficultyLevel: args.data.difficultyLevel ?? null,
            participationType: args.data.participationType ?? 'INDIVIDUAL',
            minimumTeamSize: args.data.minimumTeamSize ?? null,
            maximumTeamSize: args.data.maximumTeamSize ?? null,
            registrationStartDate: args.data.registrationStartDate ?? null,
            registrationDeadline: args.data.registrationDeadline ?? null,
            eventStartDate: args.data.eventStartDate ?? null,
            eventEndDate: args.data.eventEndDate ?? null,
            submissionDeadline: args.data.submissionDeadline ?? null,
            resultAnnouncementDate: args.data.resultAnnouncementDate ?? null,
            registrationUrl: args.data.registrationUrl ?? null,
            officialRegistrationUrl: args.data.officialRegistrationUrl ?? null,
            collegeProofSubmissionUrl: args.data.collegeProofSubmissionUrl ?? null,
            registrationFee: args.data.registrationFee ?? null,
            registrationInstructions: args.data.registrationInstructions ?? null,
            mode: args.data.mode ?? 'ONLINE',
            venue: args.data.venue ?? null,
            prizeInformation: args.data.prizeInformation ?? null,
            certificateAvailable: args.data.certificateAvailable ?? null,
            officialWebsite: args.data.officialWebsite ?? null,
            status: args.data.status ?? 'DRAFT',
            featured: args.data.featured ?? false,
            createdById: args.data.createdById ?? null,
            createdAt: now,
            updatedAt: now,
            publishedAt: args.data.publishedAt ?? null,
            archivedAt: args.data.archivedAt ?? null,
          };
          current.events.push(created);
          if (args.data.rounds?.create?.length) {
            for (const r of args.data.rounds.create) {
              current.eventRounds.push({
                id: crypto.randomUUID(),
                eventId: created.id,
                roundOrder: r.roundOrder,
                name: r.name,
                roundType: r.roundType ?? null,
                beginsText: r.beginsText ?? null,
                endsText: r.endsText ?? null,
                roundDate: r.roundDate ?? null,
                roundEndDate: r.roundEndDate ?? null,
                submissionDeadline: r.submissionDeadline ?? null,
                description: r.description ?? null,
                sourceExcerpt: r.sourceExcerpt ?? null,
                originalDateText: r.originalDateText ?? null,
                isFinale: r.isFinale ?? false,
                createdAt: now,
                updatedAt: now,
              });
            }
          }
          return args.include ? hydrateEvent(created) : { ...created };
        },
        update: async (args: {
          where: { id: string };
          data: Partial<Event>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.events.findIndex((e) => e.id === args.where.id);
          if (idx === -1) throw new Error('Event not found');
          const updated: Event = {
            ...current.events[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.events[idx] = updated;
          return args.include ? hydrateEvent(updated) : { ...updated };
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.events.findIndex((e) => e.id === args.where.id);
          if (idx === -1) throw new Error('Event not found');
          const [removed] = current.events.splice(idx, 1);
          current.eventRounds = current.eventRounds.filter((r) => r.eventId !== args.where.id);
          return removed!;
        },
      },

      eventRound: {
        deleteMany: async (args: { where: { eventId: string } }) => {
          const current = getState();
          const before = current.eventRounds.length;
          current.eventRounds = current.eventRounds.filter((r) => r.eventId !== args.where.eventId);
          return { count: before - current.eventRounds.length };
        },
        createMany: async (args: {
          data: Array<{
            eventId: string;
            roundOrder: number;
            name: string;
            roundType?: string | null;
            beginsText?: string | null;
            endsText?: string | null;
            roundDate?: Date | null;
            roundEndDate?: Date | null;
            submissionDeadline?: Date | null;
            description?: string | null;
            sourceExcerpt?: string | null;
            originalDateText?: string | null;
            isFinale?: boolean;
          }>;
        }) => {
          const current = getState();
          const now = new Date();
          for (const r of args.data) {
            current.eventRounds.push({
              id: crypto.randomUUID(),
              eventId: r.eventId,
              roundOrder: r.roundOrder,
              name: r.name,
              roundType: r.roundType ?? null,
              beginsText: r.beginsText ?? null,
              endsText: r.endsText ?? null,
              roundDate: r.roundDate ?? null,
              roundEndDate: r.roundEndDate ?? null,
              submissionDeadline: r.submissionDeadline ?? null,
              description: r.description ?? null,
              sourceExcerpt: r.sourceExcerpt ?? null,
              originalDateText: r.originalDateText ?? null,
              isFinale: r.isFinale ?? false,
              createdAt: now,
              updatedAt: now,
            });
          }
          return { count: args.data.length };
        },
      },

      eventSource: {
        create: async (args: {
          data: {
            sourceType: ExtractionSourceType;
            sourceLabel?: string | null;
            originalFilename?: string | null;
            submittedUrl?: string | null;
            mimeType?: string | null;
            fileSizeBytes?: number | null;
            rawText?: string | null;
            rawTextPreview?: string | null;
            rowErrors?: Prisma.InputJsonValue | null;
            submittedById?: string | null;
          };
        }) => {
          const current = getState();
          const now = new Date();
          const created: EventSource = {
            id: crypto.randomUUID(),
            sourceType: args.data.sourceType,
            sourceLabel: args.data.sourceLabel ?? null,
            originalFilename: args.data.originalFilename ?? null,
            submittedUrl: args.data.submittedUrl ?? null,
            mimeType: args.data.mimeType ?? null,
            fileSizeBytes: args.data.fileSizeBytes ?? null,
            rawText: args.data.rawText ?? null,
            rawTextPreview: args.data.rawTextPreview ?? null,
            rowErrors: (args.data.rowErrors ?? null) as Prisma.JsonValue,
            submittedById: args.data.submittedById ?? null,
            createdAt: now,
          };
          current.sources.push(created);
          return { ...created };
        },
      },

      eventExtraction: {
        create: async (args: {
          data: {
            sourceId: string;
            candidateIndex?: number;
            status?: ExtractionStatus;
            providerName?: string | null;
            extractedData?: Prisma.InputJsonValue | null;
            identifiedFields?: string[];
            missingFields?: string[];
            uncertainFields?: Prisma.InputJsonValue | null;
            evidence?: Prisma.InputJsonValue | null;
            confidence?: Prisma.InputJsonValue | null;
            notes?: string | null;
            errorMessage?: string | null;
            draftEventId?: string | null;
            reviewedById?: string | null;
            reviewedAt?: Date | null;
          };
          include?: unknown;
        }) => {
          const current = getState();
          const now = new Date();
          const created: EventExtraction = {
            id: crypto.randomUUID(),
            sourceId: args.data.sourceId,
            candidateIndex: args.data.candidateIndex ?? 0,
            status: args.data.status ?? 'PENDING',
            providerName: args.data.providerName ?? null,
            extractedData: (args.data.extractedData ?? null) as Prisma.JsonValue,
            identifiedFields: args.data.identifiedFields ?? [],
            missingFields: args.data.missingFields ?? [],
            uncertainFields: (args.data.uncertainFields ?? null) as Prisma.JsonValue,
            evidence: (args.data.evidence ?? null) as Prisma.JsonValue,
            confidence: (args.data.confidence ?? null) as Prisma.JsonValue,
            notes: args.data.notes ?? null,
            errorMessage: args.data.errorMessage ?? null,
            draftEventId: args.data.draftEventId ?? null,
            reviewedById: args.data.reviewedById ?? null,
            reviewedAt: args.data.reviewedAt ?? null,
            createdAt: now,
            updatedAt: now,
          };
          current.extractions.push(created);
          return args.include ? hydrateExtraction(created) : { ...created };
        },
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.extractions.find((ex) => ex.id === args.where.id);
          if (!found) return null;
          return args.include ? hydrateExtraction(found) : { ...found };
        },
        findMany: async (args?: {
          where?: Record<string, unknown>;
          include?: unknown;
          orderBy?: Record<string, 'asc' | 'desc'>[];
          skip?: number;
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.extractions.filter((ex) =>
            matchesWhereExtraction(ex, args?.where),
          );
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          const start = args?.skip ?? 0;
          const end = args?.take !== undefined ? start + args.take : undefined;
          const sliced = filtered.slice(start, end);
          return args?.include ? sliced.map(hydrateExtraction) : sliced.map((ex) => ({ ...ex }));
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          const current = getState();
          return current.extractions.filter((ex) => matchesWhereExtraction(ex, args?.where)).length;
        },
        update: async (args: {
          where: { id: string };
          data: Partial<EventExtraction>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.extractions.findIndex((ex) => ex.id === args.where.id);
          if (idx === -1) throw new Error('EventExtraction not found');
          const updated: EventExtraction = {
            ...current.extractions[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.extractions[idx] = updated;
          return args.include ? hydrateExtraction(updated) : { ...updated };
        },
      },

      savedEvent: {
        findUnique: async (args: {
          where: { id?: string; userId_eventId?: { userId: string; eventId: string } };
          include?: unknown;
        }) => {
          const current = getState();
          const found = args.where.userId_eventId
            ? current.savedEvents.find(
                (s) =>
                  s.userId === args.where.userId_eventId!.userId &&
                  s.eventId === args.where.userId_eventId!.eventId,
              )
            : current.savedEvents.find((s) => s.id === args.where.id);
          if (!found) return null;
          return args.include ? hydrateSavedEvent(found) : { ...found };
        },
        findMany: async (args?: {
          where?: { userId?: string; eventId?: string };
          include?: unknown;
          orderBy?: Record<string, 'asc' | 'desc'>[];
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.savedEvents.filter((s) => {
            if (args?.where?.userId && s.userId !== args.where.userId) return false;
            if (args?.where?.eventId && s.eventId !== args.where.eventId) return false;
            return true;
          });
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          const sliced = args?.take !== undefined ? filtered.slice(0, args.take) : filtered;
          return args?.include ? sliced.map(hydrateSavedEvent) : sliced.map((s) => ({ ...s }));
        },
        count: async (args?: { where?: { userId?: string; eventId?: string } }) => {
          const current = getState();
          return current.savedEvents.filter((s) => {
            if (args?.where?.userId && s.userId !== args.where.userId) return false;
            if (args?.where?.eventId && s.eventId !== args.where.eventId) return false;
            return true;
          }).length;
        },
        create: async (args: { data: { userId: string; eventId: string }; include?: unknown }) => {
          const current = getState();
          if (
            current.savedEvents.some(
              (s) => s.userId === args.data.userId && s.eventId === args.data.eventId,
            )
          ) {
            throw new Error('Unique constraint failed on SavedEvent(userId, eventId)');
          }
          const created: SavedEvent = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            eventId: args.data.eventId,
            createdAt: new Date(),
          };
          current.savedEvents.push(created);
          return args.include ? hydrateSavedEvent(created) : { ...created };
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.savedEvents.findIndex((s) => s.id === args.where.id);
          if (idx === -1) throw new Error('SavedEvent not found');
          const [removed] = current.savedEvents.splice(idx, 1);
          return removed!;
        },
      },

      eventSuggestion: {
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.suggestions.find((s) => s.id === args.where.id);
          if (!found) return null;
          return args.include ? hydrateSuggestion(found) : { ...found };
        },
        findMany: async (args?: {
          where?: Record<string, unknown>;
          include?: unknown;
          orderBy?: Record<string, 'asc' | 'desc'>[];
          skip?: number;
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.suggestions.filter((s) =>
            matchesWhereSuggestion(s, args?.where),
          );
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          const start = args?.skip ?? 0;
          const end = args?.take !== undefined ? start + args.take : undefined;
          const sliced = filtered.slice(start, end);
          return args?.include ? sliced.map(hydrateSuggestion) : sliced.map((s) => ({ ...s }));
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          const current = getState();
          return current.suggestions.filter((s) => matchesWhereSuggestion(s, args?.where)).length;
        },
        groupBy: async (args: { by: string[]; where?: Record<string, unknown> }) => {
          const current = getState();
          const filtered = current.suggestions.filter((s) => matchesWhereSuggestion(s, args.where));
          return groupByRows(filtered, args.by);
        },
        create: async (args: {
          data: {
            submittedById: string;
            title: string;
            organiser?: string | null;
            description?: string | null;
            officialUrl?: string | null;
            registrationUrl?: string | null;
            eventStartDate?: Date | null;
            eventEndDate?: Date | null;
            registrationDeadline?: Date | null;
            categoryId?: string | null;
            additionalInfo?: string | null;
            status?: EventSuggestionStatus;
          };
          include?: unknown;
        }) => {
          const current = getState();
          const now = new Date();
          const created: EventSuggestion = {
            id: crypto.randomUUID(),
            submittedById: args.data.submittedById,
            title: args.data.title,
            organiser: args.data.organiser ?? null,
            description: args.data.description ?? null,
            officialUrl: args.data.officialUrl ?? null,
            registrationUrl: args.data.registrationUrl ?? null,
            eventStartDate: args.data.eventStartDate ?? null,
            eventEndDate: args.data.eventEndDate ?? null,
            registrationDeadline: args.data.registrationDeadline ?? null,
            categoryId: args.data.categoryId ?? null,
            additionalInfo: args.data.additionalInfo ?? null,
            status: args.data.status ?? 'PENDING',
            adminReason: null,
            reviewedById: null,
            reviewedAt: null,
            approvedEventId: null,
            createdAt: now,
            updatedAt: now,
          };
          current.suggestions.push(created);
          return args.include ? hydrateSuggestion(created) : { ...created };
        },
        update: async (args: {
          where: { id: string };
          data: Partial<EventSuggestion>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.suggestions.findIndex((s) => s.id === args.where.id);
          if (idx === -1) throw new Error('EventSuggestion not found');
          const updated: EventSuggestion = {
            ...current.suggestions[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.suggestions[idx] = updated;
          return args.include ? hydrateSuggestion(updated) : { ...updated };
        },
      },

      notification: {
        findUnique: async (args: {
          where: { id?: string; userId_dedupeKey?: { userId: string; dedupeKey: string } };
        }) => {
          const current = getState();
          const found = args.where.userId_dedupeKey
            ? current.notifications.find(
                (n) =>
                  n.userId === args.where.userId_dedupeKey!.userId &&
                  n.dedupeKey === args.where.userId_dedupeKey!.dedupeKey,
              )
            : current.notifications.find((n) => n.id === args.where.id);
          return found ? { ...found } : null;
        },
        findMany: async (args?: {
          where?: { userId?: string; isRead?: boolean };
          skip?: number;
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.notifications.filter((n) => {
            if (args?.where?.userId && n.userId !== args.where.userId) return false;
            if (args?.where?.isRead !== undefined && n.isRead !== args.where.isRead) return false;
            return true;
          });
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          const start = args?.skip ?? 0;
          const end = args?.take !== undefined ? start + args.take : undefined;
          return filtered.slice(start, end).map((n) => ({ ...n }));
        },
        count: async (args?: { where?: { userId?: string; isRead?: boolean } }) => {
          const current = getState();
          return current.notifications.filter((n) => {
            if (args?.where?.userId && n.userId !== args.where.userId) return false;
            if (args?.where?.isRead !== undefined && n.isRead !== args.where.isRead) return false;
            return true;
          }).length;
        },
        create: async (args: {
          data: {
            userId: string;
            type: NotificationType;
            title: string;
            message: string;
            entityType?: string | null;
            entityId?: string | null;
            actionUrl?: string | null;
            dedupeKey?: string | null;
          };
        }) => {
          const current = getState();
          if (
            args.data.dedupeKey &&
            current.notifications.some(
              (n) => n.userId === args.data.userId && n.dedupeKey === args.data.dedupeKey,
            )
          ) {
            throw new Error('Unique constraint failed on Notification(userId, dedupeKey)');
          }
          const created: Notification = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            type: args.data.type,
            title: args.data.title,
            message: args.data.message,
            entityType: args.data.entityType ?? null,
            entityId: args.data.entityId ?? null,
            actionUrl: args.data.actionUrl ?? null,
            dedupeKey: args.data.dedupeKey ?? null,
            isRead: false,
            readAt: null,
            createdAt: new Date(),
          };
          current.notifications.push(created);
          return { ...created };
        },
        update: async (args: { where: { id: string }; data: Partial<Notification> }) => {
          const current = getState();
          const idx = current.notifications.findIndex((n) => n.id === args.where.id);
          if (idx === -1) throw new Error('Notification not found');
          const updated: Notification = { ...current.notifications[idx]!, ...args.data };
          current.notifications[idx] = updated;
          return { ...updated };
        },
        updateMany: async (args: {
          where: { userId?: string; isRead?: boolean };
          data: Partial<Notification>;
        }) => {
          const current = getState();
          let count = 0;
          current.notifications = current.notifications.map((n) => {
            if (args.where.userId && n.userId !== args.where.userId) return n;
            if (args.where.isRead !== undefined && n.isRead !== args.where.isRead) return n;
            count += 1;
            return { ...n, ...args.data };
          });
          return { count };
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.notifications.findIndex((n) => n.id === args.where.id);
          if (idx === -1) throw new Error('Notification not found');
          const [removed] = current.notifications.splice(idx, 1);
          return removed!;
        },
      },

      deadlineReminderLog: {
        findUnique: async (args: {
          where: {
            eventId_userId_reminderKind_targetDateIso: {
              eventId: string;
              userId: string;
              reminderKind: string;
              targetDateIso: string;
            };
          };
        }) => {
          const current = getState();
          const k = args.where.eventId_userId_reminderKind_targetDateIso;
          const found = current.deadlineReminderLogs.find(
            (r) =>
              r.eventId === k.eventId &&
              r.userId === k.userId &&
              r.reminderKind === k.reminderKind &&
              r.targetDateIso === k.targetDateIso,
          );
          return found ? { ...found } : null;
        },
        create: async (args: {
          data: { eventId: string; userId: string; reminderKind: string; targetDateIso: string };
        }) => {
          const current = getState();
          if (
            current.deadlineReminderLogs.some(
              (r) =>
                r.eventId === args.data.eventId &&
                r.userId === args.data.userId &&
                r.reminderKind === args.data.reminderKind &&
                r.targetDateIso === args.data.targetDateIso,
            )
          ) {
            throw new Error('Unique constraint failed on DeadlineReminderLog');
          }
          const created: DeadlineReminderLog = {
            id: crypto.randomUUID(),
            eventId: args.data.eventId,
            userId: args.data.userId,
            reminderKind: args.data.reminderKind,
            targetDateIso: args.data.targetDateIso,
            createdAt: new Date(),
          };
          current.deadlineReminderLogs.push(created);
          return { ...created };
        },
      },

      schedulerLock: {
        findUnique: async (args: { where: { jobName: string } }) => {
          const current = getState();
          const found = current.schedulerLocks.find((l) => l.jobName === args.where.jobName);
          return found ? { ...found } : null;
        },
        create: async (args: {
          data: { jobName: string; lockedBy: string; lockedUntil: Date; lastRunAt?: Date | null };
        }) => {
          const current = getState();
          const created: SchedulerLock = {
            jobName: args.data.jobName,
            lockedBy: args.data.lockedBy,
            lockedUntil: args.data.lockedUntil,
            lastRunAt: args.data.lastRunAt ?? null,
            updatedAt: new Date(),
          };
          current.schedulerLocks.push(created);
          return { ...created };
        },
        update: async (args: { where: { jobName: string }; data: Partial<SchedulerLock> }) => {
          const current = getState();
          const idx = current.schedulerLocks.findIndex((l) => l.jobName === args.where.jobName);
          if (idx === -1) throw new Error('SchedulerLock not found');
          const updated: SchedulerLock = {
            ...current.schedulerLocks[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.schedulerLocks[idx] = updated;
          return { ...updated };
        },
      },

      team: {
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.teams.find((t) => t.id === args.where.id);
          if (!found) return null;
          if (!args.include) return { ...found };
          const event = current.events.find((e) => e.id === found.eventId)!;
          const cat = current.categories.find((c) => c.id === event.categoryId)!;
          const leader = hydrateUser(current.users.find((u) => u.id === found.leaderId)!);
          const members = current.teamMembers
            .filter((m) => m.teamId === found.id)
            .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
            .map((m) => ({
              ...m,
              user: hydrateUser(current.users.find((u) => u.id === m.userId)!),
            }));
          const joinRequests = current.teamJoinRequests
            .filter((r) => r.teamId === found.id)
            .map((r) => ({ id: r.id, applicantId: r.applicantId, status: r.status }));
          return {
            ...found,
            event: { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } },
            leader,
            members,
            joinRequests,
          };
        },
        findFirst: async (args?: { where?: Record<string, unknown> }) => {
          const current = getState();
          const found = current.teams.find((t) => {
            const w = args?.where;
            if (!w) return true;
            if (typeof w.eventId === 'string' && t.eventId !== w.eventId) return false;
            if (typeof w.leaderId === 'string' && t.leaderId !== w.leaderId) return false;
            if (w.status && typeof w.status === 'object' && 'in' in w.status) {
              if (!(w.status as { in: TeamStatus[] }).in.includes(t.status)) return false;
            }
            return true;
          });
          return found ? { ...found } : null;
        },
        findMany: async (args?: { where?: Record<string, unknown>; include?: unknown }) => {
          const current = getState();
          const filtered = current.teams.filter((t) => {
            const w = args?.where;
            if (!w) return true;
            if (typeof w.eventId === 'string' && t.eventId !== w.eventId) return false;
            if (typeof w.status === 'string' && t.status !== w.status) return false;
            if (w.status && typeof w.status === 'object') {
              const st = w.status as { not?: TeamStatus; in?: TeamStatus[] };
              if (st.not && t.status === st.not) return false;
              if (st.in && !st.in.includes(t.status)) return false;
            }
            if (w.members && typeof w.members === 'object' && 'some' in w.members) {
              const someUserId = (w.members as { some: { userId: string } }).some.userId;
              if (!current.teamMembers.some((m) => m.teamId === t.id && m.userId === someUserId)) {
                return false;
              }
            }
            if (w.event && typeof w.event === 'object') {
              const ev = current.events.find((e) => e.id === t.eventId);
              const ew = w.event as {
                status?: EventStatus;
                participationType?: { in?: ParticipationType[] };
              };
              if (!ev) return false;
              if (ew.status && ev.status !== ew.status) return false;
              if (
                ew.participationType?.in &&
                !ew.participationType.in.includes(ev.participationType)
              ) {
                return false;
              }
            }
            return true;
          });
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          return filtered.map((found) => {
            if (!args?.include) return { ...found };
            const event = current.events.find((e) => e.id === found.eventId)!;
            const cat = current.categories.find((c) => c.id === event.categoryId)!;
            const leader = hydrateUser(current.users.find((u) => u.id === found.leaderId)!);
            const members = current.teamMembers
              .filter((m) => m.teamId === found.id)
              .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
              .map((m) => ({
                ...m,
                user: hydrateUser(current.users.find((u) => u.id === m.userId)!),
              }));
            const joinRequests = current.teamJoinRequests
              .filter((r) => r.teamId === found.id)
              .map((r) => ({ id: r.id, applicantId: r.applicantId, status: r.status }));
            return {
              ...found,
              event: { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } },
              leader,
              members,
              joinRequests,
            };
          });
        },
        create: async (args: {
          data: {
            eventId: string;
            leaderId: string;
            name: string;
            description: string;
            requiredSkills?: string[];
            maxMembers: number;
            collaborationNote?: string | null;
            status?: TeamStatus;
          };
        }) => {
          const current = getState();
          const now = new Date();
          const created: Team = {
            id: crypto.randomUUID(),
            eventId: args.data.eventId,
            leaderId: args.data.leaderId,
            name: args.data.name,
            description: args.data.description,
            requiredSkills: args.data.requiredSkills ?? [],
            maxMembers: args.data.maxMembers,
            collaborationNote: args.data.collaborationNote ?? null,
            status: args.data.status ?? 'OPEN',
            createdAt: now,
            updatedAt: now,
          };
          current.teams.push(created);
          return { ...created };
        },
        update: async (args: { where: { id: string }; data: Partial<Team>; include?: unknown }) => {
          const current = getState();
          const idx = current.teams.findIndex((t) => t.id === args.where.id);
          if (idx === -1) throw new Error('Team not found');
          const updated: Team = {
            ...current.teams[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.teams[idx] = updated;
          if (!args.include) return { ...updated };
          const event = current.events.find((e) => e.id === updated.eventId)!;
          const cat = current.categories.find((c) => c.id === event.categoryId)!;
          const leader = hydrateUser(current.users.find((u) => u.id === updated.leaderId)!);
          const members = current.teamMembers
            .filter((m) => m.teamId === updated.id)
            .map((m) => ({
              ...m,
              user: hydrateUser(current.users.find((u) => u.id === m.userId)!),
            }));
          const joinRequests = current.teamJoinRequests
            .filter((r) => r.teamId === updated.id)
            .map((r) => ({ id: r.id, applicantId: r.applicantId, status: r.status }));
          return {
            ...updated,
            event: { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } },
            leader,
            members,
            joinRequests,
          };
        },
      },

      teamMember: {
        findUnique: async (args: {
          where: { teamId_userId?: { teamId: string; userId: string }; id?: string };
        }) => {
          const current = getState();
          const found = args.where.teamId_userId
            ? current.teamMembers.find(
                (m) =>
                  m.teamId === args.where.teamId_userId!.teamId &&
                  m.userId === args.where.teamId_userId!.userId,
              )
            : current.teamMembers.find((m) => m.id === args.where.id);
          return found ? { ...found } : null;
        },
        findMany: async (args?: {
          where?: {
            teamId?: string;
            userId?: string;
            team?: { eventId?: string; status?: { not?: TeamStatus } };
          };
        }) => {
          const current = getState();
          return current.teamMembers
            .filter((m) => {
              if (args?.where?.teamId && m.teamId !== args.where.teamId) return false;
              if (args?.where?.userId && m.userId !== args.where.userId) return false;
              if (args?.where?.team) {
                const t = current.teams.find((x) => x.id === m.teamId);
                if (!t) return false;
                if (args.where.team.eventId && t.eventId !== args.where.team.eventId) return false;
                if (args.where.team.status?.not && t.status === args.where.team.status.not) {
                  return false;
                }
              }
              return true;
            })
            .map((m) => ({ ...m }));
        },
        count: async (args?: { where?: { teamId?: string } }) => {
          const current = getState();
          return current.teamMembers.filter(
            (m) => !args?.where?.teamId || m.teamId === args.where.teamId,
          ).length;
        },
        create: async (args: {
          data: { teamId: string; userId: string; role?: TeamMemberRole };
        }) => {
          const current = getState();
          if (
            current.teamMembers.some(
              (m) => m.teamId === args.data.teamId && m.userId === args.data.userId,
            )
          ) {
            throw new Error('Unique constraint failed on TeamMember(teamId, userId)');
          }
          const created: TeamMember = {
            id: crypto.randomUUID(),
            teamId: args.data.teamId,
            userId: args.data.userId,
            role: args.data.role ?? 'MEMBER',
            joinedAt: new Date(),
          };
          current.teamMembers.push(created);
          return { ...created };
        },
        update: async (args: { where: { id: string }; data: Partial<TeamMember> }) => {
          const current = getState();
          const idx = current.teamMembers.findIndex((m) => m.id === args.where.id);
          if (idx === -1) throw new Error('TeamMember not found');
          const updated: TeamMember = { ...current.teamMembers[idx]!, ...args.data };
          current.teamMembers[idx] = updated;
          return { ...updated };
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.teamMembers.findIndex((m) => m.id === args.where.id);
          if (idx === -1) throw new Error('TeamMember not found');
          const [removed] = current.teamMembers.splice(idx, 1);
          return removed!;
        },
      },

      teamJoinRequest: {
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.teamJoinRequests.find((r) => r.id === args.where.id);
          if (!found) return null;
          if (!args.include) return { ...found };
          const team = current.teams.find((t) => t.id === found.teamId)!;
          const event = current.events.find((e) => e.id === team.eventId)!;
          const applicant = hydrateUser(current.users.find((u) => u.id === found.applicantId)!);
          return {
            ...found,
            team: {
              id: team.id,
              name: team.name,
              status: team.status,
              event: { title: event.title },
            },
            applicant,
          };
        },
        findFirst: async (args?: {
          where?: { teamId?: string; applicantId?: string; status?: TeamJoinRequestStatus };
        }) => {
          const current = getState();
          const found = current.teamJoinRequests.find((r) => {
            if (args?.where?.teamId && r.teamId !== args.where.teamId) return false;
            if (args?.where?.applicantId && r.applicantId !== args.where.applicantId) return false;
            if (args?.where?.status && r.status !== args.where.status) return false;
            return true;
          });
          return found ? { ...found } : null;
        },
        findMany: async (args?: {
          where?: { teamId?: string; applicantId?: string; status?: TeamJoinRequestStatus };
          include?: unknown;
        }) => {
          const current = getState();
          const filtered = current.teamJoinRequests.filter((r) => {
            if (args?.where?.teamId && r.teamId !== args.where.teamId) return false;
            if (args?.where?.applicantId && r.applicantId !== args.where.applicantId) return false;
            if (args?.where?.status && r.status !== args.where.status) return false;
            return true;
          });
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          return filtered.map((found) => {
            if (!args?.include) return { ...found };
            const team = current.teams.find((t) => t.id === found.teamId)!;
            const event = current.events.find((e) => e.id === team.eventId)!;
            const applicant = hydrateUser(current.users.find((u) => u.id === found.applicantId)!);
            return {
              ...found,
              team: {
                id: team.id,
                name: team.name,
                status: team.status,
                event: { title: event.title },
              },
              applicant,
            };
          });
        },
        create: async (args: {
          data: {
            teamId: string;
            applicantId: string;
            message?: string | null;
            status?: TeamJoinRequestStatus;
          };
          include?: unknown;
        }) => {
          const current = getState();
          const now = new Date();
          const created: TeamJoinRequest = {
            id: crypto.randomUUID(),
            teamId: args.data.teamId,
            applicantId: args.data.applicantId,
            message: args.data.message ?? null,
            status: args.data.status ?? 'PENDING',
            reviewedById: null,
            reviewedAt: null,
            decisionNote: null,
            createdAt: now,
            updatedAt: now,
          };
          current.teamJoinRequests.push(created);
          if (!args.include) return { ...created };
          const team = current.teams.find((t) => t.id === created.teamId)!;
          const event = current.events.find((e) => e.id === team.eventId)!;
          const applicant = hydrateUser(current.users.find((u) => u.id === created.applicantId)!);
          return {
            ...created,
            team: {
              id: team.id,
              name: team.name,
              status: team.status,
              event: { title: event.title },
            },
            applicant,
          };
        },
        update: async (args: {
          where: { id: string };
          data: Partial<TeamJoinRequest>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.teamJoinRequests.findIndex((r) => r.id === args.where.id);
          if (idx === -1) throw new Error('TeamJoinRequest not found');
          const updated: TeamJoinRequest = {
            ...current.teamJoinRequests[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.teamJoinRequests[idx] = updated;
          if (!args.include) return { ...updated };
          const team = current.teams.find((t) => t.id === updated.teamId)!;
          const event = current.events.find((e) => e.id === team.eventId)!;
          const applicant = hydrateUser(current.users.find((u) => u.id === updated.applicantId)!);
          return {
            ...updated,
            team: {
              id: team.id,
              name: team.name,
              status: team.status,
              event: { title: event.title },
            },
            applicant,
          };
        },
      },

      participation: {
        findUnique: async (args: {
          where: { id?: string; userId_eventId?: { userId: string; eventId: string } };
          include?: unknown;
        }) => {
          const current = getState();
          const found = args.where.userId_eventId
            ? current.participations.find(
                (p) =>
                  p.userId === args.where.userId_eventId!.userId &&
                  p.eventId === args.where.userId_eventId!.eventId,
              )
            : current.participations.find((p) => p.id === args.where.id);
          if (!found) return null;
          if (!args.include) return { ...found };
          const user = hydrateUser(current.users.find((u) => u.id === found.userId)!);
          const event = found.eventId
            ? current.events.find((e) => e.id === found.eventId)
            : undefined;
          const cat = event ? current.categories.find((c) => c.id === event.categoryId) : undefined;
          const team = found.teamId ? current.teams.find((t) => t.id === found.teamId) : undefined;
          return {
            ...found,
            user,
            event:
              event && cat
                ? { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } }
                : null,
            team: team ? { id: team.id, name: team.name, status: team.status } : null,
          };
        },
        findMany: async (args?: {
          where?: {
            userId?: string;
            eventId?: string;
            createdAt?: unknown;
            status?:
              ParticipationStatus | { not?: ParticipationStatus; in?: ParticipationStatus[] };
          };
          include?: unknown;
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.participations.filter((p) => {
            if (args?.where?.userId && p.userId !== args.where.userId) return false;
            if (args?.where?.eventId && p.eventId !== args.where.eventId) return false;
            if (args?.where && 'createdAt' in args.where) {
              if (!matchesDateFilter(p.createdAt, args.where.createdAt)) return false;
            }
            if (args?.where?.status) {
              if (typeof args.where.status === 'string') {
                if (p.status !== args.where.status) return false;
              } else {
                if (args.where.status.not && p.status === args.where.status.not) return false;
                if (args.where.status.in && !args.where.status.in.includes(p.status)) return false;
              }
            }
            return true;
          });
          filtered.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
          const sliced = args?.take !== undefined ? filtered.slice(0, args.take) : filtered;
          return sliced.map((found) => {
            if (!args?.include) return { ...found };
            const user = hydrateUser(current.users.find((u) => u.id === found.userId)!);
            const event = found.eventId
              ? current.events.find((e) => e.id === found.eventId)
              : undefined;
            const cat = event
              ? current.categories.find((c) => c.id === event.categoryId)
              : undefined;
            const team = found.teamId
              ? current.teams.find((t) => t.id === found.teamId)
              : undefined;
            return {
              ...found,
              user,
              event:
                event && cat
                  ? { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } }
                  : null,
              team: team ? { id: team.id, name: team.name, status: team.status } : null,
            };
          });
        },
        create: async (args: {
          data: {
            userId: string;
            eventId?: string | null;
            teamId?: string | null;
            participationType?: ParticipationType;
            status?: ParticipationStatus;
            registeredAt?: Date | null;
            participatedAt?: Date | null;
            outcome?: string | null;
            notes?: string | null;
            proofReference?: string | null;
            eventTitleSnapshot: string;
            categoryNameSnapshot?: string | null;
          };
          include?: unknown;
        }) => {
          const current = getState();
          if (
            args.data.eventId &&
            current.participations.some(
              (p) => p.userId === args.data.userId && p.eventId === args.data.eventId,
            )
          ) {
            throw new Error('Unique constraint failed on Participation(userId, eventId)');
          }
          const now = new Date();
          const created: Participation = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            eventId: args.data.eventId ?? null,
            teamId: args.data.teamId ?? null,
            participationType: args.data.participationType ?? 'INDIVIDUAL',
            status: args.data.status ?? 'INTERESTED',
            registeredAt: args.data.registeredAt ?? null,
            participatedAt: args.data.participatedAt ?? null,
            outcome: args.data.outcome ?? null,
            notes: args.data.notes ?? null,
            proofReference: args.data.proofReference ?? null,
            eventTitleSnapshot: args.data.eventTitleSnapshot,
            categoryNameSnapshot: args.data.categoryNameSnapshot ?? null,
            createdAt: now,
            updatedAt: now,
          };
          current.participations.push(created);
          if (!args.include) return { ...created };
          const user = hydrateUser(current.users.find((u) => u.id === created.userId)!);
          const event = created.eventId
            ? current.events.find((e) => e.id === created.eventId)
            : undefined;
          const cat = event ? current.categories.find((c) => c.id === event.categoryId) : undefined;
          const team = created.teamId
            ? current.teams.find((t) => t.id === created.teamId)
            : undefined;
          return {
            ...created,
            user,
            event:
              event && cat
                ? { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } }
                : null,
            team: team ? { id: team.id, name: team.name, status: team.status } : null,
          };
        },
        update: async (args: {
          where: { id: string };
          data: Partial<Participation>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.participations.findIndex((p) => p.id === args.where.id);
          if (idx === -1) throw new Error('Participation not found');
          const updated: Participation = {
            ...current.participations[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.participations[idx] = updated;
          if (!args.include) return { ...updated };
          const user = hydrateUser(current.users.find((u) => u.id === updated.userId)!);
          const event = updated.eventId
            ? current.events.find((e) => e.id === updated.eventId)
            : undefined;
          const cat = event ? current.categories.find((c) => c.id === event.categoryId) : undefined;
          const team = updated.teamId
            ? current.teams.find((t) => t.id === updated.teamId)
            : undefined;
          return {
            ...updated,
            user,
            event:
              event && cat
                ? { ...event, category: { id: cat.id, name: cat.name, slug: cat.slug } }
                : null,
            team: team ? { id: team.id, name: team.name, status: team.status } : null,
          };
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          const current = getState();
          return current.participations.filter((p) => {
            if (args?.where?.userId && p.userId !== args.where.userId) return false;
            if (args?.where?.status && typeof args.where.status === 'string') {
              if (p.status !== args.where.status) return false;
            }
            if (args?.where && 'createdAt' in args.where) {
              if (!matchesDateFilter(p.createdAt, args.where.createdAt)) return false;
            }
            return true;
          }).length;
        },
        groupBy: async (args: { by: string[]; where?: Record<string, unknown> }) => {
          const current = getState();
          const filtered = current.participations.filter((p) => {
            if (args.where?.userId && p.userId !== args.where.userId) return false;
            if (args.where && 'createdAt' in args.where) {
              if (!matchesDateFilter(p.createdAt, args.where.createdAt)) return false;
            }
            if (args.where?.status) {
              if (typeof args.where.status === 'string') {
                if (p.status !== args.where.status) return false;
              } else if (typeof args.where.status === 'object' && args.where.status !== null) {
                const sf = args.where.status as { in?: ParticipationStatus[] };
                if (Array.isArray(sf.in) && !sf.in.includes(p.status)) return false;
              }
            }
            return true;
          });
          return groupByRows(filtered, args.by);
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.participations.findIndex((p) => p.id === args.where.id);
          if (idx === -1) throw new Error('Participation not found');
          const [removed] = current.participations.splice(idx, 1);
          return removed!;
        },
      },

      uploadedAsset: {
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.uploadedAssets.find((a) => a.id === args.where.id);
          if (!found) return null;
          if (!args.include) return { ...found };
          const ach = current.achievements.find((a) => a.proofFileId === found.id) ?? null;
          const expImg = current.experienceImages.find((img) => img.fileId === found.id);
          const exp = expImg
            ? current.experiences.find((e) => e.id === expImg.experienceId)
            : undefined;
          return {
            ...found,
            achievementProof: ach
              ? { id: ach.id, userId: ach.userId, visibility: ach.visibility }
              : null,
            experienceImage: expImg
              ? {
                  ...expImg,
                  experience: exp
                    ? {
                        id: exp.id,
                        userId: exp.userId,
                        status: exp.status,
                        moderationStatus: exp.moderationStatus,
                      }
                    : null,
                }
              : null,
          };
        },
        create: async (args: {
          data: {
            ownerId: string;
            purpose: UploadedAssetPurpose;
            originalFilename: string;
            mimeType: string;
            sizeBytes: number;
            data: Uint8Array;
          };
        }) => {
          const current = getState();
          const created: UploadedAsset = {
            id: crypto.randomUUID(),
            ownerId: args.data.ownerId,
            purpose: args.data.purpose,
            originalFilename: args.data.originalFilename,
            mimeType: args.data.mimeType,
            sizeBytes: args.data.sizeBytes,
            data: Buffer.from(args.data.data),
            createdAt: new Date(),
          };
          current.uploadedAssets.push(created);
          return { ...created };
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.uploadedAssets.findIndex((a) => a.id === args.where.id);
          if (idx === -1) throw new Error('UploadedAsset not found');
          const [removed] = current.uploadedAssets.splice(idx, 1);
          return removed!;
        },
      },

      achievement: {
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.achievements.find((a) => a.id === args.where.id);
          if (!found) return null;
          if (!args.include) return { ...found };
          const user = hydrateUser(current.users.find((u) => u.id === found.userId)!);
          const event = found.eventId
            ? (current.events.find((e) => e.id === found.eventId) ?? null)
            : null;
          const proofFile = found.proofFileId
            ? (current.uploadedAssets.find((a) => a.id === found.proofFileId) ?? null)
            : null;
          return {
            ...found,
            user,
            event: event
              ? { id: event.id, title: event.title, slug: event.slug, status: event.status }
              : null,
            proofFile,
          };
        },
        findMany: async (args?: {
          where?: Record<string, unknown>;
          include?: unknown;
          skip?: number;
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.achievements.filter((a) => {
            const w = args?.where;
            if (!w) return true;
            if (typeof w.userId === 'string' && a.userId !== w.userId) return false;
            if (typeof w.category === 'string' && a.category !== w.category) return false;
            if (typeof w.level === 'string' && a.level !== w.level) return false;
            if (typeof w.visibility === 'string' && a.visibility !== w.visibility) return false;
            if (
              w.visibility &&
              typeof w.visibility === 'object' &&
              'in' in w.visibility &&
              !(w.visibility as { in: ContentVisibility[] }).in.includes(a.visibility)
            ) {
              return false;
            }
            if (
              'achievementDate' in w &&
              !matchesDateFilter(a.achievementDate, w.achievementDate)
            ) {
              return false;
            }
            if (Array.isArray(w.OR)) {
              const matched = w.OR.some((clause: Record<string, unknown>) => {
                for (const key of ['title', 'eventName', 'organizer'] as const) {
                  if (clause[key] && typeof clause[key] === 'object') {
                    const needle = String(
                      (clause[key] as { contains: string }).contains,
                    ).toLowerCase();
                    if ((a[key] ?? '').toLowerCase().includes(needle)) return true;
                  }
                }
                return false;
              });
              if (!matched) return false;
            }
            return true;
          });
          filtered.sort((a, b) => b.achievementDate.getTime() - a.achievementDate.getTime());
          const start = args?.skip ?? 0;
          const end = args?.take !== undefined ? start + args.take : undefined;
          const sliced = filtered.slice(start, end);
          return sliced.map((found) => {
            if (!args?.include) return { ...found };
            const user = hydrateUser(current.users.find((u) => u.id === found.userId)!);
            const event = found.eventId
              ? (current.events.find((e) => e.id === found.eventId) ?? null)
              : null;
            const proofFile = found.proofFileId
              ? (current.uploadedAssets.find((a) => a.id === found.proofFileId) ?? null)
              : null;
            return {
              ...found,
              user,
              event: event
                ? { id: event.id, title: event.title, slug: event.slug, status: event.status }
                : null,
              proofFile,
            };
          });
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          const list = await buildDelegates(getState).achievement.findMany({ where: args?.where });
          return list.length;
        },
        groupBy: async (args: { by: string[]; where?: Record<string, unknown> }) => {
          const rows = await buildDelegates(getState).achievement.findMany({ where: args.where });
          return groupByRows(rows as Array<Record<string, unknown>>, args.by);
        },
        create: async (args: {
          data: {
            userId: string;
            eventId?: string | null;
            title: string;
            description?: string | null;
            category: AchievementCategory;
            eventName: string;
            organizer?: string | null;
            achievementDate: Date;
            level: AchievementLevel;
            visibility?: ContentVisibility;
            proofFileId?: string | null;
            proofReference?: string | null;
          };
          include?: unknown;
        }) => {
          const current = getState();
          const now = new Date();
          const created: Achievement = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            eventId: args.data.eventId ?? null,
            title: args.data.title,
            description: args.data.description ?? null,
            category: args.data.category,
            eventName: args.data.eventName,
            organizer: args.data.organizer ?? null,
            achievementDate: args.data.achievementDate,
            level: args.data.level,
            visibility: args.data.visibility ?? 'MEMBER',
            proofFileId: args.data.proofFileId ?? null,
            proofReference: args.data.proofReference ?? null,
            createdAt: now,
            updatedAt: now,
          };
          current.achievements.push(created);
          if (!args.include) return { ...created };
          return (await buildDelegates(getState).achievement.findUnique({
            where: { id: created.id },
            include: args.include,
          }))!;
        },
        update: async (args: {
          where: { id: string };
          data: Partial<Achievement>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.achievements.findIndex((a) => a.id === args.where.id);
          if (idx === -1) throw new Error('Achievement not found');
          const updated: Achievement = {
            ...current.achievements[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.achievements[idx] = updated;
          if (!args.include) return { ...updated };
          return (await buildDelegates(getState).achievement.findUnique({
            where: { id: updated.id },
            include: args.include,
          }))!;
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.achievements.findIndex((a) => a.id === args.where.id);
          if (idx === -1) throw new Error('Achievement not found');
          const [removed] = current.achievements.splice(idx, 1);
          return removed!;
        },
      },

      experience: {
        findUnique: async (args: { where: { id: string }; include?: unknown }) => {
          const current = getState();
          const found = current.experiences.find((e) => e.id === args.where.id);
          if (!found) return null;
          if (!args.include) return { ...found };
          const user = hydrateUser(current.users.find((u) => u.id === found.userId)!);
          const event = found.eventId
            ? (current.events.find((e) => e.id === found.eventId) ?? null)
            : null;
          const participation = found.participationId
            ? (current.participations.find((p) => p.id === found.participationId) ?? null)
            : null;
          const images = current.experienceImages
            .filter((img) => img.experienceId === found.id)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((img) => ({
              ...img,
              file: current.uploadedAssets.find((a) => a.id === img.fileId)!,
            }));
          return {
            ...found,
            user,
            event: event
              ? { id: event.id, title: event.title, slug: event.slug, status: event.status }
              : null,
            participation: participation
              ? {
                  id: participation.id,
                  status: participation.status,
                  participationType: participation.participationType,
                }
              : null,
            images,
          };
        },
        findMany: async (args?: {
          where?: Record<string, unknown>;
          include?: unknown;
          skip?: number;
          take?: number;
        }) => {
          const current = getState();
          const filtered = current.experiences.filter((e) => {
            const w = args?.where;
            if (!w) return true;
            if (typeof w.userId === 'string' && e.userId !== w.userId) return false;
            if (typeof w.eventId === 'string' && e.eventId !== w.eventId) return false;
            if (typeof w.status === 'string' && e.status !== w.status) return false;
            if (
              typeof w.moderationStatus === 'string' &&
              e.moderationStatus !== w.moderationStatus
            ) {
              return false;
            }
            if ('createdAt' in w && !matchesDateFilter(e.createdAt, w.createdAt)) return false;
            if (Array.isArray(w.OR)) {
              const matched = w.OR.some((clause: Record<string, unknown>) => {
                for (const key of [
                  'title',
                  'eventTitleSnapshot',
                  'description',
                  'whatLearned',
                ] as const) {
                  if (clause[key] && typeof clause[key] === 'object') {
                    const needle = String(
                      (clause[key] as { contains: string }).contains,
                    ).toLowerCase();
                    if ((e[key] ?? '').toLowerCase().includes(needle)) return true;
                  }
                }
                return false;
              });
              if (!matched) return false;
            }
            return true;
          });
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          const start = args?.skip ?? 0;
          const end = args?.take !== undefined ? start + args.take : undefined;
          const sliced = filtered.slice(start, end);
          const delegate = buildDelegates(getState).experience;
          if (!args?.include) return sliced.map((e) => ({ ...e }));
          return Promise.all(
            sliced.map((e) => delegate.findUnique({ where: { id: e.id }, include: args.include })),
          );
        },
        count: async (args?: { where?: Record<string, unknown> }) => {
          const list = await buildDelegates(getState).experience.findMany({ where: args?.where });
          return list.length;
        },
        groupBy: async (args: { by: string[]; where?: Record<string, unknown> }) => {
          const rows = await buildDelegates(getState).experience.findMany({ where: args.where });
          return groupByRows(rows as Array<Record<string, unknown>>, args.by);
        },
        create: async (args: {
          data: {
            userId: string;
            eventId?: string | null;
            participationId?: string | null;
            eventTitleSnapshot: string;
            title: string;
            description: string;
            whatLearned?: string | null;
            challengesFaced?: string | null;
            tipsForParticipants?: string | null;
            status?: ExperienceStatus;
            moderationStatus?: ExperienceModerationStatus;
            publishedAt?: Date | null;
            images?: { create: Array<{ fileId: string; sortOrder: number }> };
          };
          include?: unknown;
        }) => {
          const current = getState();
          const now = new Date();
          const created: Experience = {
            id: crypto.randomUUID(),
            userId: args.data.userId,
            eventId: args.data.eventId ?? null,
            participationId: args.data.participationId ?? null,
            eventTitleSnapshot: args.data.eventTitleSnapshot,
            title: args.data.title,
            description: args.data.description,
            whatLearned: args.data.whatLearned ?? null,
            challengesFaced: args.data.challengesFaced ?? null,
            tipsForParticipants: args.data.tipsForParticipants ?? null,
            status: args.data.status ?? 'DRAFT',
            moderationStatus: args.data.moderationStatus ?? 'PENDING',
            moderationNote: null,
            reviewedById: null,
            reviewedAt: null,
            publishedAt: args.data.publishedAt ?? null,
            createdAt: now,
            updatedAt: now,
          };
          current.experiences.push(created);
          for (const img of args.data.images?.create ?? []) {
            current.experienceImages.push({
              id: crypto.randomUUID(),
              experienceId: created.id,
              fileId: img.fileId,
              sortOrder: img.sortOrder,
              createdAt: now,
            });
          }
          if (!args.include) return { ...created };
          return (await buildDelegates(getState).experience.findUnique({
            where: { id: created.id },
            include: args.include,
          }))!;
        },
        update: async (args: {
          where: { id: string };
          data: Partial<Experience>;
          include?: unknown;
        }) => {
          const current = getState();
          const idx = current.experiences.findIndex((e) => e.id === args.where.id);
          if (idx === -1) throw new Error('Experience not found');
          const updated: Experience = {
            ...current.experiences[idx]!,
            ...args.data,
            updatedAt: new Date(),
          };
          current.experiences[idx] = updated;
          if (!args.include) return { ...updated };
          return (await buildDelegates(getState).experience.findUnique({
            where: { id: updated.id },
            include: args.include,
          }))!;
        },
        delete: async (args: { where: { id: string } }) => {
          const current = getState();
          const idx = current.experiences.findIndex((e) => e.id === args.where.id);
          if (idx === -1) throw new Error('Experience not found');
          const [removed] = current.experiences.splice(idx, 1);
          current.experienceImages = current.experienceImages.filter(
            (img) => img.experienceId !== args.where.id,
          );
          return removed!;
        },
      },

      experienceImage: {
        deleteMany: async (args: { where: { experienceId: string } }) => {
          const current = getState();
          const before = current.experienceImages.length;
          current.experienceImages = current.experienceImages.filter(
            (img) => img.experienceId !== args.where.experienceId,
          );
          return { count: before - current.experienceImages.length };
        },
        createMany: async (args: {
          data: Array<{ experienceId: string; fileId: string; sortOrder: number }>;
        }) => {
          const current = getState();
          const now = new Date();
          for (const item of args.data) {
            current.experienceImages.push({
              id: crypto.randomUUID(),
              experienceId: item.experienceId,
              fileId: item.fileId,
              sortOrder: item.sortOrder,
              createdAt: now,
            });
          }
          return { count: args.data.length };
        },
      },
    };
  }

  const rootDelegates = buildDelegates(() => state);

  const client = {
    get _state() {
      return state;
    },
    ...rootDelegates,
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = cloneState(state);
      const txDelegates = buildDelegates(() => snapshot);
      const result = await fn(txDelegates);
      state = snapshot;
      return result;
    },
  };

  return client as unknown as AppDbClient & { _state: StoreState };
}
