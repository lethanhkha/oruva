import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AuthUser } from '@oruva/shared';
import { createApp } from '../app.js';
import type {
  AuthRepository,
  StoredSession,
  StoredUser,
} from '../repositories/authRepository.js';
import { createAuthService } from '../services/authService.js';

function createInMemoryAuthRepository(): AuthRepository & {
  sessions: Map<string, StoredSession>;
  users: Map<string, StoredUser>;
} {
  const users = new Map<string, StoredUser>();
  const sessions = new Map<string, StoredSession>();

  return {
    users,
    sessions,

    async findUserByEmail(email) {
      for (const user of users.values()) {
        if (user.email === email) return user;
      }
      return null;
    },

    async findUserById(id) {
      return users.get(id) ?? null;
    },

    async createUser(input) {
      const now = new Date();
      const user: StoredUser = {
        id: crypto.randomUUID(),
        email: input.email,
        passwordHash: input.passwordHash,
        displayName: input.displayName,
        timezone: input.timezone,
        themePreference: 'system',
        avatarColor: 'emerald',
        avatarEmoji: null,
        createdAt: now,
        updatedAt: now,
      };
      users.set(user.id, user);
      return user;
    },

    async updateUserProfile(userId, input) {
      const user = users.get(userId);
      if (!user) return null;
      const updated: StoredUser = {
        ...user,
        displayName: input.displayName ?? user.displayName,
        timezone: input.timezone ?? user.timezone,
        themePreference: input.themePreference ?? user.themePreference,
        avatarColor: input.avatarColor ?? user.avatarColor,
        avatarEmoji: input.avatarEmoji !== undefined ? input.avatarEmoji : user.avatarEmoji,
        updatedAt: new Date(),
      };
      users.set(userId, updated);
      return updated;
    },

    async updateUserPassword(userId, passwordHash) {
      const user = users.get(userId);
      if (!user) return;
      users.set(userId, { ...user, passwordHash, updatedAt: new Date() });
    },

    async createSession(input) {
      const session: StoredSession = {
        id: crypto.randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        userAgent: input.userAgent,
        expiresAt: input.expiresAt,
        createdAt: new Date(),
      };
      sessions.set(session.tokenHash, session);
      return session;
    },

    async findSessionWithUserByTokenHash(tokenHash) {
      const session = sessions.get(tokenHash);
      if (!session) return null;
      const user = users.get(session.userId);
      if (!user) return null;
      return { session, user };
    },

    async deleteSessionByTokenHash(tokenHash) {
      sessions.delete(tokenHash);
    },

    async deleteOtherSessionsForUser(userId, keepSessionId) {
      for (const [hash, session] of sessions.entries()) {
        if (session.userId === userId && session.id !== keepSessionId) {
          sessions.delete(hash);
        }
      }
    },
  };
}

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/oruva_session=([^;]+)/);
  return match?.[1] ?? '';
}

function setupTestApp(maxRequests = 10) {
  const repo = createInMemoryAuthRepository();
  const authService = createAuthService({
    repo,
    bcryptRounds: 4, // Fast rounds for test suite
    sessionTtlDays: 30,
  });

  const app = createApp({
    health: { checkDb: async () => true },
    auth: {
      authService,
      cookieName: 'oruva_session',
      secureCookie: false,
      rateLimit: { maxRequests, windowMs: 15 * 60 * 1000 },
    },
  });

  return { app, repo };
}

