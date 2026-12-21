import type { ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { logger, notifyErrorWebhook } from '../lib/logger.js';
import { REQUEST_ID_HEADER } from './requestLogger.js';

export const errorHandler: ErrorHandler = (err, c) => {
  const requestId = c.get('requestId' as never) as string | undefined;
  if (requestId) {
    c.header(REQUEST_ID_HEADER, requestId);
  }

  if (err instanceof AppError) {
    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      err.status,
    );
  }

  if (err instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_root';
      if (!details[key]) {
        details[key] = [];
      }
      details[key].push(issue.message);
    }

    return c.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: err.issues[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ',
          details,
        },
      },
      400,
    );
  }

  if (err instanceof HTTPException) {
    return c.json(
      {
        error: {
          code: 'HTTP_ERROR',
          message: err.message || 'Yêu cầu không hợp lệ',
        },
      },
      err.status,
    );
  }

  logger.error('Unhandled server error', {
    requestId,
    method: c.req.method,
    path: c.req.path,
    error: err,
  });
  void notifyErrorWebhook({
    requestId,
    method: c.req.method,
    path: c.req.path,
    message: err instanceof Error ? err.message : 'Unhandled server error',
    error: err,
  });

  return c.json(
    {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Đã có lỗi xảy ra trên hệ thống. Vui lòng thử lại sau.',
        ...(requestId ? { requestId } : {}),
      },
    },
    500,
  );
};
