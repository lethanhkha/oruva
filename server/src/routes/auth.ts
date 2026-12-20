import crypto from 'node:crypto';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '@oruva/shared';
import { getEnv } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import { createRateLimitMiddleware, type RateLimitOptions } from '../middleware/rateLimit.js';
import {
  createAuthService,
  type AuthService,
  type GoogleOAuthProfile,
} from '../services/authService.js';

export type GoogleTokenExchanger = (params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}) => Promise<GoogleOAuthProfile>;

export type AuthRouteDeps = {
  authService?: AuthService;
  cookieName?: string;
  secureCookie?: boolean;
  rateLimit?: Partial<RateLimitOptions>;
  googleClientId?: string;
  googleClientSecret?: string;
  appUrl?: string;
  emailEnabled?: boolean;
  googleTokenExchanger?: GoogleTokenExchanger;
};

const OAUTH_STATE_COOKIE = 'oruva_oauth_state';
const sessionIdParamSchema = z.string().uuid('Mã phiên đăng nhập không hợp lệ');

function toBase64Url(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function defaultGoogleTokenExchanger(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<GoogleOAuthProfile> {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: params.code,
      client_id: params.clientId,
      client_secret: params.clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: params.codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google token exchange failed: ${tokenRes.status}`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error('Google token response missing access_token');
  }

  const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userInfoRes.ok) {
    throw new Error(`Google userinfo failed: ${userInfoRes.status}`);
  }

  const profile = (await userInfoRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
    email_verified?: boolean;
  };
  if (!profile.sub || !profile.email) {
    throw new Error('Google profile missing sub or email');
  }

  return {
    sub: profile.sub,
    email: profile.email,
    name: profile.name ?? '',
    emailVerified: Boolean(profile.email_verified),
  };
}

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
  const googleClientId = (deps.googleClientId ?? env.GOOGLE_CLIENT_ID).trim();
  const googleClientSecret = (deps.googleClientSecret ?? env.GOOGLE_CLIENT_SECRET).trim();
  const googleEnabled = Boolean(googleClientId && googleClientSecret);
  const emailEnabled = deps.emailEnabled ?? Boolean(env.RESEND_API_KEY);
  const appUrl = (deps.appUrl ?? env.APP_URL).replace(/\/+$/, '');
  const exchangeGoogleToken = deps.googleTokenExchanger ?? defaultGoogleTokenExchanger;

  const authRateLimit = createRateLimitMiddleware({
    maxRequests: deps.rateLimit?.maxRequests ?? 10,
    windowMs: deps.rateLimit?.windowMs ?? 15 * 60 * 1000,
    keyPrefix: 'auth',
  });

  const passwordChangeRateLimit = createRateLimitMiddleware({
    maxRequests: deps.rateLimit?.maxRequests ?? 5,
    windowMs: deps.rateLimit?.windowMs ?? 15 * 60 * 1000,
    keyPrefix: 'auth-pw',
  });

  const forgotPasswordRateLimit = createRateLimitMiddleware({
    maxRequests: deps.rateLimit?.maxRequests ?? 5,
    windowMs: deps.rateLimit?.windowMs ?? 15 * 60 * 1000,
    keyPrefix: 'auth-forgot',
  });

  const resendVerifyRateLimit = createRateLimitMiddleware({
    maxRequests: deps.rateLimit?.maxRequests ?? 3,
    windowMs: deps.rateLimit?.windowMs ?? 15 * 60 * 1000,
    keyPrefix: 'auth-verify-resend',
    keyGenerator: (c) => c.get('user')?.id ?? 'anon',
  });

  const requireAuth = createAuthMiddleware(authService, cookieName);

  const router = new Hono<{ Variables: AuthVariables }>();

  router.get('/providers', (c) => {
    return c.json({ googleEnabled, emailEnabled }, 200);
  });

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

  router.post('/change-password', requireAuth, passwordChangeRateLimit, async (c) => {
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

  router.post('/forgot-password', forgotPasswordRateLimit, async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = forgotPasswordSchema.parse(body);

    try {
      await authService.requestPasswordReset(parsed.email);
    } catch (error) {
      console.error('[oruva] Failed to process forgot-password:', error);
    }

    return c.json(
      {
        ok: true,
        message: 'Nếu email tồn tại trên hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi.',
      },
      200,
    );
  });

  router.post('/reset-password', authRateLimit, async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = resetPasswordSchema.parse(body);
    await authService.resetPassword(parsed);
    return c.json({ ok: true }, 200);
  });

  router.post('/verify-email', authRateLimit, async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = verifyEmailSchema.parse(body);
    await authService.verifyEmail(parsed.token);
    return c.json({ ok: true }, 200);
  });

  router.post('/resend-verification', requireAuth, resendVerifyRateLimit, async (c) => {
    const user = c.get('user');
    const result = await authService.resendVerificationEmail(user.id);
    return c.json({ ok: true, alreadyVerified: result.alreadyVerified }, 200);
  });

  router.delete('/me', requireAuth, passwordChangeRateLimit, async (c) => {
    const user = c.get('user');
    const body = await readJsonBody(c.req.raw);
    const parsed = deleteAccountSchema.parse(body);

    await authService.deleteAccount(user.id, parsed);

    deleteCookie(c, cookieName, {
      path: '/',
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'Lax',
    });

    return c.json({ ok: true }, 200);
  });

  router.get('/google', (c) => {
    if (!googleEnabled) {
      throw new AppError(503, 'OAUTH_NOT_CONFIGURED', 'Đăng nhập Google chưa được kích hoạt');
    }

    const state = toBase64Url(crypto.randomBytes(24));
    const codeVerifier = toBase64Url(crypto.randomBytes(32));
    const codeChallenge = toBase64Url(crypto.createHash('sha256').update(codeVerifier).digest());
    const redirectUri = `${appUrl}/api/v1/auth/google/callback`;

    setCookie(c, OAUTH_STATE_COOKIE, JSON.stringify({ state, codeVerifier }), {
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'Lax',
      path: '/api/v1/auth/google',
      maxAge: 600,
    });

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', googleClientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('prompt', 'select_account');

    return c.redirect(authUrl.toString(), 302);
  });

  router.get('/google/callback', async (c) => {
    if (!googleEnabled) {
      return c.redirect(`${appUrl}/login?error=oauth_failed`, 302);
    }

    const code = c.req.query('code');
    const state = c.req.query('state');
    const rawCookie = getCookie(c, OAUTH_STATE_COOKIE);

    deleteCookie(c, OAUTH_STATE_COOKIE, {
      path: '/api/v1/auth/google',
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'Lax',
    });

    if (!code || !state || !rawCookie) {
      return c.redirect(`${appUrl}/login?error=oauth_failed`, 302);
    }

    let parsedState: { state?: string; codeVerifier?: string };
    try {
      parsedState = JSON.parse(rawCookie) as { state?: string; codeVerifier?: string };
    } catch {
      return c.redirect(`${appUrl}/login?error=oauth_failed`, 302);
    }

    if (!parsedState.state || parsedState.state !== state || !parsedState.codeVerifier) {
      return c.redirect(`${appUrl}/login?error=oauth_failed`, 302);
    }

    try {
      const redirectUri = `${appUrl}/api/v1/auth/google/callback`;
      const profile = await exchangeGoogleToken({
        code,
        codeVerifier: parsedState.codeVerifier,
        redirectUri,
        clientId: googleClientId,
        clientSecret: googleClientSecret,
      });

      const userAgent = c.req.header('user-agent') ?? null;
      const { rawToken } = await authService.authenticateWithGoogle(profile, userAgent);

      setCookie(c, cookieName, rawToken, {
        httpOnly: true,
        secure: secureCookie,
        sameSite: 'Lax',
        path: '/',
        maxAge: authService.sessionTtlSeconds,
      });

      return c.redirect(`${appUrl}/`, 302);
    } catch (error) {
      console.error('[oruva] Google OAuth callback failed:', error);
      return c.redirect(`${appUrl}/login?error=oauth_failed`, 302);
    }
  });

  return router;
}
