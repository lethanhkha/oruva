import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type {
  ActivateStreakFreezeResponseDto,
  HabitStatsResponseDto,
  HabitWithStreakDto,
  MilestonesResponseDto,
  StatsExportJsonDto,
  StatsImportResponseDto,
  StatsOverviewResponseDto,
} from '@oruva/shared';
import { createApp } from '../app.js';
import type { AuthRepository, StoredSession, StoredUser } from '../repositories/authRepository.js';
import type {
  HabitRepository,
  StoredHabit,
  StoredHabitLog,
  StoredStreakFreeze,
} from '../repositories/habitRepository.js';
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
      return Array.from(habitsMap.values())
        .filter((h) => h.userId === userId && h.isArchived === archived)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime());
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
      const updated: StoredHabit = {
        ...existing,
        isArchived: archived,
        archivedAt: archived ? new Date() : null,
        updatedAt: new Date(),
      };
      habitsMap.set(habitId, updated);
      return updated;
    },
    async deleteHabit(userId, habitId) {
      const existing = habitsMap.get(habitId);
      if (!existing || existing.userId !== userId) return false;
      habitsMap.delete(habitId);
      for (const [key, log] of logsMap.entries()) {
        if (log.habitId === habitId) logsMap.delete(key);
      }
      return true;
    },
    async reorderHabits(userId, habitIds) {
      const now = new Date();
      habitIds.forEach((habitId, idx) => {
        const habit = habitsMap.get(habitId);
        if (habit && habit.userId === userId) {
          habitsMap.set(habitId, { ...habit, sortOrder: idx, updatedAt: now });
        }
      });
    },
    async findLogsByHabitIds(userId, habitIds) {
      const set = new Set(habitIds);
      return Array.from(logsMap.values()).filter(
        (log) => log.userId === userId && set.has(log.habitId),
      );
    },
    async findLogsByHabitId(userId, habitId) {
      return Array.from(logsMap.values()).filter(
        (log) => log.userId === userId && log.habitId === habitId,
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
      return Array.from(freezesMap.values())
        .filter((f) => f.userId === userId && set.has(f.habitId))
        .sort((a, b) => b.freezeDate.localeCompare(a.freezeDate));
    },
    async findStreakFreezesByHabitId(userId, habitId) {
      return Array.from(freezesMap.values())
        .filter((f) => f.userId === userId && f.habitId === habitId)
        .sort((a, b) => b.freezeDate.localeCompare(a.freezeDate));
    },
    async countStreakFreezesForUserInMonth(userId, monthKey) {
      return Array.from(freezesMap.values()).filter(
        (f) => f.userId === userId && f.monthKey === monthKey,
      ).length;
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

function extractCookieHeader(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  if (!setCookie) return '';
  return setCookie.split(';')[0] ?? '';
}

function createTestContext(fixedIsoDate = '2026-12-04T09:00:00+07:00') {
  const now = () => new Date(fixedIsoDate);
  const authRepo = createInMemoryAuthRepository();
  const habitRepo = createInMemoryHabitRepository(now);
  const authService = createAuthService({ repo: authRepo, bcryptRounds: 4 });
  const habitService = createHabitService({ repo: habitRepo, now });
  const statsService = createStatsService({ repo: habitRepo, now });
  const app = createApp({
    auth: { authService, cookieName: 'oruva_session' },
    habitService,
    statsService,
  });

  async function registerUser(email: string, displayName: string) {
    const res = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'password123',
        displayName,
        timezone: 'Asia/Ho_Chi_Minh',
      }),
    });
    expect(res.status).toBe(201);
    return extractCookieHeader(res);
  }

  return { app, registerUser };
}

