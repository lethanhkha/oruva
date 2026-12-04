import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { AuthUser } from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import type { AuthService } from '../services/authService.js';

export type AuthVariables = {
  user: AuthUser;
  sessionId: string;
  sessionToken: string;
};

export function createAuthMiddleware(
  authService: AuthService,
  cookieName: string,
): MiddlewareHandler<{ Variables: AuthVariables }> {
  return async (c, next) => {
    const rawToken = getCookie(c, cookieName);
    if (!rawToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục');
    }

    const sessionData = await authService.authenticateSession(rawToken);
    if (!sessionData) {
      throw new AppError(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ');
    }

    c.set('user', sessionData.user);
    c.set('sessionId', sessionData.sessionId);
    c.set('sessionToken', rawToken);

    await next();
  };
}
