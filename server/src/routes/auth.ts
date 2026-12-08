import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@oruva/shared';
import { getEnv } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import { createRateLimitMiddleware, type RateLimitOptions } from '../middleware/rateLimit.js';
import { createAuthService, type AuthService } from '../services/authService.js';

export type AuthRouteDeps = {
  authService?: AuthService;
  cookieName?: string;
  secureCookie?: boolean;
  rateLimit?: Partial<RateLimitOptions>;
};

const sessionIdParamSchema = z.string().uuid('Mã phiên đăng nhập không hợp lệ');

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'Dữ liệu gửi lên không đúng định dạng JSON');
  }
}

export function createAuthRoutes(deps: AuthRouteDeps = {}) {
  const env = getEnv();
  const authService =
    deps.authService ?? createAuthService({ sessionTtlDays: env.SESSION_TTL_DAYS });
  const cookieName = deps.cookieName ?? env.SESSION_COOKIE_NAME;
  const secureCookie = deps.secureCookie ?? env.NODE_ENV === 'production';

  const authRateLimit = createRateLimitMiddleware({
    maxRequests: deps.rateLimit?.maxRequests ?? 10,
    windowMs: deps.rateLimit?.windowMs ?? 15 * 60 * 1000,
    keyPrefix: 'auth',
  });

  const requireAuth = createAuthMiddleware(authService, cookieName);

  const router = new Hono<{ Variables: AuthVariables }>();

  router.post('/register', authRateLimit, async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = registerSchema.parse(body);
    const userAgent = c.req.header('user-agent') ?? null;

    const { user, rawToken } = await authService.register(parsed, userAgent);

    setCookie(c, cookieName, rawToken, {
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'Lax',
      path: '/',
      maxAge: authService.sessionTtlSeconds,
    });

    return c.json({ user }, 201);
  });

  router.post('/login', authRateLimit, async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = loginSchema.parse(body);
    const userAgent = c.req.header('user-agent') ?? null;

    const { user, rawToken } = await authService.login(parsed, userAgent);

    setCookie(c, cookieName, rawToken, {
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'Lax',
      path: '/',
      maxAge: authService.sessionTtlSeconds,
    });

    return c.json({ user }, 200);
  });

  router.post('/logout', requireAuth, async (c) => {
    const rawToken = c.get('sessionToken');
    await authService.logout(rawToken);

    deleteCookie(c, cookieName, {
      path: '/',
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'Lax',
    });

    return c.json({ ok: true }, 200);
  });

  router.get('/me', requireAuth, (c) => {
    const user = c.get('user');
    return c.json({ user }, 200);
  });

  router.patch('/me', requireAuth, async (c) => {
    const user = c.get('user');
    const body = await readJsonBody(c.req.raw);
    const parsed = updateProfileSchema.parse(body);

    const updated = await authService.updateProfile(user.id, parsed);
    return c.json({ user: updated }, 200);
  });

  router.post('/change-password', requireAuth, async (c) => {
    const user = c.get('user');
    const sessionId = c.get('sessionId');
    const body = await readJsonBody(c.req.raw);
    const parsed = changePasswordSchema.parse(body);

    await authService.changePassword(user.id, sessionId, parsed);
    return c.json({ ok: true }, 200);
  });

  router.get('/sessions', requireAuth, async (c) => {
    const user = c.get('user');
    const sessionId = c.get('sessionId');

    const sessions = await authService.listSessions(user.id, sessionId);
    return c.json({ sessions }, 200);
  });

  router.delete('/sessions/:id', requireAuth, async (c) => {
    const user = c.get('user');
    const sessionId = c.get('sessionId');
    const parsedId = sessionIdParamSchema.safeParse(c.req.param('id'));
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_SESSION_ID', 'Mã phiên đăng nhập không hợp lệ');
    }

    await authService.revokeSession(user.id, sessionId, parsedId.data);
    return c.json({ ok: true }, 200);
  });

  router.delete('/sessions', requireAuth, async (c) => {
    const user = c.get('user');
    const sessionId = c.get('sessionId');

    await authService.revokeOtherSessions(user.id, sessionId);
    return c.json({ ok: true }, 200);
  });

  return router;
}
