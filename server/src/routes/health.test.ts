import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('GET /api/v1/health', () => {
  it('trả về 200 OK với { status: "ok", db: "connected" } khi PostgreSQL kết nối thành công', async () => {
    const app = createApp({
      health: {
        checkDb: async () => true,
      },
    });

    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: 'ok',
      db: 'connected',
    });
  });

  it('trả về 503 khi PostgreSQL không kết nối được', async () => {
    const app = createApp({
      health: {
        checkDb: async () => false,
      },
    });

    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      status: 'degraded',
      db: 'disconnected',
    });
  });

  it('trả về 404 chuẩn JSON cho API route không tồn tại', async () => {
    const app = createApp({
      health: {
        checkDb: async () => true,
      },
    });

    const res = await app.request('/api/v1/non-existent');
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('tự sinh X-Request-Id và giữ nguyên X-Request-Id do client gửi lên', async () => {
    const app = createApp({
      health: {
        checkDb: async () => true,
      },
    });

    const autoRes = await app.request('/api/v1/health');
    expect(autoRes.status).toBe(200);
    const generatedId = autoRes.headers.get('X-Request-Id');
    expect(generatedId).toBeTruthy();
    expect(generatedId!.length).toBeGreaterThan(8);

    const customId = 'trace-client-12345';
    const customRes = await app.request('/api/v1/health', {
      headers: { 'X-Request-Id': customId },
    });
    expect(customRes.status).toBe(200);
    expect(customRes.headers.get('X-Request-Id')).toBe(customId);
  });

  it('đính kèm requestId vào phản hồi lỗi 500 từ errorHandler', async () => {
    const app = createApp({
      health: {
        checkDb: async () => {
          throw new Error('DB driver crash');
        },
      },
    });

    const customId = 'err-trace-999';
    const res = await app.request('/api/v1/health', {
      headers: { 'X-Request-Id': customId },
    });
    expect(res.status).toBe(500);
    expect(res.headers.get('X-Request-Id')).toBe(customId);

    const body = (await res.json()) as {
      error: { code: string; requestId?: string };
    };
    expect(body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(body.error.requestId).toBe(customId);
  });
});
