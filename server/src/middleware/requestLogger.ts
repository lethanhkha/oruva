import crypto from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { logger as defaultLogger } from '../lib/logger.js';

export const REQUEST_ID_HEADER = 'X-Request-Id';
const VALID_REQUEST_ID_REGEX = /^[a-zA-Z0-9._-]{1,128}$/;

export interface RequestLoggerOptions {
  logger?: Pick<typeof defaultLogger, 'info' | 'warn' | 'error'>;
}

export function createRequestLoggerMiddleware(
  options: RequestLoggerOptions = {},
): MiddlewareHandler {
  const log = options.logger ?? defaultLogger;

  return async (c, next) => {
    const incomingId = c.req.header('x-request-id')?.trim();
    const requestId =
      incomingId && VALID_REQUEST_ID_REGEX.test(incomingId) ? incomingId : crypto.randomUUID();

    c.set('requestId' as never, requestId as never);
    c.header(REQUEST_ID_HEADER, requestId);

    const startMs = Date.now();
    await next();
    c.header(REQUEST_ID_HEADER, requestId);

    const path = c.req.path;
    if (!path.startsWith('/api/')) {
      return;
    }

    const status = c.res.status;
    if (path === '/api/v1/health' && status === 200) {
      return;
    }

    const durationMs = Date.now() - startMs;
    const meta = {
      requestId,
      method: c.req.method,
      path,
      status,
      durationMs,
    };

    if (status >= 500) {
      log.error('HTTP request error', meta);
    } else if (status >= 400) {
      log.warn('HTTP request warning', meta);
    } else {
      log.info('HTTP request completed', meta);
    }
  };
}
