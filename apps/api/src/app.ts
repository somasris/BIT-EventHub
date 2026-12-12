import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import {
  createAuthenticateMiddleware,
  requireAuth,
  requireRole,
} from './middleware/auth.middleware.js';
import { csrfProtection } from './middleware/csrf.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import type { RateLimitConfig } from './middleware/rateLimit.middleware.js';
import { requestLogger } from './middleware/requestLogger.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAdminEventsRouter } from './modules/events/adminEvents.routes.js';
import { createPublicEventsRouter } from './modules/events/events.routes.js';
import { createExtractionRouter } from './modules/extraction/extraction.routes.js';
import { createMembersRouter } from './modules/members/members.routes.js';
import { createMemberPortalRouter } from './modules/memberPortal/memberPortal.routes.js';
import { createNotificationsRouter } from './modules/notifications/notifications.routes.js';
import { createAdminParticipationRouter } from './modules/participation/adminParticipation.routes.js';
import { createParticipationRouter } from './modules/participation/participation.routes.js';
import { createProfileRouter } from './modules/profile/profile.routes.js';
import { createAdminSuggestionsRouter } from './modules/suggestions/adminSuggestions.routes.js';
import { createTeamsRouter } from './modules/teams/teams.routes.js';
import {
  createAchievementsRouter,
  createPublicMembersShowcaseRouter,
} from './modules/achievements/achievements.routes.js';
import { createAdminAnalyticsRouter } from './modules/analytics/analytics.routes.js';
import { createAdminExperiencesRouter } from './modules/experiences/adminExperiences.routes.js';
import {
  createMemberExperiencesRouter,
  createPublicExperiencesRouter,
} from './modules/experiences/experiences.routes.js';
import { createUploadsRouter } from './modules/uploads/uploads.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { runDeadlineReminderJob } from './services/reminderScheduler.service.js';
import {
  createAiExtractionProvider,
  type AiExtractionProvider,
} from './services/ai/aiExtraction.service.js';
import { createEmailService, type EmailService } from './services/email.service.js';
import {
  createTesseractOcrProvider,
  type OcrProvider,
} from './services/extraction/ocrParser.service.js';
import type { UrlFetchDeps } from './services/extraction/urlFetcher.service.js';
import { type AppDbClient, getPrismaClient } from './services/prisma.service.js';
import { sendSuccess } from './utils/apiResponse.js';

export interface CreateAppOptions {
  db?: AppDbClient;
  emailService?: EmailService;
  aiProvider?: AiExtractionProvider;
  ocrProvider?: OcrProvider;
  urlFetchDeps?: UrlFetchDeps;
  rateLimit?: RateLimitConfig;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY !== false) {
    app.set('trust proxy', env.TRUST_PROXY);
  }
  const getDb = () => options.db ?? getPrismaClient();
  const emailService = options.emailService ?? createEmailService();
  const aiProvider = options.aiProvider ?? createAiExtractionProvider();
  const ocrProvider = options.ocrProvider ?? createTesseractOcrProvider();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestLogger);
  app.use(csrfProtection);
  app.use(createAuthenticateMiddleware(getDb));

  app.get('/', (_req, res) => {
    sendSuccess(res, {
      name: 'BIT Event Hub API',
      version: '0.1.0',
      healthEndpoint: `${env.API_PREFIX}/health`,
    });
  });

  app.use(`${env.API_PREFIX}/health`, healthRouter);
  app.use(`${env.API_PREFIX}/auth`, createAuthRouter(getDb, emailService, options.rateLimit));
  app.use(`${env.API_PREFIX}/profile`, createProfileRouter(getDb));
  app.use(`${env.API_PREFIX}/member/notifications`, createNotificationsRouter(getDb));
  app.use(`${env.API_PREFIX}/member/teams`, createTeamsRouter(getDb));
  app.use(`${env.API_PREFIX}/member/participation`, createParticipationRouter(getDb));
  app.use(`${env.API_PREFIX}/member/achievements`, createAchievementsRouter(getDb));
  app.use(`${env.API_PREFIX}/member/experiences`, createMemberExperiencesRouter(getDb));
  app.use(`${env.API_PREFIX}/member`, createMemberPortalRouter(getDb));
  app.use(`${env.API_PREFIX}/events`, createPublicEventsRouter(getDb));
  app.use(`${env.API_PREFIX}/experiences`, createPublicExperiencesRouter(getDb));
  app.use(`${env.API_PREFIX}/members`, createPublicMembersShowcaseRouter(getDb));
  app.use(`${env.API_PREFIX}/uploads`, createUploadsRouter(getDb, options.rateLimit));
  app.use(`${env.API_PREFIX}/admin/members`, createMembersRouter(getDb, emailService));
  app.use(`${env.API_PREFIX}/admin/events`, createAdminEventsRouter(getDb));
  app.use(`${env.API_PREFIX}/admin/event-suggestions`, createAdminSuggestionsRouter(getDb));
  app.use(`${env.API_PREFIX}/admin/participation`, createAdminParticipationRouter(getDb));
  app.use(`${env.API_PREFIX}/admin/experiences`, createAdminExperiencesRouter(getDb));
  app.use(`${env.API_PREFIX}/admin/analytics`, createAdminAnalyticsRouter(getDb));
  app.post(
    `${env.API_PREFIX}/admin/notifications/run-reminders`,
    requireAuth,
    requireRole('ADMIN'),
    async (_req, res) => {
      const summary = await runDeadlineReminderJob(getDb());
      sendSuccess(res, { summary, message: 'Deadline reminder job executed.' });
    },
  );
  app.use(
    `${env.API_PREFIX}/admin/extractions`,
    createExtractionRouter(
      getDb,
      {
        aiProvider,
        ocrProvider,
        urlFetchDeps: options.urlFetchDeps,
      },
      options.rateLimit,
    ),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
