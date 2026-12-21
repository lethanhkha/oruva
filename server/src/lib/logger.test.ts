import { describe, expect, it, vi } from 'vitest';
import { createLogger, notifyErrorWebhook, redactSensitive } from './logger.js';

describe('Structured JSON Logger & Error Webhook', () => {
  it('ẩn các trường nhạy cảm (password, token, cookie, authorization, secret) khi redact', () => {
    const input = {
      user: 'asuna',
      password: 'my-secret-password',
      nested: {
        accessToken: 'abc.def.ghi',
        cookie: 'oruva_session=123',
        authorization: 'Bearer xyz',
        api_key: 'sk_live_123',
        safeField: 'visible',
      },
      items: [{ clientSecret: 'shhh', label: 'ok' }],
      err: new Error('Database timeout'),
    };

    const redacted = redactSensitive(input) as Record<string, unknown>;
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.user).toBe('asuna');

    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.accessToken).toBe('[REDACTED]');
    expect(nested.cookie).toBe('[REDACTED]');
    expect(nested.authorization).toBe('[REDACTED]');
    expect(nested.api_key).toBe('[REDACTED]');
    expect(nested.safeField).toBe('visible');

    const items = redacted.items as Array<Record<string, unknown>>;
    expect(items[0]?.clientSecret).toBe('[REDACTED]');
    expect(items[0]?.label).toBe('ok');

    const errObj = redacted.err as Record<string, unknown>;
    expect(errObj.name).toBe('Error');
    expect(errObj.message).toBe('Database timeout');
  });

  it('lọc log theo ngưỡng LOG_LEVEL và xuất JSON hợp lệ', () => {
    const lines: string[] = [];
    const log = createLogger({
      level: 'warn',
      sink: (_lvl, line) => lines.push(line),
    });

    log.info('ignored info');
    log.warn('warn event', { requestId: 'req-1', token: 'secret-token' });
    log.error('error event', { status: 500 });

    expect(lines).toHaveLength(2);
    const first = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(first.level).toBe('warn');
    expect(first.message).toBe('warn event');
    expect(first.requestId).toBe('req-1');
    expect(first.token).toBe('[REDACTED]');
    expect(typeof first.timestamp).toBe('string');

    const second = JSON.parse(lines[1]!) as Record<string, unknown>;
    expect(second.level).toBe('error');
    expect(second.status).toBe(500);
  });

  it('notifyErrorWebhook gửi POST JSON khi có URL và không throw nếu fetch thất bại', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () => new Response('ok', { status: 200 }));
    await notifyErrorWebhook(
      {
        requestId: 'req-500',
        method: 'POST',
        path: '/api/v1/habits',
        message: 'Unexpected failure',
        error: new Error('Boom'),
      },
      {
        webhookUrl: 'https://hooks.example.com/oruva',
        fetchImpl: mockFetch,
      },
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0]!;
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.requestId).toBe('req-500');
    expect(body.app).toBe('oruva');
    expect(String(body.content)).toContain('[Oruva 500]');

    const failingFetch = vi.fn<typeof fetch>(async () => {
      throw new Error('Network down');
    });
    await expect(
      notifyErrorWebhook(
        { message: 'Boom' },
        { webhookUrl: 'https://hooks.example.com/oruva', fetchImpl: failingFetch },
      ),
    ).resolves.toBeUndefined();
  });
});
