export type LogLevel = 'info' | 'warn' | 'error';

const LOG_LEVEL_WEIGHT: Record<LogLevel, number> = {
  info: 1,
  warn: 2,
  error: 3,
};

const SENSITIVE_KEY_PATTERN = /password|token|cookie|authorization|secret|apikey|api_key/i;
const MAX_REDACT_DEPTH = 6;

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth >= MAX_REDACT_DEPTH) return '[MaxDepth]';

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(value.stack ? { stack: value.stack } : {}),
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }

  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        result[key] = '[REDACTED]';
      } else {
        result[key] = redactSensitive(val, depth + 1);
      }
    }
    return result;
  }

  return value;
}

export type LoggerSink = (level: LogLevel, line: string) => void;

export interface CreateLoggerOptions {
  level?: LogLevel;
  sink?: LoggerSink;
  silent?: boolean;
}

function defaultSink(level: LogLevel, line: string): void {
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function resolveDefaultLogLevel(): LogLevel {
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (raw === 'warn' || raw === 'error' || raw === 'info') {
    return raw;
  }
  return 'info';
}

export function createLogger(options: CreateLoggerOptions = {}) {
  const minLevel = options.level ?? resolveDefaultLogLevel();
  const sink = options.sink ?? defaultSink;
  const isSilent = options.sink ? false : (options.silent ?? process.env.NODE_ENV === 'test');

  const log = (level: LogLevel, message: string, meta?: Record<string, unknown>): void => {
    if (isSilent) return;
    if (LOG_LEVEL_WEIGHT[level] < LOG_LEVEL_WEIGHT[minLevel]) return;

    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (meta) {
      const redactedMeta = redactSensitive(meta) as Record<string, unknown>;
      for (const [key, val] of Object.entries(redactedMeta)) {
        if (val !== undefined) {
          entry[key] = val;
        }
      }
    }

    sink(level, JSON.stringify(entry));
  };

  return {
    info: (message: string, meta?: Record<string, unknown>) => log('info', message, meta),
    warn: (message: string, meta?: Record<string, unknown>) => log('warn', message, meta),
    error: (message: string, meta?: Record<string, unknown>) => log('error', message, meta),
  };
}

export const logger = createLogger();

export interface ErrorWebhookPayload {
  requestId?: string;
  method?: string;
  path?: string;
  message: string;
  error?: unknown;
}

export interface NotifyErrorWebhookOptions {
  webhookUrl?: string;
  fetchImpl?: typeof fetch;
}

export async function notifyErrorWebhook(
  payload: ErrorWebhookPayload,
  options: NotifyErrorWebhookOptions = {},
): Promise<void> {
  const webhookUrl = (options.webhookUrl ?? process.env.ERROR_WEBHOOK_URL ?? '').trim();
  if (!webhookUrl) return;

  const fetchFn = options.fetchImpl ?? fetch;
  const timestamp = new Date().toISOString();
  const safeError = redactSensitive(payload.error);
  const errorMessage =
    safeError && typeof safeError === 'object' && 'message' in safeError
      ? String((safeError as { message: unknown }).message)
      : payload.message;

  const summary = [
    `[Oruva 500] ${payload.method ?? 'HTTP'} ${payload.path ?? '/'}`,
    payload.requestId ? `requestId=${payload.requestId}` : null,
    errorMessage,
  ]
    .filter(Boolean)
    .join(' | ');

  try {
    await fetchFn(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: summary,
        text: summary,
        app: 'oruva',
        level: 'error',
        requestId: payload.requestId ?? null,
        method: payload.method ?? null,
        path: payload.path ?? null,
        message: payload.message,
        error: safeError ?? null,
        timestamp,
      }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // Never throw from error webhook delivery
  }
}
