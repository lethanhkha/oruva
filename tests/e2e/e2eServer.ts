import crypto from 'node:crypto';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from '../../server/src/app.js';
import type {
  AiCoachRepository,
  StoredAiCoachReport,
} from '../../server/src/repositories/aiCoachRepository.js';
import type {
  AuthRepository,
  StoredSession,
  StoredUser,
} from '../../server/src/repositories/authRepository.js';
import type {
  HabitRepository,
  StoredHabit,
  StoredHabitLog,
  StoredStreakFreeze,
} from '../../server/src/repositories/habitRepository.js';
import type {
  PushRepository,
  StoredPushSubscription,
} from '../../server/src/repositories/pushRepository.js';
import { createAiCoachService } from '../../server/src/services/aiCoachService.js';
import { createAuthService } from '../../server/src/services/authService.js';
import { createHabitService } from '../../server/src/services/habitService.js';
import { createPushService } from '../../server/src/services/pushService.js';
import { createStatsService } from '../../server/src/services/statsService.js';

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
    async listActiveSessionsForUser(userId) {
      return Array.from(sessions.values()).filter((s) => s.userId === userId);
    },
    async listSessionsByUser(userId) {
      return Array.from(sessions.values()).filter((s) => s.userId === userId);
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
    async deleteExpiredSessions() {
      return 0;
    },
  };
}

function createInMemoryHabitRepository(): HabitRepository {
  const habitsMap = new Map<string, StoredHabit>();
  const logsMap = new Map<string, StoredHabitLog>();
  const freezesMap = new Map<string, StoredStreakFreeze>();

  const repo: HabitRepository = {
    async listHabitsByUser(userId, archived) {
      return Array.from(habitsMap.values())
        .filter((h) => h.userId === userId && h.isArchived === archived)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime());
    },
    async findHabitByIdForUser(userId, habitId) {
      const habit = habitsMap.get(habitId);
      return habit && habit.userId === userId ? habit : null;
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
      return log && log.userId === userId ? log : null;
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
      return Array.from(freezesMap.values()).filter(
        (f) => f.userId === userId && idSet.has(f.habitId),
      );
    },
    async findStreakFreezesByHabitId(userId, habitId) {
      return Array.from(freezesMap.values()).filter(
        (f) => f.userId === userId && f.habitId === habitId,
      );
    },
    async countStreakFreezesForUserInMonth(userId, monthKey) {
      return Array.from(freezesMap.values()).filter(
        (f) => f.userId === userId && f.monthKey === monthKey,
      ).length;
    },
    async createStreakFreeze(input) {
      const row: StoredStreakFreeze = {
        id: crypto.randomUUID(),
        habitId: input.habitId,
        userId: input.userId,
        freezeDate: input.freezeDate,
        monthKey: input.monthKey,
        createdAt: new Date(),
      };
      freezesMap.set(`${input.habitId}:${input.freezeDate}`, row);
      return row;
    },
    async withUserAdvisoryLock<T>(_userId: string, fn: (txRepo: HabitRepository) => Promise<T>) {
      return fn(repo);
    },
    async withTransaction<T>(fn: (txRepo: HabitRepository) => Promise<T>) {
      return fn(repo);
    },
  };

  return repo;
}

function createInMemoryAiCoachRepository(): AiCoachRepository {
  const reports = new Map<string, StoredAiCoachReport>();

  return {
    async findReport(userId, reportDate, windowDays) {
      return reports.get(`${userId}:${reportDate}:${windowDays}`) ?? null;
    },
    async upsertReport(input) {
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
      reports.set(`${input.userId}:${input.reportDate}:${input.windowDays}`, row);
      return row;
    },
  };
}

function createInMemoryPushRepository(): PushRepository {
  const subs = new Map<string, StoredPushSubscription>();

  return {
    async listByUser(userId) {
      return Array.from(subs.values()).filter((s) => s.userId === userId);
    },
    async upsert(input) {
      const now = new Date();
      const row: StoredPushSubscription = {
        id: crypto.randomUUID(),
        userId: input.userId,
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: input.userAgent,
        createdAt: now,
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
      return [];
    },
    async isHabitCompletedOnDate() {
      return false;
    },
  };
}

process.env.NODE_ENV = 'development';
const port = Number(process.env.E2E_PORT || 4173);

const authRepo = createInMemoryAuthRepository();
const habitRepo = createInMemoryHabitRepository();
const coachRepo = createInMemoryAiCoachRepository();
const pushRepo = createInMemoryPushRepository();

const authService = createAuthService({ repo: authRepo, bcryptRounds: 4 });
const habitService = createHabitService({ repo: habitRepo });
const statsService = createStatsService({ repo: habitRepo });
const aiCoachService = createAiCoachService({ habitRepo, cacheRepo: coachRepo });
const pushService = createPushService({ repo: pushRepo });

const app = createApp({
  health: { checkDb: async () => true },
  auth: { authService, cookieName: 'oruva_session' },
  habitService,
  statsService,
  aiCoachService,
  pushService,
  staticDir: path.resolve(process.cwd(), 'client/dist'),
});

serve({
  fetch: app.fetch,
  hostname: '127.0.0.1',
  port,
});

console.log(`[oruva-e2e] Server ready at http://127.0.0.1:${port}`);