describe('Auth API Integration Tests (TC-04 .. TC-07)', () => {
  it('TC-04: Đăng ký hợp lệ tạo user + Set HttpOnly cookie; đăng ký trùng email trả 409 tiếng Việt', async () => {
    const { app, repo } = setupTestApp();

    const registerRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: '  MinhAnh@Example.com ',
        password: 'Password123!',
        displayName: 'Minh Anh',
      }),
    });

    expect(registerRes.status).toBe(201);
    const setCookieHeader = registerRes.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('oruva_session=');
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Lax');

    const body = (await registerRes.json()) as { user: AuthUser };
    expect(body.user.email).toBe('minhanh@example.com');
    expect(body.user.displayName).toBe('Minh Anh');
    expect(body.user.timezone).toBe('Asia/Ho_Chi_Minh');
    expect('passwordHash' in body.user).toBe(false);

    // Đảm bảo DB chỉ lưu SHA-256 hash chứ không lưu raw token
    const rawToken = extractSessionCookie(registerRes);
    expect(rawToken.length).toBeGreaterThanOrEqual(64);
    expect(repo.sessions.has(rawToken)).toBe(false);
    expect(repo.sessions.size).toBe(1);

    // Đăng ký trùng email (khác hoa/thường) -> 409 Conflict
    const dupRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'minhanh@example.com',
        password: 'AnotherPassword123!',
        displayName: 'Minh Anh 2',
      }),
    });

    expect(dupRes.status).toBe(409);
    const dupBody = (await dupRes.json()) as {
      error: { code: string; message: string; details?: Record<string, string[]> };
    };
    expect(dupBody.error.code).toBe('EMAIL_EXISTS');
    expect(dupBody.error.message).toContain('Email này đã được sử dụng');
    expect(dupBody.error.details?.email?.[0]).toContain('Email này đã được sử dụng');
  });

  it('TC-05: Đăng nhập sai mật khẩu trả 401 tiếng Việt; vượt ngưỡng rate-limit trả 429', async () => {
    const { app } = setupTestApp(3);

    // Tạo tài khoản từ IP khác để không tiêu quota của IP test
    await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '10.0.0.1',
      },
      body: JSON.stringify({
        email: 'user@oruva.vn',
        password: 'CorrectPassword123',
        displayName: 'Người Dùng',
      }),
    });

    for (let i = 0; i < 3; i++) {
      const res = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '203.0.113.50',
        },
        body: JSON.stringify({
          email: 'user@oruva.vn',
          password: 'WrongPassword',
        }),
      });
      expect(res.status).toBe(401);
      const err = (await res.json()) as { error: { code: string; message: string } };
      expect(err.error.code).toBe('INVALID_CREDENTIALS');
      expect(err.error.message).toBe('Email hoặc mật khẩu không chính xác');
    }

    // Lần thứ 4 vượt ngưỡng 3 -> 429 Too Many Requests
    const rateLimitedRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.50',
      },
      body: JSON.stringify({
        email: 'user@oruva.vn',
        password: 'WrongPassword',
      }),
    });

    expect(rateLimitedRes.status).toBe(429);
    const rateBody = (await rateLimitedRes.json()) as { error: { code: string } };
    expect(rateBody.error.code).toBe('RATE_LIMITED');
  });

  it('TC-06: Hai thiết bị giữ phiên độc lập; đổi tên & theme ở máy 1, máy 2 tải lại thấy khớp', async () => {
    const { app } = setupTestApp();

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'user-agent': 'Desktop Chrome' },
      body: JSON.stringify({
        email: 'sync@oruva.vn',
        password: 'SyncPassword123',
        displayName: 'Khả',
      }),
    });
    const device1Token = extractSessionCookie(regRes);

    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'user-agent': 'iPhone Safari' },
      body: JSON.stringify({
        email: 'sync@oruva.vn',
        password: 'SyncPassword123',
      }),
    });
    const device2Token = extractSessionCookie(loginRes);

    expect(device1Token).not.toBe(device2Token);

    // Máy 1 cập nhật tên hiển thị và themePreference
    const patchRes = await app.request('/api/v1/auth/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${device1Token}`,
      },
      body: JSON.stringify({
        displayName: 'Thanh Khả',
        themePreference: 'dark',
        timezone: 'Asia/Tokyo',
        avatarColor: 'indigo',
        avatarEmoji: '🦊',
      }),
    });
    expect(patchRes.status).toBe(200);

    // Máy 2 gọi GET /me thấy cập nhật khớp 100%
    const meDevice2 = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${device2Token}` },
    });
    expect(meDevice2.status).toBe(200);
    const body2 = (await meDevice2.json()) as { user: AuthUser };
    expect(body2.user.displayName).toBe('Thanh Khả');
    expect(body2.user.themePreference).toBe('dark');
    expect(body2.user.timezone).toBe('Asia/Tokyo');
    expect(body2.user.avatarColor).toBe('indigo');
    expect(body2.user.avatarEmoji).toBe('🦊');

    // Reset avatarEmoji về null (hiển thị chữ cái đầu)
    const resetAvatarRes = await app.request('/api/v1/auth/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${device1Token}`,
      },
      body: JSON.stringify({ avatarEmoji: null }),
    });
    expect(resetAvatarRes.status).toBe(200);
    const resetBody = (await resetAvatarRes.json()) as { user: AuthUser };
    expect(resetBody.user.avatarEmoji).toBeNull();
    expect(resetBody.user.avatarColor).toBe('indigo');
  });

  it('TC-07: Đăng xuất xóa session trong DB, clear cookie và /me trả 401', async () => {
    const { app, repo } = setupTestApp();

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'logout@oruva.vn',
        password: 'LogoutPassword123',
        displayName: 'An',
      }),
    });
    const token = extractSessionCookie(regRes);
    expect(repo.sessions.size).toBe(1);

    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Cookie: `oruva_session=${token}` },
    });
    expect(logoutRes.status).toBe(200);
    expect(repo.sessions.size).toBe(0);
    expect(logoutRes.headers.get('set-cookie') ?? '').toContain('Max-Age=0');

    const meAfterLogout = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${token}` },
    });
    expect(meAfterLogout.status).toBe(401);
  });

  it('Đổi mật khẩu thành công giữ nguyên phiên hiện tại và thu hồi phiên thiết bị khác', async () => {
    const { app } = setupTestApp();

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'pw@oruva.vn',
        password: 'OldPassword123',
        displayName: 'Bảo',
      }),
    });
    const session1 = extractSessionCookie(regRes);

    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'pw@oruva.vn',
        password: 'OldPassword123',
      }),
    });
    const session2 = extractSessionCookie(loginRes);

    const changeRes = await app.request('/api/v1/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${session1}`,
      },
      body: JSON.stringify({
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456',
      }),
    });
    expect(changeRes.status).toBe(200);

    // Phiên 1 vẫn sống, phiên 2 bị thu hồi
    const me1 = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(me1.status).toBe(200);

    const me2 = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${session2}` },
    });
    expect(me2.status).toBe(401);
  });
});
