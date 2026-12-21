import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');

loadDotenv({ path: rootEnvPath });
loadDotenv();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3100),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL không được để trống')
    .default('postgresql://oruva:oruva_dev_password@localhost:5432/oruva_db'),
  SESSION_COOKIE_NAME: z.string().min(1).default('oruva_session'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  APP_URL: z.string().trim().url().default('http://localhost:5173'),
  RESEND_API_KEY: z.string().trim().optional().default(''),
  EMAIL_FROM: z.string().trim().optional().default('Oruva <noreply@oruva.app>'),
  GOOGLE_CLIENT_ID: z.string().trim().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional().default(''),
  VAPID_PUBLIC_KEY: z.string().trim().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().trim().optional().default(''),
  VAPID_SUBJECT: z.string().trim().optional().default('mailto:admin@oruva.app'),
  AI_BASE_URL: z.string().trim().optional().default('https://api.cerebras.ai/v1'),
  AI_API_KEY: z.string().trim().optional().default(''),
  AI_MODEL: z.string().trim().optional().default('qwen-3.8-27b'),
  AI_FALLBACK_BASE_URL: z.string().trim().optional().default('https://api.cerebras.ai/v1'),
  AI_FALLBACK_API_KEY: z.string().trim().optional().default(''),
  AI_FALLBACK_MODEL: z.string().trim().optional().default('gpt-oss-120b'),
  LOG_LEVEL: z.enum(['info', 'warn', 'error']).default('info'),
  ERROR_WEBHOOK_URL: z.string().trim().optional().default(''),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}
