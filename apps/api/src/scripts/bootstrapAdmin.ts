import { emailSchema, passwordSchema } from '@bit-event-hub/shared';
import { z } from 'zod';
import '../config/env.js';
import { recordAuditLog } from '../services/audit.service.js';
import { disconnectPrisma, getPrismaClient } from '../services/prisma.service.js';
import { hashPassword } from '../utils/crypto.js';

const bootstrapSchema = z.object({
  BOOTSTRAP_ADMIN_NAME: z.string().trim().min(2).max(100),
  BOOTSTRAP_ADMIN_EMAIL: emailSchema,
  BOOTSTRAP_ADMIN_PASSWORD: passwordSchema,
  BOOTSTRAP_ADMIN_DEPARTMENT: z.string().trim().min(2).max(100).default('Administration'),
});

async function run(): Promise<void> {
  const parsed = bootstrapSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Missing or invalid bootstrap environment variables:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const {
    BOOTSTRAP_ADMIN_NAME,
    BOOTSTRAP_ADMIN_EMAIL,
    BOOTSTRAP_ADMIN_PASSWORD,
    BOOTSTRAP_ADMIN_DEPARTMENT,
  } = parsed.data;

  const db = getPrismaClient();

  try {
    const existing = await db.user.findUnique({ where: { email: BOOTSTRAP_ADMIN_EMAIL } });
    if (existing) {
      console.error(`An account already exists for ${BOOTSTRAP_ADMIN_EMAIL}. Aborting bootstrap.`);
      process.exitCode = 1;
      return;
    }

    const passwordHash = await hashPassword(BOOTSTRAP_ADMIN_PASSWORD);
    const now = new Date();

    const admin = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: BOOTSTRAP_ADMIN_NAME,
          email: BOOTSTRAP_ADMIN_EMAIL,
          passwordHash,
          role: 'ADMIN',
          status: 'ACTIVE',
          createdVia: 'ADMIN_CREATED',
          mustChangePassword: false,
          approvedAt: now,
          profile: {
            create: {
              department: BOOTSTRAP_ADMIN_DEPARTMENT,
              yearOfStudy: 4,
              bio: 'Platform Administrator',
              skills: [],
              interests: [],
            },
          },
        },
      });

      await recordAuditLog(tx, {
        actorId: created.id,
        targetUserId: created.id,
        action: 'ADMIN_BOOTSTRAPPED',
        entityType: 'User',
        entityId: created.id,
        metadata: { email: created.email },
      });

      return created;
    });

    console.info(
      `Initial ADMIN account created successfully for ${admin.email} (id: ${admin.id}).`,
    );
  } finally {
    await disconnectPrisma();
  }
}

void run();
