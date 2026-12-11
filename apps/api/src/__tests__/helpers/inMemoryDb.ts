import crypto from 'node:crypto';
import type {
  AccountCreationMethod,
  AccountStatus,
  AuditLog,
  AuthSession,
  DifficultyLevel,
  Event,
  EventCategory,
  EventExtraction,
  EventMode,
  EventSource,
  EventStatus,
  EventSuggestion,
  EventSuggestionStatus,
  ExtractionSourceType,
  ExtractionStatus,
  MemberProfile,
  ParticipationType,
  PasswordResetToken,
  Prisma,
  SavedEvent,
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
  sources: EventSource[];
  extractions: EventExtraction[];
  savedEvents: SavedEvent[];
  suggestions: EventSuggestion[];
}

function cloneState(state: StoreState): StoreState {
  return structuredClone(state);
}

function matchesWhereUser(user: User, where: Record<string, unknown> | undefined): boolean {
  if (!where) return true;

  if (typeof where.id === 'string' && user.id !== where.id) return false;
  if (typeof where.email === 'string' && user.email !== where.email) return false;
  if (typeof where.status === 'string' && user.status !== where.status) return false;
  if (typeof where.role === 'string' && user.role !== where.role) return false;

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
    sources: [],
    extractions: [],
    savedEvents: [],
    suggestions: [],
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
      return {
        ...event,
        category: { ...category },
        createdBy: creator ? { id: creator.id, name: creator.name } : null,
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
            registrationUrl?: string | null;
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
            registrationUrl: args.data.registrationUrl ?? null,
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
          return removed!;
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
