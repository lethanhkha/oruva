import type { MiddlewareHandler } from 'hono';
import { getEnv } from '../config/env.js';
import { AppError } from '../lib/errors.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export type CsrfOriginOptions = {
  enforce?: boolean;
};

function extractOriginHost(headers: Headers): string | null {
  const origin = headers.get('origin');
  if (origin) {
    if (origin === 'null') return 'null';
    try {
      return new URL(origin).host.toLowerCase();
    } catch {
      return 'invalid';
    }
  }

  const referer = headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase();
    } catch {
      return 'invalid';
    }
  }

  return null;
}

export function createCsrfOriginMiddleware(options: CsrfOriginOptions = {}): MiddlewareHandler {
  return async (c, next) => {
    const shouldEnforce = options.enforce ?? getEnv().NODE_ENV === 'production';
    if (!shouldEnforce || !MUTATING_METHODS.has(c.req.method.toUpperCase())) {
      await next();
      return;
    }

    const requestOriginHost = extractOriginHost(c.req.raw.headers);
    if (requestOriginHost === null) {
      // Allow same-host non-browser / curl requests that omit Origin & Referer
      await next();
      return;
    }

    const targetHostRaw = c.req.header('x-forwarded-host') ?? c.req.header('host') ?? '';
    const targetHost = targetHostRaw.split(',')[0]?.trim().toLowerCase();

    if (!targetHost || requestOriginHost !== targetHost) {
      throw new AppError(
        403,
        'CSRF_ORIGIN_MISMATCH',
        'Yêu cầu bị từ chối do nguồn gốc không hợp lệ',
      );
    }

    await next();
  };
}
