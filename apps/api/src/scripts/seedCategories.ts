import '../config/env.js';
import { ensureDefaultCategories } from '../modules/events/categories.service.js';
import { disconnectPrisma, getPrismaClient } from '../services/prisma.service.js';

async function run(): Promise<void> {
  const db = getPrismaClient();
  try {
    await ensureDefaultCategories(db);
    const categories = await db.eventCategory.findMany({ orderBy: { sortOrder: 'asc' } });
    console.info(`Seeded/verified ${categories.length} event categories.`);
  } finally {
    await disconnectPrisma();
  }
}

void run();
