import type { Context, MiddlewareHandler } from 'hono';

export type RateLimitOptions = {
  maxRequests: number;
  windowMs: number;
  keyPrefix?: string;
  keyGenerator?: (c: Context) => string;
};

type Bucket = {
  count: number;
  resetAt: number;
};

function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

export function createRateLimitMiddleware(options: RateLimitOptions): MiddlewareHandler {
  const buckets = new Map<string, Bucket>();
  const prefix = options.keyPrefix ?? 'rl';

  return async (c, next) => {
    const now = Date.now();
    const rawKey = options.keyGenerator ? options.keyGenerator(c) : getClientIp(c.req.raw.headers);
    const key = `${prefix}:${rawKey}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      c.header('Retry-After', String(retryAfterSeconds));
      return c.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.',
          },
        },
        429,
      );
    }

    // Periodic lightweight cleanup to prevent unbounded growth
    if (buckets.size > 1000) {
      for (const [entryKey, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(entryKey);
        }
      }
    }

    await next();
  };
}
