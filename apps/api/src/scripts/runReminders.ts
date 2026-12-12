import { disconnectPrisma, getPrismaClient } from '../services/prisma.service.js';
import { runDeadlineReminderJob } from '../services/reminderScheduler.service.js';

async function main() {
  try {
    const db = getPrismaClient();
    const summary = await runDeadlineReminderJob(db);
    console.info('[REMINDER_WORKER]', JSON.stringify(summary));
  } finally {
    await disconnectPrisma();
  }
}

void main().catch((error) => {
  console.error('[REMINDER_WORKER] Failed to execute deadline reminder job:', error);
  process.exit(1);
});
