import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { getEnv } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRoutes, type AuthRouteDeps } from './routes/auth.js';
import { createHabitRoutes } from './routes/habits.js';
import { createHealthRoute, type HealthDeps } from './routes/health.js';
import { createTodayRoutes } from './routes/today.js';
import { createAuthService } from './services/authService.js';
import { createHabitService, type HabitService } from './services/habitService.js';

export type AppDeps = {
  health?: HealthDeps;
  auth?: AuthRouteDeps;
  habitService?: HabitService;
};

export function createApp(deps: AppDeps = {}) {
  const app = new Hono();
  const env = getEnv();

  const authService =
    deps.auth?.authService ?? createAuthService({ sessionTtlDays: env.SESSION_TTL_DAYS });
  const cookieName = deps.auth?.cookieName ?? env.SESSION_COOKIE_NAME;
  const habitService = deps.habitService ?? createHabitService();

  app.use('*', secureHeaders());
  app.onError(errorHandler);

  app.route('/api/v1/health', createHealthRoute(deps.health));
  app.route(
    '/api/v1/auth',
    createAuthRoutes({
      ...deps.auth,
      authService,
      cookieName,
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