describe('Stats & Heatmap API (/api/v1/stats)', () => {
  it('TC-19: returns accurate weekly & monthly overview KPIs, series, heatmap, and top habits', async () => {
    // 2026-12-04 is Friday (week Mon 2026-11-30 .. Sun 2026-12-06)
    const { app, registerUser } = createTestContext('2026-12-04T10:00:00+07:00');
    const cookie = await registerUser('stats@oruva.vn', 'Minh Anh');

    const h1Res = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Thiền 10 phút',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
        colorToken: 'emerald',
        iconName: 'brain',
      }),
    });
    const h1 = ((await h1Res.json()) as { habit: HabitWithStreakDto }).habit;

    const h2Res = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Uống đủ nước',
        type: 'measurable',
        targetValue: 2000,
        unit: 'ml',
        stepValue: 250,
        scheduleDays: [1, 2, 3, 4, 5],
        colorToken: 'sky',
        iconName: 'droplets',
      }),
    });
    const h2 = ((await h2Res.json()) as { habit: HabitWithStreakDto }).habit;

    // Check-in logs:
    // Mon 2026-11-30: both done (100% -> perfect day)
    // Tue 2026-12-01: h1 done, h2 partial 1000ml (50%)
    // Wed 2026-12-02: both done (100% -> perfect day)
    // Thu 2026-12-03: h1 done (50%)
    // Fri 2026-12-04: both done (100% -> perfect day)
    const checkins = [
      { habitId: h1.id, date: '2026-11-30', value: 1 },
      { habitId: h2.id, date: '2026-11-30', value: 2000 },
      { habitId: h1.id, date: '2026-12-01', value: 1 },
      { habitId: h2.id, date: '2026-12-01', value: 1000 },
      { habitId: h1.id, date: '2026-12-02', value: 1 },
      { habitId: h2.id, date: '2026-12-02', value: 2000 },
      { habitId: h1.id, date: '2026-12-03', value: 1 },
      { habitId: h1.id, date: '2026-12-04', value: 1 },
      { habitId: h2.id, date: '2026-12-04', value: 2250 },
    ];

    for (const c of checkins) {
      const res = await app.request(`/api/v1/habits/${c.habitId}/logs/${c.date}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ value: c.value }),
      });
      expect(res.status).toBe(200);
    }

    // Weekly overview
    const weekRes = await app.request('/api/v1/stats/overview?range=week&months=2', {
      headers: { Cookie: cookie },
    });
    expect(weekRes.status).toBe(200);
    const weekData = (await weekRes.json()) as StatsOverviewResponseDto;

    expect(weekData.range).toBe('week');
    expect(weekData.todayDate).toBe('2026-12-04');
    // 5 days elapsed (Mon..Fri) * 2 habits = 10 scheduled, 8 completed -> 80%
    expect(weekData.summary.completionRate).toBe(80);
    expect(weekData.summary.perfectDays).toBe(3);
    expect(weekData.summary.longestStreak).toBe(5);
    expect(weekData.summary.activeHabitsCount).toBe(2);
    expect(weekData.dailySeries).toHaveLength(7);
    expect(weekData.dailySeries[0]!.percentage).toBe(100); // Mon
    expect(weekData.dailySeries[1]!.percentage).toBe(50); // Tue
    expect(weekData.dailySeries[4]!.percentage).toBe(100); // Fri

    // Heatmap ends on todayDate and has valid 5-level mapping
    const todayCell = weekData.heatmap[weekData.heatmap.length - 1]!;
    expect(todayCell.date).toBe('2026-12-04');
    expect(todayCell.percentage).toBe(100);
    expect(todayCell.level).toBe(4);

    // Top habits ranked: h1 (100%) before h2 (60%)
    expect(weekData.topHabits[0]!.id).toBe(h1.id);
    expect(weekData.topHabits[0]!.completionRate).toBe(100);
    expect(weekData.topHabits[1]!.id).toBe(h2.id);
    expect(weekData.topHabits[1]!.completionRate).toBe(60);

    // Monthly overview
    const monthRes = await app.request('/api/v1/stats/overview?range=month&months=6', {
      headers: { Cookie: cookie },
    });
    expect(monthRes.status).toBe(200);
    const monthData = (await monthRes.json()) as StatsOverviewResponseDto;
    expect(monthData.range).toBe('month');
    expect(monthData.dailySeries.length).toBeGreaterThanOrEqual(4);
    expect(monthData.heatmap.length).toBeGreaterThanOrEqual(180);
  });

  it('TC-20: returns habit detail stats and enforces user isolation (404 for other user)', async () => {
    const { app, registerUser } = createTestContext('2026-12-04T10:00:00+07:00');
    const cookieA = await registerUser('usera@oruva.vn', 'User A');
    const cookieB = await registerUser('userb@oruva.vn', 'User B');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        name: 'Đọc sách',
        type: 'measurable',
        targetValue: 20,
        unit: 'trang',
        stepValue: 5,
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
        colorToken: 'indigo',
        iconName: 'book-open',
      }),
    });
    const habit = ((await createRes.json()) as { habit: HabitWithStreakDto }).habit;

    // 2026-12-02: 10/20 (50% -> level 2), 2026-12-03: 20/20 (100% -> level 4), 2026-12-04: 25/20 (100% -> level 4)
    for (const [date, value, note] of [
      ['2026-12-02', 10, 'Đọc buổi tối'],
      ['2026-12-03', 20, undefined],
      ['2026-12-04', 25, 'Hoàn thành sớm'],
    ] as const) {
      await app.request(`/api/v1/habits/${habit.id}/logs/${date}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify(note !== undefined ? { value, note } : { value }),
      });
    }

    const detailRes = await app.request(`/api/v1/stats/habits/${habit.id}?months=3`, {
      headers: { Cookie: cookieA },
    });
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as HabitStatsResponseDto;

    expect(detail.habit.id).toBe(habit.id);
    expect(detail.streak).toEqual({ current: 2, longest: 2 });
    expect(detail.totalCompletedDays).toBe(2);
    // Habit created on 2026-12-04 with earliest log on 2026-12-02 -> 3 scheduled days (not 30)
    expect(detail.scheduledDays30d).toBe(3);
    expect(detail.completedDays30d).toBe(2);
    expect(detail.completionRate30d).toBe(67); // Math.round(2/3 * 100)

    const partialCell = detail.heatmap.find((d) => d.date === '2026-12-02');
    expect(partialCell?.percentage).toBe(50);
    expect(partialCell?.level).toBe(2);
    expect(partialCell?.completed).toBe(false);
    expect(partialCell?.note).toBe('Đọc buổi tối');

    expect(detail.recentNotes).toHaveLength(2);
    expect(detail.recentNotes[0]?.logDate).toBe('2026-12-04');
    expect(detail.recentNotes[0]?.note).toBe('Hoàn thành sớm');
    expect(detail.recentNotes[1]?.logDate).toBe('2026-12-02');
    expect(detail.recentNotes[1]?.note).toBe('Đọc buổi tối');

    // User B cannot access User A's habit stats
    const forbiddenRes = await app.request(`/api/v1/stats/habits/${habit.id}`, {
      headers: { Cookie: cookieB },
    });
    expect(forbiddenRes.status).toBe(404);

    // Unauthenticated request gets 401
    const unauthRes = await app.request('/api/v1/stats/overview');
    expect(unauthRes.status).toBe(401);
  });

  it('Điều hướng kỳ trước (offset < 0) và tính chênh lệch so sánh kỳ liền trước', async () => {
    const { app, registerUser } = createTestContext('2026-12-04T10:00:00+07:00');
    const cookie = await registerUser('compare@oruva.vn', 'So Sánh');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Đọc sách',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit = ((await createRes.json()) as { habit: HabitWithStreakDto }).habit;

    // Tuần trước (2026-11-23..2026-11-29): hoàn thành 2/7 ngày -> 29%
    for (const date of ['2026-11-23', '2026-11-24']) {
      await app.request(`/api/v1/habits/${habit.id}/logs/${date}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ value: 1 }),
      });
    }

    // Tuần này (2026-11-30..2026-12-04): hoàn thành 4/5 ngày -> 80%
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) {
      await app.request(`/api/v1/habits/${habit.id}/logs/${date}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ value: 1 }),
      });
    }

    const week0Res = await app.request('/api/v1/stats/overview?range=week&offset=0', {
      headers: { Cookie: cookie },
    });
    expect(week0Res.status).toBe(200);
    const week0 = (await week0Res.json()) as StatsOverviewResponseDto;
    expect(week0.period.offset).toBe(0);
    expect(week0.period.canGoNext).toBe(false);
    expect(week0.period.label).toContain('Tuần này');
    expect(week0.summary.completionRate).toBe(80);
    expect(week0.comparison.previousCompletionRate).toBe(29);
    expect(week0.comparison.completionRateDelta).toBe(51);
    expect(week0.comparison.perfectDaysDelta).toBe(2);
    expect(week0.comparison.completedCheckinsDelta).toBe(2);

    const weekPrevRes = await app.request('/api/v1/stats/overview?range=week&offset=-1', {
      headers: { Cookie: cookie },
    });
    expect(weekPrevRes.status).toBe(200);
    const weekPrev = (await weekPrevRes.json()) as StatsOverviewResponseDto;
    expect(weekPrev.period.offset).toBe(-1);
    expect(weekPrev.period.canGoNext).toBe(true);
    expect(weekPrev.period.label).toContain('Tuần trước');
    expect(weekPrev.summary.completionRate).toBe(29);
    expect(weekPrev.comparison.completionRateDelta).toBe(29);

    const monthPrevRes = await app.request('/api/v1/stats/overview?range=month&offset=-1', {
      headers: { Cookie: cookie },
    });
    expect(monthPrevRes.status).toBe(200);
    const monthPrev = (await monthPrevRes.json()) as StatsOverviewResponseDto;
    expect(monthPrev.period.label).toBe('Tháng 11/2026');
    expect(monthPrev.period.canGoNext).toBe(true);

    const futureRes = await app.request('/api/v1/stats/overview?range=week&offset=1', {
      headers: { Cookie: cookie },
    });
    expect(futureRes.status).toBe(400);
  });

  it('Xuất JSON & CSV UTF-8 BOM chuẩn Excel, bao gồm cả thói quen lưu trữ', async () => {
    const { app, registerUser } = createTestContext('2026-12-11T10:00:00+07:00');
    const cookie = await registerUser('export@oruva.vn', 'Người Xuất');

    const h1Res = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Đọc sách, viết "nhật ký"',
        type: 'measurable',
        targetValue: 20,
        unit: 'trang',
        stepValue: 5,
        timeOfDay: 'evening',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    expect(h1Res.status).toBe(201);
    const h1 = ((await h1Res.json()) as { habit: HabitWithStreakDto }).habit;

    const h2Res = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Thiền buổi sáng',
        type: 'boolean',
        timeOfDay: 'morning',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    expect(h2Res.status).toBe(201);
    const h2 = ((await h2Res.json()) as { habit: HabitWithStreakDto }).habit;

    await app.request(`/api/v1/habits/${h1.id}/logs/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 20, note: 'Chương 1, "rất hay"' }),
    });
    await app.request(`/api/v1/habits/${h2.id}/logs/2026-12-11`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1 }),
    });

    // Archive h2 để kiểm tra export vẫn giữ đủ
    const archiveRes = await app.request(`/api/v1/habits/${h2.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ archived: true }),
    });
    expect(archiveRes.status).toBe(200);

    // Export JSON
    const jsonRes = await app.request('/api/v1/stats/export?format=json', {
      headers: { Cookie: cookie },
    });
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get('content-disposition')).toContain('oruva-export-2026-12-11.json');
    const jsonPayload = (await jsonRes.json()) as StatsExportJsonDto;

    expect(jsonPayload.meta.app).toBe('Oruva');
    expect(jsonPayload.meta.version).toBe(2);
    expect(jsonPayload.meta.totalHabits).toBe(2);
    expect(jsonPayload.meta.totalLogs).toBe(2);
    expect(jsonPayload.habits).toHaveLength(2);
    expect(jsonPayload.habits.some((h) => h.id === h2.id && h.isArchived)).toBe(true);
    expect(jsonPayload.logs[0]?.logDate).toBe('2026-12-11');

    // Export CSV
    const csvRes = await app.request('/api/v1/stats/export?format=csv', {
      headers: { Cookie: cookie },
    });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('content-type')).toContain('text/csv; charset=utf-8');
    expect(csvRes.headers.get('content-disposition')).toContain('oruva-export-2026-12-11.csv');

    const csvBuffer = new Uint8Array(await csvRes.arrayBuffer());
    expect(Array.from(csvBuffer.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder('utf-8', { ignoreBOM: true }).decode(csvBuffer);
    expect(csvText.startsWith('\uFEFF')).toBe(true);
    expect(csvText).toContain(
      'Ngày,Tên thói quen,Loại,Buổi,Giá trị,Mục tiêu,Đơn vị,Hoàn thành,Ghi chú,Trạng thái thói quen',
    );
    // Kiểm tra escape RFC 4180 cho dấu phẩy và ngoặc kép
    expect(csvText).toContain('"Đọc sách, viết ""nhật ký"""');
    expect(csvText).toContain('"Chương 1, ""rất hay"""');
    expect(csvText).toContain('Đã lưu trữ');

    // Format không hợp lệ -> 400
    const badFormatRes = await app.request('/api/v1/stats/export?format=xml', {
      headers: { Cookie: cookie },
    });
    expect(badFormatRes.status).toBe(400);
  });

  it('Khôi phục dữ liệu từ JSON sang tài khoản khác, gộp idempotent khi nhập lại và kiểm tra lỗi đầu vào', async () => {
    const { app, registerUser } = createTestContext('2026-12-11T10:00:00+07:00');
    const cookieA = await registerUser('source@oruva.vn', 'Tài Khoản Nguồn');
    const cookieB = await registerUser('target@oruva.vn', 'Tài Khoản Đích');

    const h1Res = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        name: 'Chạy bộ',
        type: 'measurable',
        targetValue: 5,
        unit: 'km',
        stepValue: 1,
        timeOfDay: 'morning',
        scheduleDays: [1, 3, 5],
      }),
    });
    const h1 = ((await h1Res.json()) as { habit: HabitWithStreakDto }).habit;

    const h2Res = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        name: 'Không đường',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const h2 = ((await h2Res.json()) as { habit: HabitWithStreakDto }).habit;

    await app.request(`/api/v1/habits/${h1.id}/logs/2026-12-09`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ value: 5, note: 'Chạy công viên' }),
    });
    await app.request(`/api/v1/habits/${h2.id}/logs/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ value: 1 }),
    });
    const archiveRes = await app.request(`/api/v1/habits/${h2.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ archived: true }),
    });
    expect(archiveRes.status).toBe(200);

    // Xuất từ A
    const exportRes = await app.request('/api/v1/stats/export?format=json', {
      headers: { Cookie: cookieA },
    });
    const backup = (await exportRes.json()) as StatsExportJsonDto;

    // Import vào B lần 1
    const import1Res = await app.request('/api/v1/stats/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify(backup),
    });
    expect(import1Res.status).toBe(200);
    const import1 = (await import1Res.json()) as StatsImportResponseDto;
    expect(import1).toEqual({
      importedHabits: 2,
      mergedHabits: 0,
      importedLogs: 2,
      skippedLogs: 0,
      importedFreezes: 0,
    });

    // Kiểm tra B đã có đủ thói quen (active + archived) và logs
    const bActiveRes = await app.request('/api/v1/habits?archived=false', {
      headers: { Cookie: cookieB },
    });
    const bActive = ((await bActiveRes.json()) as { habits: HabitWithStreakDto[] }).habits;
    expect(bActive).toHaveLength(1);
    expect(bActive[0]!.name).toBe('Chạy bộ');
    expect(bActive[0]!.id).not.toBe(h1.id); // Tạo UUID mới an toàn

    const bArchivedRes = await app.request('/api/v1/habits?archived=true', {
      headers: { Cookie: cookieB },
    });
    const bArchived = ((await bArchivedRes.json()) as { habits: HabitWithStreakDto[] }).habits;
    expect(bArchived).toHaveLength(1);
    expect(bArchived[0]!.name).toBe('Không đường');

    const bHabitStatsRes = await app.request(`/api/v1/stats/habits/${bActive[0]!.id}`, {
      headers: { Cookie: cookieB },
    });
    const bHabitStats = (await bHabitStatsRes.json()) as HabitStatsResponseDto;
    expect(bHabitStats.totalCompletedDays).toBe(1);
    expect(bHabitStats.recentNotes[0]?.note).toBe('Chạy công viên');

    // Import lại lần 2 vào B -> ghép trùng, không nhân đôi
    const import2Res = await app.request('/api/v1/stats/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify(backup),
    });
    expect(import2Res.status).toBe(200);
    const import2 = (await import2Res.json()) as StatsImportResponseDto;
    expect(import2).toEqual({
      importedHabits: 0,
      mergedHabits: 2,
      importedLogs: 2,
      skippedLogs: 0,
      importedFreezes: 0,
    });

    // Validation & Auth
    const invalidJsonRes = await app.request('/api/v1/stats/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: '{invalid-json',
    });
    expect(invalidJsonRes.status).toBe(400);

    const emptyHabitsRes = await app.request('/api/v1/stats/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ habits: [], logs: [] }),
    });
    expect(emptyHabitsRes.status).toBe(400);

    const unauthImportRes = await app.request('/api/v1/stats/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(backup),
    });
    expect(unauthImportRes.status).toBe(401);
  });

  it('Đợt 6: Streak Freeze khôi phục chuỗi khi bỏ lỡ, trừ quota tháng và chặn khi hết 2/2 lượt', async () => {
    const { app, registerUser } = createTestContext('2026-12-12T10:00:00+07:00');
    const cookie = await registerUser('freeze@oruva.app', 'Freeze User');
    const cookieOther = await registerUser('freeze-other@oruva.app', 'Other User');

    // Tạo 1 thói quen hằng ngày
    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Đọc sách 20 phút',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit = ((await createRes.json()) as { habit: HabitWithStreakDto }).habit;

    // Check-in 06, 07, 08, 09, 10 — bỏ lỡ 11/12 — check-in lại 12/12
    for (const date of [
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-12',
    ]) {
      await app.request(`/api/v1/habits/${habit.id}/logs/${date}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ value: 1 }),
      });
    }

    // Kiểm tra stats trước khi dùng Streak Freeze
    const beforeRes = await app.request(`/api/v1/stats/habits/${habit.id}`, {
      headers: { Cookie: cookie },
    });
    expect(beforeRes.status).toBe(200);
    const before = (await beforeRes.json()) as HabitStatsResponseDto;
    expect(before.streak).toEqual({ current: 1, longest: 5 });
    expect(before.streakFreeze.canFreeze).toBe(true);
    expect(before.streakFreeze.eligibleDate).toBe('2026-12-11');
    expect(before.streakFreeze.projectedStreak).toBe(6);
    expect(before.streakFreeze.quota).toEqual({
      monthKey: '2026-12',
      monthlyLimit: 2,
      usedThisMonth: 0,
      remaining: 2,
    });

    // User khác không thể dùng Streak Freeze cho thói quen của user này
    const forbiddenRes = await app.request(`/api/v1/habits/${habit.id}/streak-freeze`, {
      method: 'POST',
      headers: { Cookie: cookieOther },
    });
    expect(forbiddenRes.status).toBe(404);

    // Kích hoạt Streak Freeze lần 1 (tự chọn ngày bỏ lỡ gần nhất = 2026-12-11)
    const freeze1Res = await app.request(`/api/v1/habits/${habit.id}/streak-freeze`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(freeze1Res.status).toBe(201);
    const freeze1 = (await freeze1Res.json()) as ActivateStreakFreezeResponseDto;
    expect(freeze1.freezeDate).toBe('2026-12-11');
    expect(freeze1.streak).toEqual({ current: 6, longest: 6 });
    expect(freeze1.streakFreeze.quota.usedThisMonth).toBe(1);
    expect(freeze1.streakFreeze.quota.remaining).toBe(1);
    expect(freeze1.streakFreeze.canFreeze).toBe(false);
    expect(freeze1.streakFreeze.blockedReason).toBe('NO_MISSED_DAY');

    // Heatmap đánh dấu đúng ngày 2026-12-11 là isFrozen = true
    const afterRes = await app.request(`/api/v1/stats/habits/${habit.id}`, {
      headers: { Cookie: cookie },
    });
    const after = (await afterRes.json()) as HabitStatsResponseDto;
    const frozenCell = after.heatmap.find((d) => d.date === '2026-12-11');
    expect(frozenCell?.isFrozen).toBe(true);

    // Tạo thêm 2 thói quen nữa có ngày bỏ lỡ để test cạn quota 2/2 trong tháng
    const create2 = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Thiền sáng',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit2 = ((await create2.json()) as { habit: HabitWithStreakDto }).habit;
    await app.request(`/api/v1/habits/${habit2.id}/logs/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1 }),
    });

    // Dùng lượt Freeze thứ 2 -> thành công, còn 0 lượt
    const freeze2Res = await app.request(`/api/v1/habits/${habit2.id}/streak-freeze`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(freeze2Res.status).toBe(201);
    const freeze2 = (await freeze2Res.json()) as ActivateStreakFreezeResponseDto;
    expect(freeze2.streakFreeze.quota.usedThisMonth).toBe(2);
    expect(freeze2.streakFreeze.quota.remaining).toBe(0);

    // Thử dùng lượt Freeze thứ 3 trên thói quen thứ 3 -> bị chặn 409 STREAK_FREEZE_QUOTA_EXCEEDED
    const create3 = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Chạy bộ',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit3 = ((await create3.json()) as { habit: HabitWithStreakDto }).habit;
    await app.request(`/api/v1/habits/${habit3.id}/logs/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1 }),
    });

    const stats3Res = await app.request(`/api/v1/stats/habits/${habit3.id}`, {
      headers: { Cookie: cookie },
    });
    const stats3 = (await stats3Res.json()) as HabitStatsResponseDto;
    expect(stats3.streakFreeze.canFreeze).toBe(false);
    expect(stats3.streakFreeze.blockedReason).toBe('QUOTA_EXCEEDED');

    const freeze3Res = await app.request(`/api/v1/habits/${habit3.id}/streak-freeze`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(freeze3Res.status).toBe(409);
  });

  it('Đợt 6: GET /api/v1/stats/milestones tính đúng huy hiệu mở khóa và quota Streak Freeze', async () => {
    const { app, registerUser } = createTestContext('2026-12-12T10:00:00+07:00');
    const cookie = await registerUser('milestones@oruva.app', 'Milestone User');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Tập thể dục',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit = ((await createRes.json()) as { habit: HabitWithStreakDto }).habit;

    // Hoàn thành 10 ngày liên tiếp (03/12 -> 12/12): mở khóa streak_7, checkins_10, perfect_1, perfect_7
    for (let day = 3; day <= 12; day += 1) {
      const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
      await app.request(`/api/v1/habits/${habit.id}/logs/${dateStr}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ value: 1 }),
      });
    }

    const res = await app.request('/api/v1/stats/milestones', {
      headers: { Cookie: cookie },
    });
    expect(res.status).toBe(200);
    const payload = (await res.json()) as MilestonesResponseDto;

    expect(payload.milestones.metrics).toEqual({
      longestStreak: 10,
      totalCompletedCheckins: 10,
      totalPerfectDays: 10,
    });
    const unlockedIds = payload.milestones.items.filter((i) => i.unlocked).map((i) => i.id);
    expect(unlockedIds).toEqual(['streak_7', 'checkins_10', 'perfect_1', 'perfect_7']);
    expect(payload.milestones.unlockedCount).toBe(4);
    expect(payload.streakFreeze).toEqual({
      monthKey: '2026-12',
      monthlyLimit: 2,
      usedThisMonth: 0,
      remaining: 2,
    });
  });

  it('Phase 1: không phạt các ngày trước createdAt trong Overview & Detail và chặn CSV Formula Injection', async () => {
    const { app, registerUser } = createTestContext('2026-12-12T10:00:00+07:00');
    const cookie = await registerUser('newbie@oruva.app', 'Newbie');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: '=SUM(1+1)',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit = ((await createRes.json()) as { habit: HabitWithStreakDto }).habit;

    await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-12`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ value: 1, note: '+cmd|calc' }),
    });

    const overviewRes = await app.request('/api/v1/stats/overview?range=week', {
      headers: { Cookie: cookie },
    });
    expect(overviewRes.status).toBe(200);
    const overview = (await overviewRes.json()) as StatsOverviewResponseDto;
    expect(overview.summary.completionRate).toBe(100);
    expect(overview.topHabits[0]?.completionRate).toBe(100);

    const detailRes = await app.request(`/api/v1/stats/habits/${habit.id}?months=3`, {
      headers: { Cookie: cookie },
    });
    const detail = (await detailRes.json()) as HabitStatsResponseDto;
    expect(detail.scheduledDays30d).toBe(1);
    expect(detail.completionRate30d).toBe(100);

    const csvRes = await app.request('/api/v1/stats/export?format=csv', {
      headers: { Cookie: cookie },
    });
    const csvText = new TextDecoder('utf-8', { ignoreBOM: true }).decode(
      new Uint8Array(await csvRes.arrayBuffer()),
    );
    expect(csvText).toContain("'=SUM(1+1)");
    expect(csvText).toContain("'+cmd|calc");
  });

  it('Phase 1: Export/Import JSON v2 bảo toàn streakFreezes và CSRF Origin chặn request khác host', async () => {
    const authRepo = createInMemoryAuthRepository();
    const habitRepo = createInMemoryHabitRepository(() => new Date('2026-12-12T10:00:00+07:00'));
    const authService = createAuthService({ repo: authRepo, bcryptRounds: 4 });
    const habitService = createHabitService({
      repo: habitRepo,
      now: () => new Date('2026-12-12T10:00:00+07:00'),
    });
    const statsService = createStatsService({
      repo: habitRepo,
      now: () => new Date('2026-12-12T10:00:00+07:00'),
    });
    const app = createApp({
      auth: { authService, cookieName: 'oruva_session' },
      habitService,
      statsService,
      csrf: { enforce: true },
    });

    const regA = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Host: 'oruva.test',
        Origin: 'https://oruva.test',
      },
      body: JSON.stringify({
        email: 'csrf-a@oruva.app',
        password: 'password123',
        displayName: 'User A',
      }),
    });
    expect(regA.status).toBe(201);
    const cookieA = extractCookieHeader(regA);

    // Cross-origin POST -> 403 CSRF_ORIGIN_MISMATCH
    const evilPost = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Host: 'oruva.test',
        Origin: 'https://evil.example',
        Cookie: cookieA,
      },
      body: JSON.stringify({ name: 'Test', type: 'boolean', scheduleDays: [1, 2, 3, 4, 5, 6, 7] }),
    });
    expect(evilPost.status).toBe(403);

    // Same-origin habit + log + freeze -> export -> import to B
    const hRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Host: 'oruva.test', Cookie: cookieA },
      body: JSON.stringify({
        name: 'Đọc sách',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const habit = ((await hRes.json()) as { habit: HabitWithStreakDto }).habit;
    await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Host: 'oruva.test', Cookie: cookieA },
      body: JSON.stringify({ value: 1 }),
    });
    const freezeRes = await app.request(`/api/v1/habits/${habit.id}/streak-freeze`, {
      method: 'POST',
      headers: { Host: 'oruva.test', Cookie: cookieA },
    });
    expect(freezeRes.status).toBe(201);

    const exportRes = await app.request('/api/v1/stats/export?format=json', {
      headers: { Host: 'oruva.test', Cookie: cookieA },
    });
    const exported = (await exportRes.json()) as StatsExportJsonDto;
    expect(exported.streakFreezes).toHaveLength(1);
    expect(exported.streakFreezes?.[0]?.freezeDate).toBe('2026-12-11');

    const regB = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Host: 'oruva.test' },
      body: JSON.stringify({
        email: 'csrf-b@oruva.app',
        password: 'password123',
        displayName: 'User B',
      }),
    });
    const cookieB = extractCookieHeader(regB);

    const importRes = await app.request('/api/v1/stats/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Host: 'oruva.test', Cookie: cookieB },
      body: JSON.stringify(exported),
    });
    expect(importRes.status).toBe(200);
    const importResult = (await importRes.json()) as StatsImportResponseDto;
    expect(importResult.importedFreezes).toBe(1);
  });
});
