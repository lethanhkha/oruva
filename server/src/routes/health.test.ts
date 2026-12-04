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
});
