import { Hono } from 'hono';
import { subscribePushSchema, unsubscribePushSchema } from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import { createRateLimitMiddleware } from '../middleware/rateLimit.js';
import type { AuthService } from '../services/authService.js';
import type { PushService } from '../services/pushService.js';

export type PushRouteDeps = {
  authService: AuthService;
  cookieName: string;
  pushService: PushService;
};

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'Dữ liệu gửi lên không đúng định dạng JSON');
  }
}

export function createPushRoutes(deps: PushRouteDeps) {
  const router = new Hono<{ Variables: AuthVariables }>();
  const requireAuth = createAuthMiddleware(deps.authService, deps.cookieName);

  const pushTestRateLimit = createRateLimitMiddleware({
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
    keyPrefix: 'push-test',
    keyGenerator: (c) => c.get('user')?.id ?? 'anon',
  });

  router.use('*', requireAuth);

  router.get('/status', async (c) => {
    const user = c.get('user');
    const status = await deps.pushService.getStatus(user.id);
    return c.json(status, 200);
  });

  router.post('/subscribe', async (c) => {
    const user = c.get('user');
    const body = await readJsonBody(c.req.raw);
    const parsed = subscribePushSchema.parse(body);
    const userAgent = c.req.header('user-agent')?.slice(0, 255) ?? null;

    const status = await deps.pushService.subscribe(user.id, parsed, userAgent);
    return c.json(status, 201);
  });

  router.delete('/subscribe', async (c) => {
    const user = c.get('user');
    const rawText = await c.req.text();
    let endpoint: string | undefined;

    if (rawText.trim().length > 0) {
      let body: unknown;
      try {
        body = JSON.parse(rawText);
      } catch {
        throw new AppError(400, 'INVALID_JSON', 'Dữ liệu gửi lên không đúng định dạng JSON');
      }
      const parsed = unsubscribePushSchema.parse(body);
      endpoint = parsed.endpoint;
    }

    const status = await deps.pushService.unsubscribe(user.id, endpoint);
    return c.json(status, 200);
  });

  router.post('/test', pushTestRateLimit, async (c) => {
    const user = c.get('user');
    const result = await deps.pushService.sendTestNotification(user.id);
    return c.json(result, 200);
  });

  return router;
}
