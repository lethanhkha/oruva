import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { PushStatusResponseDto, PushTestResponseDto } from '@oruva/shared';
import { createApp } from '../app.js';
import type {
  AuthRepository,
  StoredSession,
  StoredUser,
} from '../repositories/authRepository.js';
import type {
  PushRepository,
  ReminderHabitCandidate,
  StoredPushSubscription,
} from '../repositories/pushRepository.js';
import { createAuthService } from '../services/authService.js';
import { createPushService, type PushNotificationPayload } from '../services/pushService.js';

function createInMemoryAuthRepository(): AuthRepository {
  const users = new Map<string, StoredUser>();
  const sessions = new Map<string, StoredSession>();

  return {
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
    async listActiveSessionsForUser(userId, now = new Date()) {
      return Array.from(sessions.values()).filter(
        (s) => s.userId === userId && s.expiresAt.getTime() > now.getTime(),
      );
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
      let count = 0;
      for (const [hash, session] of sessions.entries()) {
        if (session.expiresAt.getTime() <= now.getTime()) {
          sessions.delete(hash);
          count += 1;
        }
      }
      return count;
    },
  };
}

function createInMemoryPushRepository() {
  const subs = new Map<string, StoredPushSubscription>();
  const candidates: ReminderHabitCandidate[] = [];
  const completedKeys = new Set<string>();

  const repo: PushRepository = {
    async listByUser(userId) {
      return Array.from(subs.values()).filter((s) => s.userId === userId);
    },
    async upsert(input) {
      const existing = subs.get(input.endpoint);
      const now = new Date();
      const row: StoredPushSubscription = {
        id: existing?.id ?? crypto.randomUUID(),
        userId: input.userId,
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: input.userAgent,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      subs.set(input.endpoint, row);
      return row;
    },
    async deleteByEndpointForUser(userId, endpoint) {
      const existing = subs.get(endpoint);
      if (!existing || existing.userId !== userId) return false;
      subs.delete(endpoint);
      return true;
    },
    async deleteAllForUser(userId) {
      let count = 0;
      for (const [endpoint, sub] of subs.entries()) {
        if (sub.userId === userId) {
          subs.delete(endpoint);
          count += 1;
        }
      }
      return count;
    },
    async deleteByEndpoint(endpoint) {
      subs.delete(endpoint);
    },
    async listActiveReminderCandidates() {
      return [...candidates];
    },
    async isHabitCompletedOnDate(habitId, logDate) {
      return completedKeys.has(`${habitId}:${logDate}`);
    },
  };

  return { repo, candidates, completedKeys, subs };
}

function extractCookieHeader(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  if (!setCookie) return '';
  return setCookie.split(';')[0] ?? '';
}

describe('Web Push API & Timezone Scheduler (Đợt 8)', () => {
  it('supports subscribe, status, test push, unsubscribe and auto-cleans 410 expired endpoints', async () => {
    const authRepo = createInMemoryAuthRepository();
    const { repo: pushRepo } = createInMemoryPushRepository();
    const sentMessages: Array<{ endpoint: string; payload: PushNotificationPayload }> = [];

    const sender = vi.fn(
      async (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, raw: string) => {
        if (sub.endpoint.includes('expired')) {
          const err = new Error('Gone') as Error & { statusCode: number };
          err.statusCode = 410;
          throw err;
        }
        sentMessages.push({
          endpoint: sub.endpoint,
          payload: JSON.parse(raw) as PushNotificationPayload,
        });
      },
    );

    const authService = createAuthService({ repo: authRepo, bcryptRounds: 4 });
    const pushService = createPushService({
      repo: pushRepo,
      vapidPublicKey: 'TEST_PUBLIC_KEY',
      vapidPrivateKey: 'TEST_PRIVATE_KEY',
      sender,
    });
    const app = createApp({
      auth: { authService, cookieName: 'oruva_session' },
      pushService,
    });

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'push@oruva.app',
        password: 'password123',
        displayName: 'Push User',
      }),
    });
    const cookie = extractCookieHeader(regRes);

    // 1. Status ban đầu
    const status0Res = await app.request('/api/v1/push/status', {
      headers: { Cookie: cookie },
    });
    expect(status0Res.status).toBe(200);
    const status0 = (await status0Res.json()) as PushStatusResponseDto;
    expect(status0).toEqual({
      configured: true,
      vapidPublicKey: 'TEST_PUBLIC_KEY',
      subscribedCount: 0,
      endpoints: [],
    });

    // 2. Đăng ký 2 thiết bị (1 hợp lệ, 1 sẽ trả 410 Gone)
    await app.request('/api/v1/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        endpoint: 'https://push.example.com/valid-device',
        keys: { p256dh: 'p256dh-valid', auth: 'auth-valid' },
      }),
    });
    const sub2Res = await app.request('/api/v1/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        endpoint: 'https://push.example.com/expired-device',
        keys: { p256dh: 'p256dh-exp', auth: 'auth-exp' },
      }),
    });
    expect(sub2Res.status).toBe(201);
    expect(((await sub2Res.json()) as PushStatusResponseDto).subscribedCount).toBe(2);

    // 3. Gửi thông báo thử nghiệm -> gửi được 1, tự xóa 1 endpoint 410 Gone
    const testRes = await app.request('/api/v1/push/test', {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(testRes.status).toBe(200);
    const testData = (await testRes.json()) as PushTestResponseDto;
    expect(testData).toEqual({ sent: 1, failed: 0, removedExpired: 1 });
    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0]?.payload.url).toBe('/');

    // 4. Hủy đăng ký thiết bị còn lại
    const unsubRes = await app.request('/api/v1/push/subscribe', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ endpoint: 'https://push.example.com/valid-device' }),
    });
    expect(unsubRes.status).toBe(200);
    expect(((await unsubRes.json()) as PushStatusResponseDto).subscribedCount).toBe(0);
  });

  it('scheduler fires reminders according to user timezone, skips completed habits, and deduplicates per minute', async () => {
    const { repo, candidates, completedKeys } = createInMemoryPushRepository();
    const sentTitles: string[] = [];

    const pushService = createPushService({
      repo,
      vapidPublicKey: 'TEST_PUBLIC_KEY',
      vapidPrivateKey: 'TEST_PRIVATE_KEY',
      sender: async (_sub, raw) => {
        const parsed = JSON.parse(raw) as PushNotificationPayload;
        sentTitles.push(parsed.title);
      },
    });

    await repo.upsert({
      userId: 'user-vn',
      endpoint: 'https://push.example.com/vn',
      p256dh: 'k1',
      auth: 'a1',
      userAgent: 'Chrome',
    });
    await repo.upsert({
      userId: 'user-jp',
      endpoint: 'https://push.example.com/jp',
      p256dh: 'k2',
      auth: 'a2',
      userAgent: 'Safari',
    });

    // 2026-12-14 is Monday (ISO weekday = 1)
    // At 2026-12-14T01:30:00Z -> Asia/Ho_Chi_Minh (UTC+7) is 08:30, Asia/Tokyo (UTC+9) is 10:30
    candidates.push(
      {
        habitId: 'h-vn-due',
        habitName: 'Uống nước sáng',
        scheduleDays: [1, 2, 3, 4, 5],
        reminderTime: '08:30',
        userId: 'user-vn',
        userTimezone: 'Asia/Ho_Chi_Minh',
        userDisplayName: 'VN User',
      },
      {
        habitId: 'h-vn-done',
        habitName: 'Thiền 10 phút',
        scheduleDays: [1, 2, 3, 4, 5],
        reminderTime: '08:30',
        userId: 'user-vn',
        userTimezone: 'Asia/Ho_Chi_Minh',
        userDisplayName: 'VN User',
      },
      {
        habitId: 'h-jp-due',
        habitName: 'Đọc sách',
        scheduleDays: [1],
        reminderTime: '10:30',
        userId: 'user-jp',
        userTimezone: 'Asia/Tokyo',
        userDisplayName: 'JP User',
      },
      {
        habitId: 'h-jp-wrong-time',
        habitName: 'Chạy bộ tối',
        scheduleDays: [1],
        reminderTime: '20:00',
        userId: 'user-jp',
        userTimezone: 'Asia/Tokyo',
        userDisplayName: 'JP User',
      },
    );

    // Đánh dấu h-vn-done đã hoàn thành hôm nay -> không được gửi nhắc thừa
    completedKeys.add('h-vn-done:2026-12-14');

    const tickTime = new Date('2026-12-14T01:30:00Z');
    const firstTick = await pushService.processDueReminders(tickTime);
    expect(firstTick).toEqual({
      checked: 4,
      sent: 2,
      skippedCompleted: 1,
      skippedAlreadySent: 0,
      removedExpired: 0,
    });
    expect(sentTitles).toEqual(['Nhắc nhở: Uống nước sáng', 'Nhắc nhở: Đọc sách']);

    // Chạy lại trong cùng phút -> deduplicate, không gửi trùng
    const secondTick = await pushService.processDueReminders(tickTime);
    expect(secondTick.sent).toBe(0);
    expect(secondTick.skippedAlreadySent).toBe(2);

    // Giả lập container restart (tạo PushService mới) nhưng DB đã lưu lastRemindedDate = '2026-12-14'
    candidates[0]!.lastRemindedDate = '2026-12-14';
    candidates[2]!.lastRemindedDate = '2026-12-14';
    const restartedPushService = createPushService({
      repo,
      vapidPublicKey: 'TEST_PUBLIC_KEY',
      vapidPrivateKey: 'TEST_PRIVATE_KEY',
      sender: async (_sub, raw) => {
        const parsed = JSON.parse(raw) as PushNotificationPayload;
        sentTitles.push(parsed.title);
      },
    });
    const afterRestartTick = await restartedPushService.processDueReminders(tickTime);
    expect(afterRestartTick.sent).toBe(0);
    expect(afterRestartTick.skippedAlreadySent).toBe(2);
  });
});
