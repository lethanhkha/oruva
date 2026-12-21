import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { getEnv } from './config/env.js';
import { createCsrfOriginMiddleware, type CsrfOriginOptions } from './middleware/csrfOrigin.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createRequestLoggerMiddleware } from './middleware/requestLogger.js';
import { createAuthRoutes, type AuthRouteDeps } from './routes/auth.js';
import { createHabitRoutes } from './routes/habits.js';
import { createHealthRoute, type HealthDeps } from './routes/health.js';
import { createPushRoutes } from './routes/push.js';
import { createStatsRoutes } from './routes/stats.js';
import { createTodayRoutes } from './routes/today.js';
import { createAiCoachService, type AiCoachService } from './services/aiCoachService.js';
import { createAuthService } from './services/authService.js';
import { createEmailService, type EmailService } from './services/emailService.js';
import { createHabitService, type HabitService } from './services/habitService.js';
import { createPushService, type PushService } from './services/pushService.js';
import { createStatsService, type StatsService } from './services/statsService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export type AppDeps = {
  health?: HealthDeps;
  auth?: AuthRouteDeps;
  emailService?: EmailService;
  habitService?: HabitService;
  statsService?: StatsService;
  aiCoachService?: AiCoachService;
  pushService?: PushService;
  csrf?: CsrfOriginOptions;
  staticDir?: string | false;
};

export function createApp(deps: AppDeps = {}) {
  const app = new Hono();
  const env = getEnv();

  const emailService =
    deps.emailService ??
    createEmailService({
      resendApiKey: env.RESEND_API_KEY,
      emailFrom: env.EMAIL_FROM,
    });
  const authService =
    deps.auth?.authService ??
    createAuthService({
      sessionTtlDays: env.SESSION_TTL_DAYS,
      emailService,
      appUrl: env.APP_URL,
    });
  const cookieName = deps.auth?.cookieName ?? env.SESSION_COOKIE_NAME;
  const habitService = deps.habitService ?? createHabitService();
  const statsService = deps.statsService ?? createStatsService();
  const aiCoachService =
    deps.aiCoachService ??
    createAiCoachService({
      aiBaseUrl: env.AI_BASE_URL,
      aiApiKey: env.AI_API_KEY,
      aiModel: env.AI_MODEL,
      aiFallbackBaseUrl: env.AI_FALLBACK_BASE_URL,
      aiFallbackApiKey: env.AI_FALLBACK_API_KEY,
      aiFallbackModel: env.AI_FALLBACK_MODEL,
    });
  const pushService =
    deps.pushService ??
    createPushService({
      vapidPublicKey: env.VAPID_PUBLIC_KEY,
      vapidPrivateKey: env.VAPID_PRIVATE_KEY,
      vapidSubject: env.VAPID_SUBJECT,
    });

  app.use('*', secureHeaders());
  app.use('*', createRequestLoggerMiddleware());
  app.onError(errorHandler);

  app.use('/api/*', createCsrfOriginMiddleware(deps.csrf));
  app.use('/api/*', async (c, next) => {
    const maxSize = c.req.path === '/api/v1/stats/import' ? 2 * 1024 * 1024 : 100 * 1024;
    return bodyLimit({
      maxSize,
      onError: (ctx) =>
        ctx.json(
          {
            error: {
              code: 'PAYLOAD_TOO_LARGE',
              message: 'Dữ liệu gửi lên vượt quá giới hạn cho phép',
            },
          },
          413,
        ),
    })(c, next);
  });

  app.route('/api/v1/health', createHealthRoute(deps.health));
  app.route(
    '/api/v1/auth',
    createAuthRoutes({
      ...deps.auth,
      authService,
      cookieName,
      emailEnabled: deps.auth?.emailEnabled ?? emailService.isConfigured(),
      appUrl: deps.auth?.appUrl ?? env.APP_URL,
      googleClientId: deps.auth?.googleClientId ?? env.GOOGLE_CLIENT_ID,
      googleClientSecret: deps.auth?.googleClientSecret ?? env.GOOGLE_CLIENT_SECRET,
    }),
  );
  app.route(
    '/api/v1/habits',
    createHabitRoutes({
      authService,
      cookieName,
      habitService,
    }),
  );
  app.route(
    '/api/v1/today',
    createTodayRoutes({
      authService,
      cookieName,
      habitService,
    }),
  );
  app.route(
    '/api/v1/stats',
    createStatsRoutes({
      authService,
      cookieName,
      statsService,
      aiCoachService,
    }),
  );
  app.route(
    '/api/v1/push',
    createPushRoutes({
      authService,
      cookieName,
      pushService,
    }),
  );

  // Static assets & SPA fallback when client build exists (production single-container)
  const resolvedStaticDir =
    deps.staticDir === false
      ? null
      : (deps.staticDir ??
        process.env.CLIENT_DIST_DIR ??
        path.resolve(__dirname, '../../client/dist'));

  const indexHtmlPath = resolvedStaticDir ? path.join(resolvedStaticDir, 'index.html') : null;
  const hasClientBuild =
    env.NODE_ENV !== 'test' && Boolean(indexHtmlPath && fs.existsSync(indexHtmlPath));

  if (hasClientBuild && resolvedStaticDir && indexHtmlPath) {
    const relativeRoot = path.relative(process.cwd(), resolvedStaticDir) || '.';
    const indexHtmlContent = fs.readFileSync(indexHtmlPath, 'utf-8');

    app.use('/assets/*', async (c, next) => {
      await next();
      if (c.res.status === 200) {
        c.header('Cache-Control', 'public, max-age=31536000, immutable');
      }
    });

    app.use('/icons/*', async (c, next) => {
      await next();
      if (c.res.status === 200) {
        c.header('Cache-Control', 'public, max-age=86400');
      }
    });

    app.use('/manifest.webmanifest', async (c, next) => {
      await next();
      if (c.res.status === 200) {
        c.header('Content-Type', 'application/manifest+json; charset=utf-8');
        c.header('Cache-Control', 'public, max-age=86400');
      }
    });

    app.use('/sw.js', async (c, next) => {
      await next();
      if (c.res.status === 200) {
        c.header('Cache-Control', 'no-cache');
      }
    });

    app.use('/', async (c, next) => {
      await next();
      if (c.res.status === 200) {
        c.header('Cache-Control', 'no-cache');
      }
    });

    app.use('/index.html', async (c, next) => {
      await next();
      if (c.res.status === 200) {
        c.header('Cache-Control', 'no-cache');
      }
    });

    app.use('/*', serveStatic({ root: relativeRoot }));

    app.get('*', (c, next) => {
      if (c.req.path.startsWith('/api/')) {
        return next();
      }
      c.header('Cache-Control', 'no-cache');
      return c.html(indexHtmlContent, 200);
    });
  }

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy tài nguyên yêu cầu',
          },
        },
        404,
      );
    }
    return c.text('Not Found', 404);
  });

  return app;
}
