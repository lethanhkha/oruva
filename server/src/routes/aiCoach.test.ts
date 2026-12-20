import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { AiCoachReportDto, HabitWithStreakDto } from '@oruva/shared';
import { createApp } from '../app.js';
import type {
  AiCoachRepository,
  StoredAiCoachReport,
} from '../repositories/aiCoachRepository.js';
import type {
  AuthRepository,
  StoredSession,
  StoredUser,
} from '../repositories/authRepository.js';
import type {
  HabitRepository,
  StoredHabit,
  StoredHabitLog,
  StoredStreakFreeze,
} from '../repositories/habitRepository.js';
import { createAiCoachService, type GeminiClientFn } from '../services/aiCoachService.js';
import { createAuthService } from '../services/authService.js';
import { createHabitService } from '../services/habitService.js';
import { createStatsService } from '../services/statsService.js';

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
      const updated = {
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

function createInMemoryHabitRepository(nowFn: () => Date = () => new Date()): HabitRepository {
  const habitsMap = new Map<string, StoredHabit>();
  const logsMap = new Map<string, StoredHabitLog>();
  const freezesMap = new Map<string, StoredStreakFreeze>();

  return {
    async listHabitsByUser(userId, archived) {
      return Array.from(habitsMap.values()).filter(
        (h) => h.userId === userId && h.isArchived === archived,
      );
    },
    async findHabitByIdForUser(userId, habitId) {
      const habit = habitsMap.get(habitId);
      if (!habit || habit.userId !== userId) return null;
      return habit;
    },
    async createHabit(input) {
      const now = nowFn();
      const habit: StoredHabit = {
        id: crypto.randomUUID(),
        userId: input.userId,
        name: input.name,
        description: input.description,
        type: input.type,
        targetValue: input.targetValue,
        unit: input.unit,
        stepValue: input.stepValue,
        scheduleDays: [...input.scheduleDays],
        frequencyType: input.frequencyType ?? 'specific_days',
        weeklyTarget: input.weeklyTarget ?? null,
        goalDirection: input.goalDirection ?? 'at_least',
        category: input.category ?? 'general',
        timeOfDay: input.timeOfDay,
        reminderTime: input.reminderTime ?? null,
        colorToken: input.colorToken,
        iconName: input.iconName,
        sortOrder: input.sortOrder ?? 0,
        isArchived: input.isArchived ?? false,
        archivedAt: input.archivedAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      habitsMap.set(habit.id, habit);
      return habit;
    },
    async updateHabit(userId, habitId, input) {
      const existing = habitsMap.get(habitId);
      if (!existing || existing.userId !== userId) return null;
      const updated: StoredHabit = {
        ...existing,
        name: input.name ?? existing.name,
        description: input.description !== undefined ? input.description : existing.description,
        targetValue: input.targetValue ?? existing.targetValue,
        unit: input.unit !== undefined ? input.unit : existing.unit,
        stepValue: input.stepValue ?? existing.stepValue,
        scheduleDays: input.scheduleDays ? [...input.scheduleDays] : existing.scheduleDays,
        frequencyType: input.frequencyType ?? existing.frequencyType,
        weeklyTarget: input.weeklyTarget !== undefined ? input.weeklyTarget : existing.weeklyTarget,
        goalDirection: input.goalDirection ?? existing.goalDirection,
        category: input.category ?? existing.category,
        timeOfDay: input.timeOfDay ?? existing.timeOfDay,
        reminderTime: input.reminderTime !== undefined ? input.reminderTime : existing.reminderTime,
        colorToken: input.colorToken ?? existing.colorToken,
        iconName: input.iconName ?? existing.iconName,
        sortOrder: input.sortOrder ?? existing.sortOrder,
        updatedAt: new Date(),
      };
      habitsMap.set(habitId, updated);
      return updated;
    },
    async setHabitArchived(userId, habitId, archived) {
      const existing = habitsMap.get(habitId);
      if (!existing || existing.userId !== userId) return null;
      const updated = { ...existing, isArchived: archived, archivedAt: archived ? new Date() : null };
      habitsMap.set(habitId, updated);
      return updated;
    },
    async deleteHabit(userId, habitId) {
      const existing = habitsMap.get(habitId);
      if (!existing || existing.userId !== userId) return false;
      habitsMap.delete(habitId);
      return true;
    },
    async reorderHabits() {},
    async findLogsByHabitIds(userId, habitIds) {
      const set = new Set(habitIds);
      return Array.from(logsMap.values()).filter(
        (l) => l.userId === userId && set.has(l.habitId),
      );
    },
    async findLogsByHabitId(userId, habitId) {
      return Array.from(logsMap.values()).filter(
        (l) => l.userId === userId && l.habitId === habitId,
      );
    },
    async findLogByHabitAndDate(userId, habitId, logDate) {
      const log = logsMap.get(`${habitId}:${logDate}`);
      if (!log || log.userId !== userId) return null;
      return log;
    },
    async upsertHabitLog(input) {
      const key = `${input.habitId}:${input.logDate}`;
      const existing = logsMap.get(key);
      const now = new Date();
      const log: StoredHabitLog = {
        id: existing?.id ?? crypto.randomUUID(),
        habitId: input.habitId,
        userId: input.userId,
        logDate: input.logDate,
        value: input.value,
        targetSnapshot: input.targetSnapshot,
        completed: input.completed,
        note: input.note !== undefined ? input.note : (existing?.note ?? null),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      logsMap.set(key, log);
      return log;
    },
    async findStreakFreezesByHabitIds(userId, habitIds) {
      const set = new Set(habitIds);
      return Array.from(freezesMap.values()).filter(
        (f) => f.userId === userId && set.has(f.habitId),
      );
    },
    async findStreakFreezesByHabitId(userId, habitId) {
      return Array.from(freezesMap.values()).filter(
        (f) => f.userId === userId && f.habitId === habitId,
      );
    },
    async countStreakFreezesForUserInMonth() {
      return 0;
    },
    async createStreakFreeze(input) {
      const freeze: StoredStreakFreeze = {
        id: crypto.randomUUID(),
        habitId: input.habitId,
        userId: input.userId,
        freezeDate: input.freezeDate,
        monthKey: input.monthKey,
        createdAt: new Date(),
      };
      freezesMap.set(`${input.habitId}:${input.freezeDate}`, freeze);
      return freeze;
    },
  };
}

function createInMemoryAiCoachRepository(): AiCoachRepository {
  const reports = new Map<string, StoredAiCoachReport>();
  return {
    async findReport(userId, reportDate, windowDays) {
      return reports.get(`${userId}:${reportDate}:${windowDays}`) ?? null;
    },
    async upsertReport(input) {
      const key = `${input.userId}:${input.reportDate}:${input.windowDays}`;
      const now = new Date();
      const row: StoredAiCoachReport = {
        id: crypto.randomUUID(),
        userId: input.userId,
        reportDate: input.reportDate,
        windowDays: input.windowDays,
        source: input.source,
        payload: input.payload,
        createdAt: now,
        updatedAt: now,
      };
      reports.set(key, row);
      return row;
    },
  };
}

function extractCookieHeader(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  if (!setCookie) return '';
  return setCookie.split(';')[0] ?? '';
}

function setupCoachApp(geminiClient?: GeminiClientFn) {
  const now = () => new Date('2026-12-14T10:00:00+07:00');
  const authRepo = createInMemoryAuthRepository();
  const habitRepo = createInMemoryHabitRepository(now);
  const cacheRepo = createInMemoryAiCoachRepository();
  const authService = createAuthService({ repo: authRepo, bcryptRounds: 4 });
  const habitService = createHabitService({ repo: habitRepo, now });
  const statsService = createStatsService({ repo: habitRepo, now });
  const aiCoachService = createAiCoachService({
    habitRepo,
    cacheRepo,
    geminiClient,
    now,
  });

  const app = createApp({
    auth: { authService, cookieName: 'oruva_session' },
    habitService,
    statsService,
    aiCoachService,
  });

  async function seedUserWithActivity(email: string) {
    const reg = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'password123',
        displayName: 'Coach Tester',
      }),
    });
    const cookie = extractCookieHeader(reg);

    // 1. Thói quen buổi sáng hoàn thành đều đặn
    const hMorningRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Thiền buổi sáng',
        type: 'boolean',
        timeOfDay: 'morning',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const hMorning = ((await hMorningRes.json()) as { habit: HabitWithStreakDto }).habit;

    // 2. Thói quen buổi tối hay bỏ lỡ
    const hEveningRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Đọc sách buổi tối',
        type: 'boolean',
        timeOfDay: 'evening',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const hEvening = ((await hEveningRes.json()) as { habit: HabitWithStreakDto }).habit;

    for (let day = 1; day <= 14; day += 1) {
      const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
      await app.request(`/api/v1/habits/${hMorning.id}/logs/${dateStr}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ value: 1 }),
      });
    }
    await app.request(`/api/v1/habits/${hEvening.id}/logs/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1, note: 'Hơi buồn ngủ lúc 22h' }),
    });

    return { cookie };
  }

  return { app, seedUserWithActivity };
}

