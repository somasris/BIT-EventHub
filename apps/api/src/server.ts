import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma, getPrismaClient } from './services/prisma.service.js';
import { startReminderScheduler } from './services/reminderScheduler.service.js';

const app = createApp();
const stopReminderScheduler = env.REMINDER_SCHEDULER_ENABLED
  ? startReminderScheduler(() => getPrismaClient(), env.REMINDER_INTERVAL_MINUTES * 60 * 1000)
  : () => {};

const server = app.listen(env.API_PORT, env.API_HOST, () => {
  console.info(
    `[API] BIT Event Hub API listening at http://${env.API_HOST}:${env.API_PORT}${env.API_PREFIX}`,
  );
});

function shutdown(signal: string): void {
  console.info(`[API] Received ${signal}. Closing HTTP server...`);
  stopReminderScheduler();
  server.close((error) => {
    void disconnectPrisma().finally(() => {
      if (error) {
        console.error('[API] Error while closing HTTP server:', error);
        process.exit(1);
      }
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
