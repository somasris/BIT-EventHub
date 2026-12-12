import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { HttpError } from '../middleware/errorHandler.js';

export type AppDbClient = Pick<
  PrismaClient,
  | 'user'
  | 'memberProfile'
  | 'authSession'
  | 'passwordResetToken'
  | 'auditLog'
  | 'event'
  | 'eventRound'
  | 'eventCategory'
  | 'eventSource'
  | 'eventExtraction'
  | 'savedEvent'
  | 'eventSuggestion'
  | 'notification'
  | 'deadlineReminderLog'
  | 'schedulerLock'
  | 'team'
  | 'teamMember'
  | 'teamJoinRequest'
  | 'participation'
  | 'uploadedAsset'
  | 'achievement'
  | 'experience'
  | 'experienceImage'
  | '$transaction'
>;

let prismaInstance: PrismaClient | null = null;

function isConfiguredDatabaseUrl(url: string | undefined): url is string {
  return Boolean(url && !url.includes('CHANGE_ME'));
}

export function getPrismaClient(): PrismaClient {
  if (prismaInstance) {
    return prismaInstance;
  }

  if (!isConfiguredDatabaseUrl(env.DATABASE_URL)) {
    throw new HttpError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'PostgreSQL DATABASE_URL is not configured. Please configure PostgreSQL and run migrations.',
    );
  }

  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
  prismaInstance = new PrismaClient({ adapter });
  return prismaInstance;
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
