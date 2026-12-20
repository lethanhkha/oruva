import {
  addDaysToDateString,
  calculateSmartStreak,
  computeWeeklyProgress,
  findLatestFreezableMissedDate,
  getDateStringInTimezone,
  getIsoWeekday,
  isValidDateString,
  STREAK_FREEZE_MAX_LOOKBACK_DAYS,
  STREAK_FREEZE_MONTHLY_LIMIT,
  type ActivateStreakFreezeResponseDto,
  type CreateHabitInput,
  type HabitDto,
  type HabitLogDto,
  type HabitWithStreakDto,
  type TodayHabitItemDto,
  type TodayResponseDto,
  type UpdateHabitInput,
  type UpsertHabitLogInput,
  type UpsertLogResponseDto,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import {
  createDrizzleHabitRepository,
  type HabitRepository,
  type StoredHabit,
  type StoredHabitLog,
  type StoredStreakFreeze,
} from '../repositories/habitRepository.js';
import { buildHabitStreakFreezeInfo } from './streakFreezeHelper.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HabitServiceOptions = {
  repo?: HabitRepository;
  now?: () => Date;
};

function toHabitDto(habit: StoredHabit): HabitDto {
  return {
    id: habit.id,
    name: habit.name,
    description: habit.description,
    type: habit.type,
    targetValue: habit.targetValue,
    unit: habit.unit,
    stepValue: habit.stepValue,
    scheduleDays: habit.scheduleDays,
    frequencyType: habit.frequencyType,
    weeklyTarget: habit.weeklyTarget,
    goalDirection: habit.goalDirection,
    category: habit.category,
    timeOfDay: habit.timeOfDay,
    reminderTime: habit.reminderTime,
    colorToken: habit.colorToken,
    iconName: habit.iconName,
    sortOrder: habit.sortOrder,
    isArchived: habit.isArchived,
    archivedAt: habit.archivedAt ? habit.archivedAt.toISOString() : null,
    createdAt: habit.createdAt.toISOString(),
    updatedAt: habit.updatedAt.toISOString(),
  };
}

function toHabitLogDto(log: StoredHabitLog): HabitLogDto {
  return {
    id: log.id,
    habitId: log.habitId,
    logDate: log.logDate,
    value: log.value,
    targetSnapshot: log.targetSnapshot,
    completed: log.completed,
    note: log.note,
    updatedAt: log.updatedAt.toISOString(),
  };
}

