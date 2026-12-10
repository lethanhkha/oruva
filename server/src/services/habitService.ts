import {
  calculateSmartStreak,
  getDateStringInTimezone,
  getIsoWeekday,
  isValidDateString,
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
} from '../repositories/habitRepository.js';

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
    timeOfDay: habit.timeOfDay,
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
  ) => {
    const effectiveRefDate =
      habit.isArchived && habit.archivedAt
        ? getDateStringInTimezone(habit.archivedAt, 'Asia/Ho_Chi_Minh')
        : referenceDate;
    return calculateSmartStreak(habit.scheduleDays, logs, effectiveRefDate);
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
      const logs = await repo.findLogsByHabitIds(
        userId,
        userHabits.map((h) => h.id),
      );

      const logsByHabit = new Map<string, StoredHabitLog[]>();
      for (const log of logs) {
        const list = logsByHabit.get(log.habitId) ?? [];
        list.push(log);
        logsByHabit.set(log.habitId, list);
      }

      return userHabits.map((habit) => {
        const habitLogsList = logsByHabit.get(habit.id) ?? [];
        const refDate =
          habit.isArchived && habit.archivedAt
            ? getDateStringInTimezone(habit.archivedAt, timezone)
            : todayDate;

        return {
          ...toHabitDto(habit),
          streak: calculateSmartStreak(habit.scheduleDays, habitLogsList, refDate),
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
        timeOfDay: input.timeOfDay,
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
        timeOfDay: input.timeOfDay,
        colorToken: input.colorToken,
        iconName: input.iconName,
        sortOrder: input.sortOrder,
      });

      if (!updated) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      const logs = await repo.findLogsByHabitId(userId, habitId);
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const refDate =
        updated.isArchived && updated.archivedAt
          ? getDateStringInTimezone(updated.archivedAt, timezone)
          : todayDate;

      return {
        ...toHabitDto(updated),
        streak: calculateSmartStreak(updated.scheduleDays, logs, refDate),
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

      const logs = await repo.findLogsByHabitId(userId, habitId);
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const refDate =
        updated.isArchived && updated.archivedAt
          ? getDateStringInTimezone(updated.archivedAt, timezone)
          : todayDate;

      return {
        ...toHabitDto(updated),
        streak: calculateSmartStreak(updated.scheduleDays, logs, refDate),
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
      const allLogs = await repo.findLogsByHabitIds(
        userId,
        activeHabits.map((h) => h.id),
      );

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

      const weekday = getIsoWeekday(targetDate);
      const scheduledHabits: TodayHabitItemDto[] = [];
      const otherHabits: TodayHabitItemDto[] = [];

      for (const habit of activeHabits) {
        const habitLogsList = logsByHabit.get(habit.id) ?? [];
        const dayLog = logForDateByHabit.get(habit.id);
        const isScheduled = habit.scheduleDays.includes(weekday);

        const item: TodayHabitItemDto = {
          habit: {
            ...toHabitDto(habit),
            streak: computeStreakForHabit(habit, habitLogsList, todayDate),
          },
          isScheduled,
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
        completed = normalizedValue >= targetSnapshot;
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

      const allLogs = await repo.findLogsByHabitId(userId, habit.id);
      const streak = calculateSmartStreak(habit.scheduleDays, allLogs, todayDate);

      return {
        log: toHabitLogDto(savedLog),
        streak,
      };
    },
  };
}

export type HabitService = ReturnType<typeof createHabitService>;
