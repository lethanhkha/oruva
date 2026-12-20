import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type {
  HabitWithStreakDto,
  TodayResponseDto,
  UpsertLogResponseDto,
} from '@oruva/shared';
import { createApp } from '../app.js';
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
import { createAuthService } from '../services/authService.js';
import { createHabitService } from '../services/habitService.js';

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

function createInMemoryHabitRepository(): HabitRepository {
  const habitsMap = new Map<string, StoredHabit>();
  const logsMap = new Map<string, StoredHabitLog>();
  const freezesMap = new Map<string, StoredStreakFreeze>(); // key: `${habitId}:${logDate}`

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
      const now = new Date();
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
      const habit = habitsMap.get(habitId);
      if (!habit || habit.userId !== userId) return null;
      const updated: StoredHabit = {
        ...habit,
        name: input.name ?? habit.name,
        description: input.description !== undefined ? input.description : habit.description,
        targetValue: input.targetValue ?? habit.targetValue,
        unit: input.unit !== undefined ? input.unit : habit.unit,
        stepValue: input.stepValue ?? habit.stepValue,
        scheduleDays: input.scheduleDays ? [...input.scheduleDays] : habit.scheduleDays,
        frequencyType: input.frequencyType ?? habit.frequencyType,
        weeklyTarget: input.weeklyTarget !== undefined ? input.weeklyTarget : habit.weeklyTarget,
        goalDirection: input.goalDirection ?? habit.goalDirection,
        category: input.category ?? habit.category,
        timeOfDay: input.timeOfDay ?? habit.timeOfDay,
        reminderTime: input.reminderTime !== undefined ? input.reminderTime : habit.reminderTime,
        colorToken: input.colorToken ?? habit.colorToken,
        iconName: input.iconName ?? habit.iconName,
        sortOrder: input.sortOrder ?? habit.sortOrder,
        updatedAt: new Date(),
      };
      habitsMap.set(habitId, updated);
      return updated;
    },
    async setHabitArchived(userId, habitId, archived) {
      const habit = habitsMap.get(habitId);
      if (!habit || habit.userId !== userId) return null;
      const updated: StoredHabit = {
        ...habit,
        isArchived: archived,
        archivedAt: archived ? new Date() : null,
        updatedAt: new Date(),
      };
      habitsMap.set(habitId, updated);
      return updated;
    },
    async deleteHabit(userId, habitId) {
      const habit = habitsMap.get(habitId);
      if (!habit || habit.userId !== userId) return false;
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
      const idSet = new Set(habitIds);
      return Array.from(logsMap.values()).filter(
        (log) => log.userId === userId && idSet.has(log.habitId),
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
      const row: StoredHabitLog = {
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
      logsMap.set(key, row);
      return row;
    },
    async findStreakFreezesByHabitIds(userId, habitIds) {
      const idSet = new Set(habitIds);
      return Array.from(freezesMap.values())
        .filter((f) => f.userId === userId && idSet.has(f.habitId))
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

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/oruva_session=([^;]+)/);
  return match?.[1] ?? '';
}

function setupTestApp(fixedNow = new Date('2026-12-04T10:00:00+07:00')) {
  const authRepo = createInMemoryAuthRepository();
  const habitRepo = createInMemoryHabitRepository();
  const authService = createAuthService({
    repo: authRepo,
    bcryptRounds: 4,
    sessionTtlDays: 30,
  });
  const habitService = createHabitService({
    repo: habitRepo,
    now: () => fixedNow,
  });

  const app = createApp({
    health: { checkDb: async () => true },
    auth: {
      authService,
      cookieName: 'oruva_session',
      secureCookie: false,
      rateLimit: { maxRequests: 100 },
    },
    habitService,
  });

  return { app };
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  email: string,
  displayName: string,
): Promise<string> {
  const res = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'Password123',
      displayName,
    }),
  });
  expect(res.status).toBe(201);
  return extractSessionCookie(res);
}

