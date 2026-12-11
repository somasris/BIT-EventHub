import crypto from 'node:crypto';
import type {
  AccountCreationMethod,
  AccountStatus,
  AuditLog,
  AuthSession,
  MemberProfile,
  PasswordResetToken,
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

export function createInMemoryDb(): AppDbClient & { _state: StoreState } {
  let state: StoreState = {
    users: [],
    profiles: [],
    sessions: [],
    resetTokens: [],
    auditLogs: [],
  };

  function buildDelegates(getState: () => StoreState) {
    const hydrateUser = (user: User) => ({
      ...user,
      profile: getState().profiles.find((p) => p.userId === user.id) ?? null,
    });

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
