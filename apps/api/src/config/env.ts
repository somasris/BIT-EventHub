import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRootEnv = path.resolve(__dirname, '../../../../.env');

dotenv.config({ path: workspaceRootEnv, quiet: true });
dotenv.config({ quiet: true });

function booleanEnv(defaultValue: boolean) {
  return z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? defaultValue : val === 'true'));
}

const trustProxySchema = z
  .string()
  .trim()
  .optional()
  .transform((val, ctx): boolean | number => {
    if (val === undefined || val === '' || val === 'false') return false;
    if (val === 'true') return true;
    if (/^\d+$/.test(val)) {
      const hops = Number(val);
      if (hops >= 0 && hops <= 10) return hops;
    }
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'TRUST_PROXY must be "true", "false", or an integer hop count between 0 and 10.',
    });
    return z.NEVER;
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).optional(),
    API_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    HOST: z.string().trim().min(1).optional(),
    API_HOST: z.string().trim().min(1).optional(),
    API_PREFIX: z.string().startsWith('/', 'API_PREFIX must start with "/"').default('/api/v1'),
    TRUST_PROXY: trustProxySchema,
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
    WEB_APP_URL: z.string().url('WEB_APP_URL must be a valid URL').default('http://localhost:5173'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    DATABASE_URL: z
      .string()
      .refine(
        (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
        'DATABASE_URL must be a valid PostgreSQL connection URI',
      )
      .optional(),
    SESSION_COOKIE_NAME: z.string().min(1).default('beh_session'),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    COOKIE_SECURE: booleanEnv(process.env.NODE_ENV === 'production'),
    RATE_LIMIT_ENABLED: booleanEnv(true),
    REMINDER_SCHEDULER_ENABLED: booleanEnv(true),
    REMINDER_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanEnv(false),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().trim().optional(),

    // Phase 3: AI Extraction & Safe Ingestion
    AI_PROVIDER: z.enum(['none', 'openai', 'gemini']).default('none'),
    AI_API_KEY: z.string().trim().optional(),
    AI_BASE_URL: z.string().trim().optional(),
    AI_MODEL: z.string().trim().optional(),
    AI_FALLBACK_MODELS: z.string().trim().optional(),
    AI_TIMEOUT_MS: z.coerce.number().int().min(3000).max(180000).default(60000),
    EXTRACTION_MAX_FILE_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(25 * 1024 * 1024)
      .default(10 * 1024 * 1024),
    URL_FETCH_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
    URL_FETCH_MAX_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(10 * 1024 * 1024)
      .default(2 * 1024 * 1024),
  })
  .superRefine((data, ctx) => {
    const origins = data.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (origins.includes('*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN cannot contain wildcard "*" when credentialed cookies are enabled.',
      });
    }
  })
  .transform((data) => {
    const resolvedPort = data.PORT ?? data.API_PORT ?? 4000;
    const resolvedHost =
      data.HOST ?? data.API_HOST ?? (data.NODE_ENV === 'production' ? '0.0.0.0' : 'localhost');
    return {
      ...data,
      PORT: resolvedPort,
      API_PORT: resolvedPort,
      HOST: resolvedHost,
      API_HOST: resolvedHost,
    };
  });

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid API environment configuration:\n${formatted}`);
  }

  return result.data;
}

export const env: AppEnv = parseEnv(process.env);
