import type { DatabaseHealthStatus } from '@bit-event-hub/shared';
import pg from 'pg';
import { env } from '../config/env.js';

export interface DatabaseHealthCheckResult {
  status: DatabaseHealthStatus;
  message?: string;
}

function isPlaceholderDatabaseUrl(url: string): boolean {
  return url.includes('CHANGE_ME');
}

export async function checkDatabaseHealth(): Promise<DatabaseHealthCheckResult> {
  if (!env.DATABASE_URL || isPlaceholderDatabaseUrl(env.DATABASE_URL)) {
    return {
      status: 'not_configured',
      message: 'DATABASE_URL is not configured with a live PostgreSQL instance.',
    };
  }

  const client = new pg.Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 1500,
  });

  try {
    await client.connect();
    await client.query('SELECT 1');
    return { status: 'connected' };
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Unable to reach PostgreSQL';
    if (env.NODE_ENV === 'production') {
      console.error('[DB Health] PostgreSQL connectivity check failed:', rawMessage);
    }
    return {
      status: 'unreachable',
      message: env.NODE_ENV === 'production' ? 'Database connectivity check failed.' : rawMessage,
    };
  } finally {
    await client.end().catch(() => undefined);
  }
}
