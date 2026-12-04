import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRoutes, type AuthRouteDeps } from './routes/auth.js';
import { createHealthRoute, type HealthDeps } from './routes/health.js';

export type AppDeps = {
  health?: HealthDeps;
  auth?: AuthRouteDeps;
};

export function createApp(deps: AppDeps = {}) {
  const app = new Hono();

  app.use('*', secureHeaders());
  app.onError(errorHandler);

  app.route('/api/v1/health', createHealthRoute(deps.health));
  app.route('/api/v1/auth', createAuthRoutes(deps.auth));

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