describe('Oruva AI Habit Coach API (Đợt 9)', () => {
  it('returns accurate statistical fallback report when GEMINI_API_KEY is absent and caches daily report', async () => {
    const { app, seedUserWithActivity } = setupCoachApp(undefined);
    const { cookie } = await seedUserWithActivity('fallback@oruva.app');

    const res1 = await app.request('/api/v1/stats/ai-coach?days=14', {
      headers: { Cookie: cookie },
    });
    expect(res1.status).toBe(200);
    const report1 = (await res1.json()) as AiCoachReportDto;

    expect(report1.source).toBe('fallback');
    expect(report1.cached).toBe(false);
    expect(report1.strongestTimeOfDay?.timeOfDay).toBe('morning');
    expect(report1.weakestTimeOfDay?.timeOfDay).toBe('evening');
    expect(report1.summary).toContain('Thiền buổi sáng');
    expect(report1.summary).toContain('Đọc sách buổi tối');
    expect(report1.suggestions.length).toBeGreaterThanOrEqual(1);

    // Lần gọi thứ 2 trong ngày -> trả về từ cache
    const res2 = await app.request('/api/v1/stats/ai-coach?days=14', {
      headers: { Cookie: cookie },
    });
    expect(res2.status).toBe(200);
    const report2 = (await res2.json()) as AiCoachReportDto;
    expect(report2.cached).toBe(true);
    expect(report2.generatedAt).toBe(report1.generatedAt);
  });

  it('uses Gemini narrative when available and supports POST /refresh', async () => {
    const mockGemini = vi.fn<GeminiClientFn>(async () =>
      JSON.stringify({
        headline: 'Buổi sáng bứt phá — tối ưu lại nhịp buổi tối',
        summary: 'Thiền buổi sáng đạt 100%, trong khi Đọc sách buổi tối cần chuyển lên khung sớm hơn.',
        highlights: ['Thiền buổi sáng duy trì liên tiếp 14 ngày không nghỉ.'],
        dropoffPatterns: ['Buổi tối dễ hụt năng lượng sau 22h.'],
        suggestions: [
          {
            title: 'Dời Đọc sách buổi tối lên 20:30',
            detail: 'Đọc 10 trang ngay sau bữa tối để tránh buồn ngủ.',
            habitName: 'Đọc sách buổi tối',
            priority: 'high',
          },
        ],
      }),
    );

    const { app, seedUserWithActivity } = setupCoachApp(mockGemini);
    const { cookie } = await seedUserWithActivity('gemini@oruva.app');

    const res1 = await app.request('/api/v1/stats/ai-coach', {
      headers: { Cookie: cookie },
    });
    expect(res1.status).toBe(200);
    const report1 = (await res1.json()) as AiCoachReportDto;
    expect(report1.source).toBe('gemini');
    expect(report1.headline).toContain('Buổi sáng bứt phá');
    expect(mockGemini).toHaveBeenCalledTimes(1);

    // Refresh forces a fresh Gemini call
    const refreshRes = await app.request('/api/v1/stats/ai-coach/refresh', {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(refreshRes.status).toBe(200);
    const refreshed = (await refreshRes.json()) as AiCoachReportDto;
    expect(refreshed.cached).toBe(false);
    expect(refreshed.source).toBe('gemini');
    expect(mockGemini).toHaveBeenCalledTimes(2);
  });

  it('never throws 500 when Gemini errors or returns malformed JSON — degrades gracefully to fallback', async () => {
    const failingGemini = vi.fn<GeminiClientFn>(async () => {
      throw new Error('Gemini 429 quota exceeded');
    });

    const { app, seedUserWithActivity } = setupCoachApp(failingGemini);
    const { cookie } = await seedUserWithActivity('resilient@oruva.app');

    const res = await app.request('/api/v1/stats/ai-coach', {
      headers: { Cookie: cookie },
    });
    expect(res.status).toBe(200);
    const report = (await res.json()) as AiCoachReportDto;
    expect(report.source).toBe('fallback');
    expect(report.suggestions.length).toBeGreaterThan(0);
    expect(failingGemini).toHaveBeenCalledTimes(1);
  });

  it('Phase 1: không báo bỏ lỡ cho ngày trước khi tạo thói quen và giới hạn tần suất /refresh', async () => {
    const { app } = setupCoachApp(undefined);
    const reg = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'fresh-coach@oruva.app',
        password: 'password123',
        displayName: 'Fresh User',
      }),
    });
    const cookie = extractCookieHeader(reg);

    const hRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Uống nước sáng',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit = ((await hRes.json()) as { habit: HabitWithStreakDto }).habit;

    await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-14`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1 }),
    });

    const coachRes = await app.request('/api/v1/stats/ai-coach?days=21', {
      headers: { Cookie: cookie },
    });
    expect(coachRes.status).toBe(200);
    const report = (await coachRes.json()) as AiCoachReportDto;
    expect(report.overallRate).toBe(100);
    expect(report.needsAttentionHabits[0]?.missedDays).toBe(0);

    // Rate limit 5 requests / hour on POST /ai-coach/refresh
    for (let i = 0; i < 5; i += 1) {
      const okRefresh = await app.request('/api/v1/stats/ai-coach/refresh', {
        method: 'POST',
        headers: { Cookie: cookie },
      });
      expect(okRefresh.status).toBe(200);
    }
    const limitedRefresh = await app.request('/api/v1/stats/ai-coach/refresh', {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(limitedRefresh.status).toBe(429);
  });

  it('Phase 3: hỗ trợ trường action có thể áp dụng 1 chạm trong suggestion', async () => {
    const { app } = setupCoachApp(async () =>
      JSON.stringify({
        headline: 'Tối ưu khung giờ cho thói quen đọc sách',
        summary: 'Bạn hoàn thành tốt vào buổi sáng nhưng hay lỡ buổi tối.',
        highlights: ['Giữ nhịp tốt đầu tuần.'],
        dropoffPatterns: ['Hay bỏ lỡ buổi tối.'],
        suggestions: [
          {
            title: 'Chuyển Đọc sách sang buổi sáng',
            detail: 'Chuyển sang buổi sáng giúp tăng tỷ lệ hoàn thành.',
            habitName: 'Đọc sách',
            priority: 'high',
            action: {
              type: 'change_time_of_day',
              label: 'Chuyển sang buổi sáng',
              timeOfDay: 'morning',
            },
          },
        ],
      }),
    );

    const reg = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'phase3-coach@oruva.app',
        password: 'password123',
        displayName: 'Phase 3 Coach',
      }),
    });
    const cookie = extractCookieHeader(reg);

    const hRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Đọc sách',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
        timeOfDay: 'evening',
      }),
    });
    const createdHabit = ((await hRes.json()) as { habit: HabitWithStreakDto }).habit;

    await app.request(`/api/v1/habits/${createdHabit.id}/logs/2026-12-14`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1 }),
    });

    const coachRes = await app.request('/api/v1/stats/ai-coach?days=21', {
      headers: { Cookie: cookie },
    });
    expect(coachRes.status).toBe(200);
    const report = (await coachRes.json()) as AiCoachReportDto;
    expect(report.suggestions[0]?.action).toEqual({
      type: 'change_time_of_day',
      label: 'Chuyển sang buổi sáng',
      timeOfDay: 'morning',
    });
  });
});