function assertValidHabitId(habitId: string): void {
  if (!UUID_REGEX.test(habitId)) {
    throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
  }
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export function createHabitService(options: HabitServiceOptions = {}) {
  const repo = options.repo ?? createDrizzleHabitRepository();
  const getNow = options.now ?? (() => new Date());

  const computeStreakForHabit = (
    habit: StoredHabit,
    logs: StoredHabitLog[],
    referenceDate: string,
    timezone: string,
    freezes: StoredStreakFreeze[] = [],
  ) => {
    const effectiveRefDate =
      habit.isArchived && habit.archivedAt
        ? getDateStringInTimezone(habit.archivedAt, timezone)
        : referenceDate;
    return calculateSmartStreak(
      habit.scheduleDays,
      logs,
      effectiveRefDate,
      freezes.map((f) => f.freezeDate),
      { frequencyType: habit.frequencyType, weeklyTarget: habit.weeklyTarget },
    );
  };

  return {
    async listHabits(
      userId: string,
      timezone: string,
      archived: boolean,
    ): Promise<HabitWithStreakDto[]> {
      const userHabits = await repo.listHabitsByUser(userId, archived);
      if (userHabits.length === 0) return [];

      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const habitIds = userHabits.map((h) => h.id);
      const [logs, freezes] = await Promise.all([
        repo.findLogsByHabitIds(userId, habitIds),
        repo.findStreakFreezesByHabitIds(userId, habitIds),
      ]);

      const logsByHabit = new Map<string, StoredHabitLog[]>();
      for (const log of logs) {
        const list = logsByHabit.get(log.habitId) ?? [];
        list.push(log);
        logsByHabit.set(log.habitId, list);
      }

      const freezesByHabit = new Map<string, string[]>();
      for (const freeze of freezes) {
        const list = freezesByHabit.get(freeze.habitId) ?? [];
        list.push(freeze.freezeDate);
        freezesByHabit.set(freeze.habitId, list);
      }

      return userHabits.map((habit) => {
        const habitLogsList = logsByHabit.get(habit.id) ?? [];
        const frozenDates = freezesByHabit.get(habit.id) ?? [];
        const refDate =
          habit.isArchived && habit.archivedAt
            ? getDateStringInTimezone(habit.archivedAt, timezone)
            : todayDate;

        return {
          ...toHabitDto(habit),
          streak: calculateSmartStreak(habit.scheduleDays, habitLogsList, refDate, frozenDates, {
            frequencyType: habit.frequencyType,
            weeklyTarget: habit.weeklyTarget,
          }),
        };
      });
    },

    async createHabit(userId: string, input: CreateHabitInput): Promise<HabitWithStreakDto> {
      const isMeasurable = input.type === 'measurable';
      const targetValue = isMeasurable ? roundTwoDecimals(input.targetValue ?? 1) : 1;
      const stepValue = isMeasurable ? roundTwoDecimals(input.stepValue ?? 1) : 1;
      const unit = isMeasurable ? (input.unit ?? null) : null;

      const created = await repo.createHabit({
        userId,
        name: input.name,
        description: input.description ?? null,
        type: input.type,
        targetValue,
        unit,
        stepValue,
        scheduleDays: input.scheduleDays,
        frequencyType: input.frequencyType ?? 'specific_days',
        weeklyTarget:
          input.frequencyType === 'weekly_target' ? (input.weeklyTarget ?? 3) : null,
        goalDirection: input.goalDirection ?? 'at_least',
        category: input.category ?? 'general',
        timeOfDay: input.timeOfDay,
        reminderTime: input.reminderTime ?? null,
        colorToken: input.colorToken,
        iconName: input.iconName,
      });

      return {
        ...toHabitDto(created),
        streak: { current: 0, longest: 0 },
      };
    },

    async updateHabit(
      userId: string,
      timezone: string,
      habitId: string,
      input: UpdateHabitInput,
    ): Promise<HabitWithStreakDto> {
      assertValidHabitId(habitId);

      const existing = await repo.findHabitByIdForUser(userId, habitId);
      if (!existing) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      const isMeasurable = existing.type === 'measurable';
      const updated = await repo.updateHabit(userId, habitId, {
        name: input.name,
        description: input.description,
        targetValue:
          isMeasurable && input.targetValue !== undefined
            ? roundTwoDecimals(input.targetValue)
            : undefined,
        unit: isMeasurable ? input.unit : undefined,
        stepValue:
          isMeasurable && input.stepValue !== undefined
            ? roundTwoDecimals(input.stepValue)
            : undefined,
        scheduleDays: input.scheduleDays,
        frequencyType: input.frequencyType,
        weeklyTarget: input.weeklyTarget,
        goalDirection: input.goalDirection,
        category: input.category,
        timeOfDay: input.timeOfDay,
        reminderTime: input.reminderTime,
        colorToken: input.colorToken,
        iconName: input.iconName,
        sortOrder: input.sortOrder,
      });

      if (!updated) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      const [logs, freezes] = await Promise.all([
        repo.findLogsByHabitId(userId, habitId),
        repo.findStreakFreezesByHabitId(userId, habitId),
      ]);
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const refDate =
        updated.isArchived && updated.archivedAt
          ? getDateStringInTimezone(updated.archivedAt, timezone)
          : todayDate;

      return {
        ...toHabitDto(updated),
        streak: calculateSmartStreak(
          updated.scheduleDays,
          logs,
          refDate,
          freezes.map((f) => f.freezeDate),
          { frequencyType: updated.frequencyType, weeklyTarget: updated.weeklyTarget },
        ),
      };
    },

    async setHabitArchived(
      userId: string,
      timezone: string,
      habitId: string,
      archived: boolean,
    ): Promise<HabitWithStreakDto> {
      assertValidHabitId(habitId);

      const updated = await repo.setHabitArchived(userId, habitId, archived);
      if (!updated) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      const [logs, freezes] = await Promise.all([
        repo.findLogsByHabitId(userId, habitId),
        repo.findStreakFreezesByHabitId(userId, habitId),
      ]);
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const refDate =
        updated.isArchived && updated.archivedAt
          ? getDateStringInTimezone(updated.archivedAt, timezone)
          : todayDate;

      return {
        ...toHabitDto(updated),
        streak: calculateSmartStreak(
          updated.scheduleDays,
          logs,
          refDate,
          freezes.map((f) => f.freezeDate),
          { frequencyType: updated.frequencyType, weeklyTarget: updated.weeklyTarget },
        ),
      };
    },

    async deleteHabit(userId: string, habitId: string): Promise<void> {
      assertValidHabitId(habitId);

      const deleted = await repo.deleteHabit(userId, habitId);
      if (!deleted) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }
    },

    async reorderHabits(userId: string, habitIds: string[]): Promise<void> {
      await repo.reorderHabits(userId, habitIds);
    },

    async getToday(
      userId: string,
      timezone: string,
      requestedDate?: string,
    ): Promise<TodayResponseDto> {
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const targetDate = requestedDate ?? todayDate;

      if (!isValidDateString(targetDate)) {
        throw new AppError(
          400,
          'INVALID_DATE',
          'Ngày yêu cầu không hợp lệ (định dạng chuẩn YYYY-MM-DD)',
        );
      }

      const activeHabits = await repo.listHabitsByUser(userId, false);
      const activeHabitIds = activeHabits.map((h) => h.id);
      const [allLogs, allFreezes] = await Promise.all([
        repo.findLogsByHabitIds(userId, activeHabitIds),
        repo.findStreakFreezesByHabitIds(userId, activeHabitIds),
      ]);

      const logsByHabit = new Map<string, StoredHabitLog[]>();
      const logForDateByHabit = new Map<string, StoredHabitLog>();

      for (const log of allLogs) {
        const list = logsByHabit.get(log.habitId) ?? [];
        list.push(log);
        logsByHabit.set(log.habitId, list);
        if (log.logDate === targetDate) {
          logForDateByHabit.set(log.habitId, log);
        }
      }

      const freezesByHabit = new Map<string, StoredStreakFreeze[]>();
      for (const freeze of allFreezes) {
        const list = freezesByHabit.get(freeze.habitId) ?? [];
        list.push(freeze);
        freezesByHabit.set(freeze.habitId, list);
      }

      const weekday = getIsoWeekday(targetDate);
      const scheduledHabits: TodayHabitItemDto[] = [];
      const otherHabits: TodayHabitItemDto[] = [];

      for (const habit of activeHabits) {
        const habitLogsList = logsByHabit.get(habit.id) ?? [];
        const habitFreezesList = freezesByHabit.get(habit.id) ?? [];
        const dayLog = logForDateByHabit.get(habit.id);
        const isScheduled =
          habit.frequencyType === 'weekly_target' ? true : habit.scheduleDays.includes(weekday);
        const weeklyProgress =
          habit.frequencyType === 'weekly_target' && habit.weeklyTarget
            ? computeWeeklyProgress(habitLogsList, targetDate, habit.weeklyTarget)
            : null;

        const item: TodayHabitItemDto = {
          habit: {
            ...toHabitDto(habit),
            streak: computeStreakForHabit(
              habit,
              habitLogsList,
              todayDate,
              timezone,
              habitFreezesList,
            ),
          },
          isScheduled,
          weeklyProgress,
          log: dayLog
            ? {
                value: dayLog.value,
                targetSnapshot: dayLog.targetSnapshot,
                completed: dayLog.completed,
                note: dayLog.note,
                updatedAt: dayLog.updatedAt.toISOString(),
              }
            : {
                value: 0,
                targetSnapshot: habit.targetValue,
                completed: false,
                note: null,
                updatedAt: null,
              },
        };

        if (isScheduled) {
          scheduledHabits.push(item);
        } else {
          otherHabits.push(item);
        }
      }

      const scheduledCount = scheduledHabits.length;
      const completedCount = scheduledHabits.filter((item) => item.log.completed).length;
      const percentage =
        scheduledCount === 0 ? 0 : Math.round((completedCount / scheduledCount) * 100);

      return {
        date: targetDate,
        todayDate,
        summary: {
          completedCount,
          scheduledCount,
          percentage,
        },
        scheduledHabits,
        otherHabits,
        totalActiveHabits: activeHabits.length,
      };
    },

    async upsertHabitLog(
      userId: string,
      timezone: string,
      habitId: string,
      logDate: string,
      input: UpsertHabitLogInput,
    ): Promise<UpsertLogResponseDto> {
      assertValidHabitId(habitId);

      if (!isValidDateString(logDate)) {
        throw new AppError(
          400,
          'INVALID_DATE',
          'Ngày check-in không hợp lệ (định dạng chuẩn YYYY-MM-DD)',
        );
      }

      const habit = await repo.findHabitByIdForUser(userId, habitId);
      if (!habit) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      if (habit.isArchived) {
        throw new AppError(
          400,
          'HABIT_ARCHIVED',
          'Thói quen đã được lưu trữ. Vui lòng khôi phục trước khi check-in.',
        );
      }

      const todayDate = getDateStringInTimezone(getNow(), timezone);
      let normalizedValue: number;
      let targetSnapshot: number;
      let completed: boolean;

      if (habit.type === 'boolean') {
        normalizedValue = input.value >= 1 ? 1 : 0;
        targetSnapshot = 1;
        completed = normalizedValue >= 1;
      } else {
        normalizedValue = roundTwoDecimals(input.value);
        // Preserve historical target_snapshot if updating an existing log from a past date
        const existingLog =
          logDate < todayDate ? await repo.findLogByHabitAndDate(userId, habitId, logDate) : null;
        targetSnapshot = existingLog ? existingLog.targetSnapshot : habit.targetValue;
        completed =
          habit.goalDirection === 'at_most'
            ? normalizedValue <= targetSnapshot
            : normalizedValue >= targetSnapshot;
      }

      const savedLog = await repo.upsertHabitLog({
        habitId: habit.id,
        userId,
        logDate,
        value: normalizedValue,
        targetSnapshot,
        completed,
        note: input.note,
      });

      const [allLogs, freezes] = await Promise.all([
        repo.findLogsByHabitId(userId, habit.id),
        repo.findStreakFreezesByHabitId(userId, habit.id),
      ]);
      const streak = calculateSmartStreak(
        habit.scheduleDays,
        allLogs,
        todayDate,
        freezes.map((f) => f.freezeDate),
        { frequencyType: habit.frequencyType, weeklyTarget: habit.weeklyTarget },
      );

      return {
        log: toHabitLogDto(savedLog),
        streak,
      };
    },

    async activateStreakFreeze(
      userId: string,
      timezone: string,
      habitId: string,
      requestedDate?: string,
    ): Promise<ActivateStreakFreezeResponseDto> {
      assertValidHabitId(habitId);

      const habit = await repo.findHabitByIdForUser(userId, habitId);
      if (!habit) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      if (habit.isArchived) {
        throw new AppError(
          400,
          'HABIT_ARCHIVED',
          'Thói quen đã được lưu trữ. Vui lòng khôi phục trước khi dùng Lá chắn bảo vệ chuỗi.',
        );
      }

      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const monthKey = todayDate.slice(0, 7);

      const [logs, existingFreezes, usedThisMonth] = await Promise.all([
        repo.findLogsByHabitId(userId, habitId),
        repo.findStreakFreezesByHabitId(userId, habitId),
        repo.countStreakFreezesForUserInMonth(userId, monthKey),
      ]);

      if (usedThisMonth >= STREAK_FREEZE_MONTHLY_LIMIT) {
        throw new AppError(
          409,
          'STREAK_FREEZE_QUOTA_EXCEEDED',
          `Bạn đã sử dụng hết ${STREAK_FREEZE_MONTHLY_LIMIT} lượt Lá chắn bảo vệ chuỗi trong tháng này.`,
        );
      }

      const existingFrozenSet = new Set(existingFreezes.map((f) => f.freezeDate));
      let targetDate: string;

      if (requestedDate !== undefined) {
        if (!isValidDateString(requestedDate)) {
          throw new AppError(
            400,
            'INVALID_DATE',
            'Ngày bảo vệ chuỗi không hợp lệ (định dạng chuẩn YYYY-MM-DD)',
          );
        }
        const minAllowedDate = addDaysToDateString(todayDate, -STREAK_FREEZE_MAX_LOOKBACK_DAYS);
        if (requestedDate >= todayDate || requestedDate < minAllowedDate) {
          throw new AppError(
            400,
            'INVALID_FREEZE_DATE',
            `Chỉ có thể dùng Lá chắn cho ngày bị lỡ trong vòng ${STREAK_FREEZE_MAX_LOOKBACK_DAYS} ngày gần nhất.`,
          );
        }
        if (!habit.scheduleDays.includes(getIsoWeekday(requestedDate))) {
          throw new AppError(
            400,
            'NOT_SCHEDULED_DAY',
            'Ngày này là ngày nghỉ theo lịch, không làm gãy chuỗi nên không cần dùng Lá chắn.',
          );
        }
        if (existingFrozenSet.has(requestedDate)) {
          throw new AppError(
            409,
            'ALREADY_FROZEN',
            'Ngày này đã được bảo vệ bằng Lá chắn trước đó.',
          );
        }
        const alreadyCompleted = logs.some((l) => l.logDate === requestedDate && l.completed);
        if (alreadyCompleted) {
          throw new AppError(
            400,
            'ALREADY_COMPLETED',
            'Ngày này đã hoàn thành check-in nên không cần dùng Lá chắn.',
          );
        }
        const hasEarlierCompleted = logs.some((l) => l.completed && l.logDate < requestedDate);
        if (!hasEarlierCompleted) {
          throw new AppError(
            400,
            'NO_PRIOR_STREAK',
            'Không có chuỗi check-in trước ngày này để bảo vệ.',
          );
        }
        targetDate = requestedDate;
      } else {
        const autoDate = findLatestFreezableMissedDate(
          habit.scheduleDays,
          logs,
          todayDate,
          existingFrozenSet,
        );
        if (!autoDate) {
          throw new AppError(
            400,
            'NO_FREEZABLE_MISSED_DAY',
            'Không có ngày bỏ lỡ gần đây nào cần bảo vệ chuỗi cho thói quen này.',
          );
        }
        targetDate = autoDate;
      }

      let createdFreeze: StoredStreakFreeze;
      let nextUsedThisMonth: number;

      if (repo.createStreakFreezeAtomic) {
        const atomicResult = await repo.createStreakFreezeAtomic({
          habitId: habit.id,
          userId,
          freezeDate: targetDate,
          monthKey,
          monthlyLimit: STREAK_FREEZE_MONTHLY_LIMIT,
        });
        if ('quotaExceeded' in atomicResult) {
          throw new AppError(
            409,
            'STREAK_FREEZE_QUOTA_EXCEEDED',
            `Bạn đã sử dụng hết ${STREAK_FREEZE_MONTHLY_LIMIT} lượt Lá chắn bảo vệ chuỗi trong tháng này.`,
          );
        }
        createdFreeze = atomicResult.created;
        nextUsedThisMonth = atomicResult.usedThisMonth;
      } else {
        createdFreeze = await repo.createStreakFreeze({
          habitId: habit.id,
          userId,
          freezeDate: targetDate,
          monthKey,
        });
        nextUsedThisMonth = usedThisMonth + 1;
      }

      const updatedFreezes = [createdFreeze, ...existingFreezes];
      const streak = calculateSmartStreak(
        habit.scheduleDays,
        logs,
        todayDate,
        updatedFreezes.map((f) => f.freezeDate),
      );
      const streakFreeze = buildHabitStreakFreezeInfo({
        habit,
        logs,
        freezes: updatedFreezes,
        todayDate,
        usedThisMonth: nextUsedThisMonth,
      });

      return {
        freezeDate: targetDate,
        streak,
        streakFreeze,
      };
    },
  };
}

export type HabitService = ReturnType<typeof createHabitService>;