describe('Habits CRUD & Today Check-in API (Slice 2 + Slice 3)', () => {
  it('TC-08: tạo thói quen Có/Không lịch T2–T6 chỉ xuất hiện trong scheduledHabits vào T2–T6', async () => {
    // 2026-12-04 is Friday (ISO weekday = 5), 2026-12-05 is Saturday (ISO weekday = 6)
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookie = await registerUser(app, 'user1@oruva.vn', 'An');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${cookie}`,
      },
      body: JSON.stringify({
        name: 'Thiền 10 phút',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5],
        colorToken: 'emerald',
        iconName: 'brain',
      }),
    });
    expect(createRes.status).toBe(201);
    const { habit } = (await createRes.json()) as { habit: HabitWithStreakDto };
    expect(habit.name).toBe('Thiền 10 phút');
    expect(habit.scheduleDays).toEqual([1, 2, 3, 4, 5]);

    const listRes = await app.request('/api/v1/habits?archived=false', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { habits: HabitWithStreakDto[] };
    expect(listBody.habits).toHaveLength(1);

    // Friday (2026-12-04): scheduled
    const fridayRes = await app.request('/api/v1/today?date=2026-12-04', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    const fridayBody = (await fridayRes.json()) as TodayResponseDto;
    expect(fridayBody.scheduledHabits).toHaveLength(1);
    expect(fridayBody.otherHabits).toHaveLength(0);

    // Saturday (2026-12-05): not scheduled -> moved to otherHabits
    const satRes = await app.request('/api/v1/today?date=2026-12-05', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    const satBody = (await satRes.json()) as TodayResponseDto;
    expect(satBody.scheduledHabits).toHaveLength(0);
    expect(satBody.otherHabits).toHaveLength(1);
  });

  it('TC-09: tạo thói quen Đo lường hợp lệ và chặn dữ liệu âm/trống tên bằng Zod tiếng Việt', async () => {
    const { app } = setupTestApp();
    const cookie = await registerUser(app, 'user2@oruva.vn', 'Bình');

    // Invalid empty name & negative target
    const badRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${cookie}`,
      },
      body: JSON.stringify({
        name: '   ',
        type: 'measurable',
        targetValue: -100,
        stepValue: 0,
        scheduleDays: [1, 2, 3],
      }),
    });
    expect(badRes.status).toBe(400);
    const badBody = (await badRes.json()) as {
      error: { code: string; details?: Record<string, string[]> };
    };
    expect(badBody.error.code).toBe('VALIDATION_ERROR');
    expect(badBody.error.details?.name?.[0]).toContain('không được để trống');
    expect(badBody.error.details?.targetValue?.[0]).toContain('lớn hơn 0');

    // Valid measurable habit
    const okRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `oruva_session=${cookie}`,
      },
      body: JSON.stringify({
        name: 'Uống nước',
        type: 'measurable',
        targetValue: 2000,
        unit: 'ml',
        stepValue: 250,
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
        colorToken: 'sky',
        iconName: 'droplets',
      }),
    });
    expect(okRes.status).toBe(201);
    const { habit } = (await okRes.json()) as { habit: HabitWithStreakDto };
    expect(habit.type).toBe('measurable');
    expect(habit.targetValue).toBe(2000);
    expect(habit.unit).toBe('ml');
    expect(habit.stepValue).toBe(250);
  });

  it('TC-10: lưu trữ (Archive) ẩn khỏi Hôm nay, xuất hiện ở tab Đã lưu trữ và khôi phục giữ nguyên lịch sử', async () => {
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookie = await registerUser(app, 'user3@oruva.vn', 'Châu');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Chạy bộ',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const { habit } = (await createRes.json()) as { habit: HabitWithStreakDto };

    // Check-in today first
    await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 1 }),
    });

    // Archive habit
    const archiveRes = await app.request(`/api/v1/habits/${habit.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ archived: true }),
    });
    expect(archiveRes.status).toBe(200);

    // Not in today
    const todayAfterArchive = (await (
      await app.request('/api/v1/today?date=2026-12-04', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as TodayResponseDto;
    expect(todayAfterArchive.scheduledHabits).toHaveLength(0);

    // Appears in archived=true
    const archivedList = (await (
      await app.request('/api/v1/habits?archived=true', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as { habits: HabitWithStreakDto[] };
    expect(archivedList.habits).toHaveLength(1);
    expect(archivedList.habits[0]?.isArchived).toBe(true);

    // Restore habit
    const restoreRes = await app.request(`/api/v1/habits/${habit.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ archived: false }),
    });
    expect(restoreRes.status).toBe(200);

    // History preserved on Today
    const todayAfterRestore = (await (
      await app.request('/api/v1/today?date=2026-12-04', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as TodayResponseDto;
    expect(todayAfterRestore.scheduledHabits).toHaveLength(1);
    expect(todayAfterRestore.scheduledHabits[0]?.log.completed).toBe(true);
    expect(todayAfterRestore.scheduledHabits[0]?.habit.streak.current).toBe(1);
  });

  it('TC-11: cô lập bảo mật — User B không thể sửa, lưu trữ, xóa hoặc check-in habit của User A (404)', async () => {
    const { app } = setupTestApp();
    const cookieA = await registerUser(app, 'usera@oruva.vn', 'User A');
    const cookieB = await registerUser(app, 'userb@oruva.vn', 'User B');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieA}` },
      body: JSON.stringify({
        name: 'Bí mật của User A',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const { habit } = (await createRes.json()) as { habit: HabitWithStreakDto };

    const patchB = await app.request(`/api/v1/habits/${habit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieB}` },
      body: JSON.stringify({ name: 'Bị sửa trộm' }),
    });
    expect(patchB.status).toBe(404);

    const archiveB = await app.request(`/api/v1/habits/${habit.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieB}` },
      body: JSON.stringify({ archived: true }),
    });
    expect(archiveB.status).toBe(404);

    const deleteB = await app.request(`/api/v1/habits/${habit.id}`, {
      method: 'DELETE',
      headers: { Cookie: `oruva_session=${cookieB}` },
    });
    expect(deleteB.status).toBe(404);

    const logB = await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieB}` },
      body: JSON.stringify({ value: 1 }),
    });
    expect(logB.status).toBe(404);

    // User A's habit remains untouched
    const listA = (await (
      await app.request('/api/v1/habits?archived=false', {
        headers: { Cookie: `oruva_session=${cookieA}` },
      })
    ).json()) as { habits: HabitWithStreakDto[] };
    expect(listA.habits).toHaveLength(1);
    expect(listA.habits[0]?.name).toBe('Bí mật của User A');
  });

  it('TC-12 & TC-13: Check-in 1 chạm Có/Không và cộng/trừ/vượt mục tiêu Đo lường', async () => {
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookie = await registerUser(app, 'user4@oruva.vn', 'Dũng');

    const boolRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Dọn bàn làm việc',
        type: 'boolean',
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const { habit: boolHabit } = (await boolRes.json()) as { habit: HabitWithStreakDto };

    const waterRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Uống nước',
        type: 'measurable',
        targetValue: 2000,
        unit: 'ml',
        stepValue: 250,
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const { habit: waterHabit } = (await waterRes.json()) as { habit: HabitWithStreakDto };

    // TC-12: Toggle boolean ON
    const checkBool = (await (
      await app.request(`/api/v1/habits/${boolHabit.id}/logs/2026-12-04`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
        body: JSON.stringify({ value: 1 }),
      })
    ).json()) as UpsertLogResponseDto;
    expect(checkBool.log.completed).toBe(true);
    expect(checkBool.streak.current).toBe(1);

    // TC-13: Measurable reaches 2000 -> completed, 2250 -> still completed, 1750 -> incomplete
    const at2000 = (await (
      await app.request(`/api/v1/habits/${waterHabit.id}/logs/2026-12-04`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
        body: JSON.stringify({ value: 2000 }),
      })
    ).json()) as UpsertLogResponseDto;
    expect(at2000.log.completed).toBe(true);
    expect(at2000.log.value).toBe(2000);

    const at2250 = (await (
      await app.request(`/api/v1/habits/${waterHabit.id}/logs/2026-12-04`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
        body: JSON.stringify({ value: 2250 }),
      })
    ).json()) as UpsertLogResponseDto;
    expect(at2250.log.completed).toBe(true);
    expect(at2250.log.value).toBe(2250);

    const today100 = (await (
      await app.request('/api/v1/today?date=2026-12-04', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as TodayResponseDto;
    expect(today100.summary).toEqual({ completedCount: 2, scheduledCount: 2, percentage: 100 });

    const at1750 = (await (
      await app.request(`/api/v1/habits/${waterHabit.id}/logs/2026-12-04`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
        body: JSON.stringify({ value: 1750 }),
      })
    ).json()) as UpsertLogResponseDto;
    expect(at1750.log.completed).toBe(false);
    expect(at1750.log.value).toBe(1750);
  });

  it('TC-14 & TC-16: Check-in bù hôm qua không ghi đè hôm nay & đổi mục tiêu không phá lịch sử nhờ target_snapshot', async () => {
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookie = await registerUser(app, 'user5@oruva.vn', 'Em');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Đọc sách',
        type: 'measurable',
        targetValue: 10,
        unit: 'trang',
        stepValue: 5,
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const { habit } = (await createRes.json()) as { habit: HabitWithStreakDto };

    // TC-14: Check-in yesterday (2026-12-03) with 10/10
    const yestLog = (await (
      await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-03`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
        body: JSON.stringify({ value: 10 }),
      })
    ).json()) as UpsertLogResponseDto;
    expect(yestLog.log.logDate).toBe('2026-12-03');
    expect(yestLog.log.completed).toBe(true);
    expect(yestLog.log.targetSnapshot).toBe(10);

    // Today (2026-12-04) is still 0 (not overwritten)
    const todayBefore = (await (
      await app.request('/api/v1/today?date=2026-12-04', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as TodayResponseDto;
    expect(todayBefore.scheduledHabits[0]?.log.value).toBe(0);
    expect(todayBefore.scheduledHabits[0]?.log.completed).toBe(false);
    // Smart streak: today not checked in yet, yesterday completed => currentStreak stays 1
    expect(todayBefore.scheduledHabits[0]?.habit.streak.current).toBe(1);

    // TC-16: Update targetValue from 10 to 20
    const patchRes = await app.request(`/api/v1/habits/${habit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ targetValue: 20 }),
    });
    expect(patchRes.status).toBe(200);

    // Yesterday's log still completed with targetSnapshot = 10
    const yestView = (await (
      await app.request('/api/v1/today?date=2026-12-03', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as TodayResponseDto;
    expect(yestView.scheduledHabits[0]?.log.value).toBe(10);
    expect(yestView.scheduledHabits[0]?.log.targetSnapshot).toBe(10);
    expect(yestView.scheduledHabits[0]?.log.completed).toBe(true);

    // Today uses new target = 20
    const todayAfter = (await (
      await app.request('/api/v1/today?date=2026-12-04', {
        headers: { Cookie: `oruva_session=${cookie}` },
      })
    ).json()) as TodayResponseDto;
    expect(todayAfter.scheduledHabits[0]?.log.targetSnapshot).toBe(20);
  });

  it('Ghi chú check-in: lưu, bảo toàn khi cập nhật số lượng không kèm note, xóa note và chặn > 240 ký tự', async () => {
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookie = await registerUser(app, 'notes@oruva.vn', 'Ghi Chú');

    const createRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Chạy bộ',
        type: 'measurable',
        targetValue: 5,
        unit: 'km',
        stepValue: 1,
        scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    const { habit } = (await createRes.json()) as { habit: HabitWithStreakDto };

    // 1. Lưu note kèm khoảng trắng -> tự trim
    const saveRes = await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 3, note: '  Chạy 3km công viên, trời mát  ' }),
    });
    expect(saveRes.status).toBe(200);
    const saveBody = (await saveRes.json()) as UpsertLogResponseDto;
    expect(saveBody.log.note).toBe('Chạy 3km công viên, trời mát');

    // 2. Cập nhật lại value mà không truyền note -> bảo toàn note cũ
    const stepRes = await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 5 }),
    });
    expect(stepRes.status).toBe(200);
    const stepBody = (await stepRes.json()) as UpsertLogResponseDto;
    expect(stepBody.log.value).toBe(5);
    expect(stepBody.log.completed).toBe(true);
    expect(stepBody.log.note).toBe('Chạy 3km công viên, trời mát');

    // Kiểm tra /api/v1/today trả về đúng note
    const todayRes = await app.request('/api/v1/today?date=2026-12-04', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    const todayBody = (await todayRes.json()) as TodayResponseDto;
    expect(todayBody.scheduledHabits[0]?.log.note).toBe('Chạy 3km công viên, trời mát');

    // 3. Gửi note rỗng "" -> xóa note về null
    const clearRes = await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 5, note: '   ' }),
    });
    expect(clearRes.status).toBe(200);
    const clearBody = (await clearRes.json()) as UpsertLogResponseDto;
    expect(clearBody.log.note).toBeNull();

    // 4. Vượt quá 240 ký tự -> 400 VALIDATION_ERROR
    const tooLongRes = await app.request(`/api/v1/habits/${habit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 5, note: 'a'.repeat(241) }),
    });
    expect(tooLongRes.status).toBe(400);
    const errBody = (await tooLongRes.json()) as { error: { code: string } };
    expect(errBody.error.code).toBe('VALIDATION_ERROR');
  });

  it('Phân nhóm theo buổi (timeOfDay) và sắp xếp thứ tự thói quen (PATCH /reorder) cô lập theo user', async () => {
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookieA = await registerUser(app, 'order-a@oruva.vn', 'User A');
    const cookieB = await registerUser(app, 'order-b@oruva.vn', 'User B');

    const createHabit = async (name: string, timeOfDay: string) => {
      const res = await app.request('/api/v1/habits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieA}` },
        body: JSON.stringify({
          name,
          type: 'boolean',
          timeOfDay,
          scheduleDays: [1, 2, 3, 4, 5, 6, 7],
        }),
      });
      expect(res.status).toBe(201);
      return ((await res.json()) as { habit: HabitWithStreakDto }).habit;
    };

    const habitA = await createHabit('Thói quen A', 'morning');
    const habitB = await createHabit('Thói quen B', 'afternoon');
    const habitC = await createHabit('Thói quen C', 'anytime');

    expect(habitA.timeOfDay).toBe('morning');

    // Cập nhật timeOfDay cho A từ morning -> evening
    const patchRes = await app.request(`/api/v1/habits/${habitA.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieA}` },
      body: JSON.stringify({ timeOfDay: 'evening' }),
    });
    expect(patchRes.status).toBe(200);
    const patched = ((await patchRes.json()) as { habit: HabitWithStreakDto }).habit;
    expect(patched.timeOfDay).toBe('evening');

    // Sắp xếp lại thứ tự: [C, A, B]
    const reorderRes = await app.request('/api/v1/habits/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieA}` },
      body: JSON.stringify({ habitIds: [habitC.id, habitA.id, habitB.id] }),
    });
    expect(reorderRes.status).toBe(200);

    // User B không thể đổi thứ tự thói quen của User A
    const crossReorder = await app.request('/api/v1/habits/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieB}` },
      body: JSON.stringify({ habitIds: [habitB.id, habitA.id, habitC.id] }),
    });
    expect(crossReorder.status).toBe(200);

    // Danh sách của User A vẫn giữ [C, A, B]
    const listRes = await app.request('/api/v1/habits?archived=false', {
      headers: { Cookie: `oruva_session=${cookieA}` },
    });
    const listBody = (await listRes.json()) as { habits: HabitWithStreakDto[] };
    expect(listBody.habits.map((h) => h.id)).toEqual([habitC.id, habitA.id, habitB.id]);

    const todayRes = await app.request('/api/v1/today?date=2026-12-04', {
      headers: { Cookie: `oruva_session=${cookieA}` },
    });
    const todayBody = (await todayRes.json()) as TodayResponseDto;
    expect(todayBody.scheduledHabits.map((item) => item.habit.id)).toEqual([
      habitC.id,
      habitA.id,
      habitB.id,
    ]);
    expect(todayBody.scheduledHabits[1]?.habit.timeOfDay).toBe('evening');

    // Danh sách trùng lặp -> 400 VALIDATION_ERROR
    const dupRes = await app.request('/api/v1/habits/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookieA}` },
      body: JSON.stringify({ habitIds: [habitA.id, habitA.id] }),
    });
    expect(dupRes.status).toBe(400);
  });

  it('Phase 3: hỗ trợ weekly_target, goalDirection at_most và category', async () => {
    const { app } = setupTestApp(new Date('2026-12-04T09:00:00+07:00'));
    const cookie = await registerUser(app, 'phase3-habits@oruva.app', 'Phase 3 User');

    // 1. Tạo thói quen weekly_target (3 ngày/tuần) + category learning
    const weeklyRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Đọc sách chuyên môn',
        type: 'boolean',
        frequencyType: 'weekly_target',
        weeklyTarget: 3,
        category: 'learning',
      }),
    });
    expect(weeklyRes.status).toBe(201);
    const weeklyHabit = ((await weeklyRes.json()) as { habit: HabitWithStreakDto }).habit;
    expect(weeklyHabit.frequencyType).toBe('weekly_target');
    expect(weeklyHabit.weeklyTarget).toBe(3);
    expect(weeklyHabit.category).toBe('learning');

    // 2. Tạo thói quen measurable at_most (giới hạn <= 2 ly cà phê)
    const limitRes = await app.request('/api/v1/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({
        name: 'Giới hạn cà phê',
        type: 'measurable',
        targetValue: 2,
        stepValue: 1,
        unit: 'ly',
        goalDirection: 'at_most',
        category: 'health',
      }),
    });
    expect(limitRes.status).toBe(201);
    const limitHabit = ((await limitRes.json()) as { habit: HabitWithStreakDto }).habit;
    expect(limitHabit.goalDirection).toBe('at_most');

    // Check-in 1 ly -> <= 2 => completed = true
    const okLogRes = await app.request(`/api/v1/habits/${limitHabit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 1 }),
    });
    expect(okLogRes.status).toBe(200);
    expect(((await okLogRes.json()) as { log: { completed: boolean } }).log.completed).toBe(true);

    // Check-in 3 ly -> > 2 => completed = false
    const overLogRes = await app.request(`/api/v1/habits/${limitHabit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 3 }),
    });
    expect(overLogRes.status).toBe(200);
    expect(((await overLogRes.json()) as { log: { completed: boolean } }).log.completed).toBe(false);

    // Check-in 2 ngày cho weeklyHabit trong tuần của 2026-12-04 -> weeklyProgress = 2/3
    await app.request(`/api/v1/habits/${weeklyHabit.id}/logs/2026-12-01`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 1 }),
    });
    await app.request(`/api/v1/habits/${weeklyHabit.id}/logs/2026-12-04`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `oruva_session=${cookie}` },
      body: JSON.stringify({ value: 1 }),
    });

    const todayRes = await app.request('/api/v1/today?date=2026-12-04', {
      headers: { Cookie: `oruva_session=${cookie}` },
    });
    expect(todayRes.status).toBe(200);
    const todayBody = (await todayRes.json()) as TodayResponseDto;
    const weeklyItem = todayBody.scheduledHabits.find((i) => i.habit.id === weeklyHabit.id);
    expect(weeklyItem?.weeklyProgress).toEqual({ completed: 2, target: 3, met: false });
  });
});
