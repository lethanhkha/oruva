import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AuthSessionDto, AuthUser } from '@oruva/shared';
import { createApp } from '../app.js';
import type {
  AuthRepository,
  AuthTokenType,
  StoredAuthToken,
  StoredSession,
  StoredUser,
} from '../repositories/authRepository.js';
import { createAuthService } from '../services/authService.js';
import { createEmailService, type EmailPayload } from '../services/emailService.js';

function createInMemoryAuthRepository(): AuthRepository & {
  sessions: Map<string, StoredSession>;
  users: Map<string, StoredUser>;
  tokens: Map<string, StoredAuthToken>;
} {
  const users = new Map<string, StoredUser>();
  const sessions = new Map<string, StoredSession>();
  const tokens = new Map<string, StoredAuthToken>();
  const oauthMap = new Map<string, string>();

  return {
    users,
    sessions,
    tokens,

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
        emailVerifiedAt: input.emailVerifiedAt ?? null,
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

    async markEmailVerified(userId, verifiedAt) {
      const user = users.get(userId);
      if (!user) return;
      users.set(userId, { ...user, emailVerifiedAt: verifiedAt, updatedAt: new Date() });
    },

    async deleteUser(userId) {
      const existed = users.delete(userId);
      for (const [hash, session] of sessions.entries()) {
        if (session.userId === userId) sessions.delete(hash);
      }
      for (const [hash, token] of tokens.entries()) {
        if (token.userId === userId) tokens.delete(hash);
      }
      return existed;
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

    async deleteAllSessionsForUser(userId) {
      for (const [hash, session] of sessions.entries()) {
        if (session.userId === userId) {
          sessions.delete(hash);
        }
      }
    },

    async listActiveSessionsForUser(userId, now = new Date()) {
      const result: StoredSession[] = [];
      for (const session of sessions.values()) {
        if (session.userId === userId && session.expiresAt.getTime() > now.getTime()) {
          result.push(session);
        }
      }
      return result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async deleteSessionByIdForUser(userId, sessionId) {
      for (const [hash, session] of sessions.entries()) {
        if (session.userId === userId && session.id === sessionId) {
          sessions.delete(hash);
          return true;
        }
      }
      return false;
    },

    async deleteExpiredSessions(now = new Date()) {
      let removed = 0;
      for (const [hash, session] of sessions.entries()) {
        if (session.expiresAt.getTime() <= now.getTime()) {
          sessions.delete(hash);
          removed += 1;
        }
      }
      return removed;
    },

    async createAuthToken(input) {
      const token: StoredAuthToken = {
        id: crypto.randomUUID(),
        userId: input.userId,
        type: input.type,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        usedAt: null,
        createdAt: new Date(),
      };
      tokens.set(token.tokenHash, token);
      return token;
    },

    async findValidAuthToken(tokenHash, type: AuthTokenType, now = new Date()) {
      const token = tokens.get(tokenHash);
      if (!token || token.type !== type || token.usedAt !== null) return null;
      if (token.expiresAt.getTime() <= now.getTime()) return null;
      return token;
    },

    async markAuthTokenUsed(tokenId, usedAt) {
      for (const [hash, token] of tokens.entries()) {
        if (token.id === tokenId) {
          tokens.set(hash, { ...token, usedAt });
        }
      }
    },

    async invalidateAuthTokensForUser(userId, type: AuthTokenType) {
      const now = new Date();
      for (const [hash, token] of tokens.entries()) {
        if (token.userId === userId && token.type === type && token.usedAt === null) {
          tokens.set(hash, { ...token, usedAt: now });
        }
      }
    },

    async deleteExpiredAuthTokens(now = new Date()) {
      let removed = 0;
      for (const [hash, token] of tokens.entries()) {
        if (token.expiresAt.getTime() <= now.getTime()) {
          tokens.delete(hash);
          removed += 1;
        }
      }
      return removed;
    },

    async findUserByOAuthAccount(provider, providerAccountId) {
      const userId = oauthMap.get(`${provider}:${providerAccountId}`);
      return userId ? (users.get(userId) ?? null) : null;
    },

    async linkOAuthAccount(input) {
      oauthMap.set(`${input.provider}:${input.providerAccountId}`, input.userId);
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

  it('Quản lý phiên đang hoạt động: liệt kê đúng thứ tự, lọc phiên hết hạn và thu hồi từng phiên hoặc tất cả phiên khác', async () => {
    const { app, repo } = setupTestApp();

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'user-agent': 'Desktop Chrome' },
      body: JSON.stringify({
        email: 'devices@oruva.vn',
        password: 'DevicePassword123',
        displayName: 'Thiết Bị',
      }),
    });
    const session1 = extractSessionCookie(regRes);
    const { user: userA } = (await regRes.json()) as { user: AuthUser };

    const login2Res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'user-agent': 'iPhone Safari' },
      body: JSON.stringify({
        email: 'devices@oruva.vn',
        password: 'DevicePassword123',
      }),
    });
    const session2 = extractSessionCookie(login2Res);

    const login3Res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'user-agent': 'Android Firefox' },
      body: JSON.stringify({
        email: 'devices@oruva.vn',
        password: 'DevicePassword123',
      }),
    });
    const session3 = extractSessionCookie(login3Res);

    // Chèn thêm 1 session đã hết hạn để kiểm tra bộ lọc & dọn dẹp
    repo.sessions.set('expired-hash', {
      id: crypto.randomUUID(),
      userId: userA.id,
      tokenHash: 'expired-hash',
      userAgent: 'Old Browser',
      expiresAt: new Date(Date.now() - 60_000),
      createdAt: new Date(Date.now() - 120_000),
    });

    // Liệt kê phiên từ thiết bị 1: chỉ trả 3 phiên còn hạn và phiên hiện tại đứng đầu
    const listRes = await app.request('/api/v1/auth/sessions', {
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { sessions: AuthSessionDto[] };
    expect(listBody.sessions).toHaveLength(3);
    expect(listBody.sessions[0]?.isCurrent).toBe(true);
    expect(listBody.sessions[0]?.userAgent).toBe('Desktop Chrome');

    // Không thể tự thu hồi phiên hiện tại qua DELETE /sessions/:id
    const selfRevokeRes = await app.request(`/api/v1/auth/sessions/${listBody.sessions[0]!.id}`, {
      method: 'DELETE',
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(selfRevokeRes.status).toBe(400);
    const selfRevokeBody = (await selfRevokeRes.json()) as { error: { code: string } };
    expect(selfRevokeBody.error.code).toBe('CANNOT_REVOKE_CURRENT_SESSION');

    // ID không phải UUID -> 400 INVALID_SESSION_ID
    const invalidIdRes = await app.request('/api/v1/auth/sessions/not-a-uuid', {
      method: 'DELETE',
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(invalidIdRes.status).toBe(400);
    const invalidIdBody = (await invalidIdRes.json()) as { error: { code: string } };
    expect(invalidIdBody.error.code).toBe('INVALID_SESSION_ID');

    // Thu hồi riêng phiên iPhone Safari (session2)
    const iphoneSession = listBody.sessions.find((s) => s.userAgent === 'iPhone Safari')!;
    const revokeOneRes = await app.request(`/api/v1/auth/sessions/${iphoneSession.id}`, {
      method: 'DELETE',
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(revokeOneRes.status).toBe(200);

    const me2 = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${session2}` },
    });
    expect(me2.status).toBe(401);

    // User B không thể thu hồi phiên của User A (trả 404 SESSION_NOT_FOUND)
    const userBReg = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'userb@oruva.vn',
        password: 'UserBPassword123',
        displayName: 'User B',
      }),
    });
    const tokenB = extractSessionCookie(userBReg);
    const androidSession = listBody.sessions.find((s) => s.userAgent === 'Android Firefox')!;
    const crossRevokeRes = await app.request(`/api/v1/auth/sessions/${androidSession.id}`, {
      method: 'DELETE',
      headers: { Cookie: `oruva_session=${tokenB}` },
    });
    expect(crossRevokeRes.status).toBe(404);
    const crossBody = (await crossRevokeRes.json()) as { error: { code: string } };
    expect(crossBody.error.code).toBe('SESSION_NOT_FOUND');

    // Thu hồi toàn bộ các phiên khác từ thiết bị 1 -> session3 bị đá, session1 vẫn sống
    const revokeAllOtherRes = await app.request('/api/v1/auth/sessions', {
      method: 'DELETE',
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(revokeAllOtherRes.status).toBe(200);

    const me1After = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${session1}` },
    });
    expect(me1After.status).toBe(200);

    const me3After = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${session3}` },
    });
    expect(me3After.status).toBe(401);

    // Chèn thêm 1 session đã hết hạn để kiểm tra dọn phiên hết hạn
    repo.sessions.set('expired-hash-2', {
      id: crypto.randomUUID(),
      userId: userA.id,
      tokenHash: 'expired-hash-2',
      userAgent: 'Expired Browser',
      expiresAt: new Date(Date.now() - 60_000),
      createdAt: new Date(Date.now() - 120_000),
    });

    const authService = createAuthService({ repo, bcryptRounds: 4 });
    const removedCount = await authService.cleanupExpiredSessions();
    expect(removedCount).toBe(1);
    expect(repo.sessions.has('expired-hash-2')).toBe(false);
  });

  it('Phase 2: Quên mật khẩu & Đặt lại mật khẩu thu hồi toàn bộ phiên cũ và cho phép đăng nhập mật khẩu mới', async () => {
    const sentEmails: EmailPayload[] = [];
    const repo = createInMemoryAuthRepository();
    const emailService = createEmailService({
      sender: async (payload) => {
        sentEmails.push(payload);
      },
    });
    const authService = createAuthService({
      repo,
      emailService,
      appUrl: 'https://oruva.test',
      bcryptRounds: 4,
    });
    const app = createApp({
      auth: {
        authService,
        cookieName: 'oruva_session',
        secureCookie: false,
        rateLimit: { maxRequests: 100 },
      },
    });

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'reset@oruva.vn',
        password: 'OldPassword123',
        displayName: 'Reset User',
      }),
    });
    const oldSession = extractSessionCookie(regRes);

    // Anti-enumeration: non-existent email still returns 200
    const unknownForgot = await app.request('/api/v1/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@oruva.vn' }),
    });
    expect(unknownForgot.status).toBe(200);

    const forgotRes = await app.request('/api/v1/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reset@oruva.vn' }),
    });
    expect(forgotRes.status).toBe(200);

    const resetEmail = sentEmails.find((e) => e.subject.includes('Đặt lại mật khẩu'));
    expect(resetEmail).toBeDefined();
    const tokenMatch = resetEmail!.text.match(/token=([a-f0-9]+)/);
    expect(tokenMatch?.[1]).toBeTruthy();

    const resetRes = await app.request('/api/v1/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tokenMatch![1], newPassword: 'NewPassword456' }),
    });
    expect(resetRes.status).toBe(200);

    // Old session revoked
    const meOld = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${oldSession}` },
    });
    expect(meOld.status).toBe(401);

    // Token cannot be reused
    const reuseRes = await app.request('/api/v1/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tokenMatch![1], newPassword: 'AnotherPassword789' }),
    });
    expect(reuseRes.status).toBe(400);

    // Login with new password succeeds
    const loginNew = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reset@oruva.vn', password: 'NewPassword456' }),
    });
    expect(loginNew.status).toBe(200);
  });

  it('Phase 2: Xác thực email khi đăng ký & tự xóa tài khoản qua DELETE /api/v1/auth/me', async () => {
    const sentEmails: EmailPayload[] = [];
    const repo = createInMemoryAuthRepository();
    const emailService = createEmailService({
      sender: async (payload) => {
        sentEmails.push(payload);
      },
    });
    const authService = createAuthService({
      repo,
      emailService,
      appUrl: 'https://oruva.test',
      bcryptRounds: 4,
    });
    const app = createApp({
      auth: {
        authService,
        cookieName: 'oruva_session',
        secureCookie: false,
        rateLimit: { maxRequests: 100 },
      },
    });

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'verify@oruva.vn',
        password: 'VerifyPassword123',
        displayName: 'Verify User',
      }),
    });
    const cookie = extractSessionCookie(regRes);
    const regBody = (await regRes.json()) as { user: AuthUser };
    expect(regBody.user.emailVerified).toBe(false);
    expect(regBody.user.hasPassword).toBe(true);

    const verifyMail = sentEmails.find((e) => e.subject.includes('Xác thực'));
    expect(verifyMail).toBeDefined();
    const verifyToken = verifyMail!.text.match(/token=([a-f0-9]+)/)![1]!;

    const verifyRes = await app.request('/api/v1/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: verifyToken }),
    });
    expect(verifyRes.status).toBe(200);

    const meAfterVerify = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    expect(((await meAfterVerify.json()) as { user: AuthUser }).user.emailVerified).toBe(true);

    // Wrong password -> 400
    const badDelete = await app.request('/api/v1/auth/me', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ password: 'WrongPassword' }),
    });
    expect(badDelete.status).toBe(400);

    // Correct password -> 200 & session invalidated
    const okDelete = await app.request('/api/v1/auth/me', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ password: 'VerifyPassword123' }),
    });
    expect(okDelete.status).toBe(200);

    const meAfterDelete = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    expect(meAfterDelete.status).toBe(401);
  });

  it('Phase 2: Google OAuth PKCE callback tạo tài khoản không mật khẩu, đặt cookie và cho phép xóa qua confirmationEmail', async () => {
    const repo = createInMemoryAuthRepository();
    const authService = createAuthService({ repo, bcryptRounds: 4 });
    const app = createApp({
      auth: {
        authService,
        cookieName: 'oruva_session',
        secureCookie: false,
        googleClientId: 'test-google-client',
        googleClientSecret: 'test-google-secret',
        appUrl: 'https://oruva.test',
        googleTokenExchanger: async () => ({
          sub: 'google-sub-123',
          email: 'google-user@oruva.vn',
          name: 'Google User',
          emailVerified: true,
        }),
      },
    });

    const providersRes = await app.request('/api/v1/auth/providers');
    expect(await providersRes.json()).toEqual({ googleEnabled: true, emailEnabled: false });

    const startRes = await app.request('/api/v1/auth/google');
    expect(startRes.status).toBe(302);
    const location = startRes.headers.get('location') ?? '';
    const state = new URL(location).searchParams.get('state')!;
    const oauthCookie = (startRes.headers.get('set-cookie') ?? '').split(';')[0]!;

    const callbackRes = await app.request(
      `/api/v1/auth/google/callback?code=auth-code-1&state=${encodeURIComponent(state)}`,
      {
        headers: { Cookie: oauthCookie },
      },
    );
    expect(callbackRes.status).toBe(302);
    expect(callbackRes.headers.get('location')).toBe('https://oruva.test/');
    const sessionCookie = extractSessionCookie(callbackRes);
    expect(sessionCookie.length).toBeGreaterThan(10);

    const meRes = await app.request('/api/v1/auth/me', {
      headers: { Cookie: `oruva_session=${sessionCookie}` },
    });
    const meBody = (await meRes.json()) as { user: AuthUser };
    expect(meBody.user.email).toBe('google-user@oruva.vn');
    expect(meBody.user.emailVerified).toBe(true);
    expect(meBody.user.hasPassword).toBe(false);

    const deleteRes = await app.request('/api/v1/auth/me', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${sessionCookie}`,
      },
      body: JSON.stringify({ confirmationEmail: 'google-user@oruva.vn' }),
    });
    expect(deleteRes.status).toBe(200);
  });
});
