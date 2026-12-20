import {
  addDaysToDateString,
  calculateSmartStreak,
  computeHeatmapLevel,
  evaluateMilestones,
  getDateStringInTimezone,
  getIsoWeekday,
  getWeekDateStrings,
  ORUVA_EXPORT_SCHEMA_VERSION,
  type ExportedHabitDto,
  type ExportedHabitLogDto,
  type ExportedStreakFreezeDto,
  type HabitDto,
  type HabitHeatmapDayDto,
  type HabitNoteItemDto,
  type HabitStatsResponseDto,
  type HeatmapDayDto,
  type MilestonesResponseDto,
  type StatsDailySeriesItemDto,
  type StatsExportFormat,
  type StatsExportJsonDto,
  type StatsHabitQuery,
  type StatsImportPayload,
  type StatsImportResponseDto,
  type StatsOverviewQuery,
  type StatsOverviewResponseDto,
  type StatsPeriodComparisonDto,
  type StatsPeriodMetaDto,
  type TopHabitStatDto,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import {
  createDrizzleHabitRepository,
  type HabitRepository,
  type StoredHabit,
  type StoredHabitLog,
} from '../repositories/habitRepository.js';
import { buildHabitStreakFreezeInfo, buildStreakFreezeQuota } from './streakFreezeHelper.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEEKDAY_SHORT_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

const TIME_OF_DAY_EXPORT_LABELS = {
  morning: 'Sáng',
  afternoon: 'Chiều',
  evening: 'Tối',
  anytime: 'Bất kỳ',
} as const;

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toExportedHabit(habit: StoredHabit): ExportedHabitDto {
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

function toExportedLog(log: StoredHabitLog): ExportedHabitLogDto {
  return {
    habitId: log.habitId,
    logDate: log.logDate,
    value: log.value,
    targetSnapshot: log.targetSnapshot,
    completed: log.completed,
    note: log.note,
    updatedAt: log.updatedAt.toISOString(),
  };
}

export type StatsServiceOptions = {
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

function formatDayMonth(dateStr: string): string {
  const [, month, day] = dateStr.split('-');
  return `${day}/${month}`;
}

function getDaysInCalendarMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function getMondayAlignedHeatmapStart(todayDate: string, months: number): string {
  const approxDays = months * 30 - 1;
  const approxStart = addDaysToDateString(todayDate, -approxDays);
  const startIso = getIsoWeekday(approxStart);
  return addDaysToDateString(approxStart, -(startIso - 1));
}

function enumerateDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dates.push(cursor);
    cursor = addDaysToDateString(cursor, 1);
  }
  return dates;
}

function getHabitEffectiveStartDate(
  habit: StoredHabit,
  habitLogs: StoredHabitLog[],
  timezone: string,
): string {
  const createdDate = getDateStringInTimezone(habit.createdAt, timezone);
  let earliest = createdDate;
  for (const log of habitLogs) {
    if (log.logDate < earliest) {
      earliest = log.logDate;
    }
  }
  return earliest;
}

export function createStatsService(options: StatsServiceOptions = {}) {
  const repo = options.repo ?? createDrizzleHabitRepository();
  const getNow = options.now ?? (() => new Date());

  return {
    async getOverview(
      userId: string,
      timezone: string,
      query: StatsOverviewQuery,
    ): Promise<StatsOverviewResponseDto> {
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const activeHabits = await repo.listHabitsByUser(userId, false);
      const activeHabitIds = activeHabits.map((h) => h.id);
      const [logs, freezes] = await Promise.all([
        repo.findLogsByHabitIds(userId, activeHabitIds),
        repo.findStreakFreezesByHabitIds(userId, activeHabitIds),
      ]);

      const logsByHabit = new Map<string, StoredHabitLog[]>();
      const logByHabitDate = new Map<string, StoredHabitLog>();

      for (const log of logs) {
        const list = logsByHabit.get(log.habitId) ?? [];
        list.push(log);
        logsByHabit.set(log.habitId, list);
        logByHabitDate.set(`${log.habitId}:${log.logDate}`, log);
      }

      const freezesByHabit = new Map<string, string[]>();
      for (const freeze of freezes) {
        const list = freezesByHabit.get(freeze.habitId) ?? [];
        list.push(freeze.freezeDate);
        freezesByHabit.set(freeze.habitId, list);
      }

      const scheduleSets = new Map<string, Set<number>>();
      const startDateByHabit = new Map<string, string>();
      const streakByHabit = new Map<string, { current: number; longest: number }>();

      for (const habit of activeHabits) {
        scheduleSets.set(habit.id, new Set(habit.scheduleDays));
        const habitLogs = logsByHabit.get(habit.id) ?? [];
        startDateByHabit.set(habit.id, getHabitEffectiveStartDate(habit, habitLogs, timezone));
        const frozenDates = freezesByHabit.get(habit.id) ?? [];
        streakByHabit.set(
          habit.id,
          calculateSmartStreak(habit.scheduleDays, habitLogs, todayDate, frozenDates, {
            frequencyType: habit.frequencyType,
            weeklyTarget: habit.weeklyTarget,
          }),
        );
      }

      const computeDayStats = (dateStr: string) => {
        const weekday = getIsoWeekday(dateStr);
        let scheduledCount = 0;
        let completedScheduled = 0;
        let completedBonus = 0;

        for (const habit of activeHabits) {
          const startDate = startDateByHabit.get(habit.id)!;
          const isScheduled = dateStr >= startDate && scheduleSets.get(habit.id)!.has(weekday);
          const isCompleted = logByHabitDate.get(`${habit.id}:${dateStr}`)?.completed === true;

          if (isScheduled) {
            scheduledCount += 1;
            if (isCompleted) completedScheduled += 1;
          } else if (isCompleted) {
            completedBonus += 1;
          }
        }

        const completedCount = completedScheduled + completedBonus;
        const percentage =
          scheduledCount > 0
            ? Math.min(100, Math.round((completedScheduled / scheduledCount) * 100))
            : completedBonus > 0
              ? 100
              : 0;

        return {
          scheduledCount,
          completedScheduled,
          completedBonus,
          completedCount,
          percentage,
        };
      };

      // 1. Heatmap (Monday-aligned for clean 7-row grid)
      const heatmapStart = getMondayAlignedHeatmapStart(todayDate, query.months);
      const heatmapDates = enumerateDates(heatmapStart, todayDate);
      const heatmap: HeatmapDayDto[] = heatmapDates.map((dateStr) => {
        const stats = computeDayStats(dateStr);
        return {
          date: dateStr,
          completedCount: stats.completedCount,
          scheduledCount: stats.scheduledCount,
          percentage: stats.percentage,
          level: computeHeatmapLevel(stats.percentage),
        };
      });

      // 2. Range dates, previous period dates & Daily / Weekly series
      let rangeDates: string[];
      let prevRangeDates: string[];
      let dailySeries: StatsDailySeriesItemDto[];
      let period: StatsPeriodMetaDto;

      if (query.range === 'week') {
        const anchorDate = addDaysToDateString(todayDate, query.offset * 7);
        const weekDates = getWeekDateStrings(anchorDate);
        const weekStart = weekDates[0]!;
        const weekEnd = weekDates[6]!;
        rangeDates = weekDates.filter((d) => d <= todayDate);
        prevRangeDates = getWeekDateStrings(addDaysToDateString(anchorDate, -7));

        const rangeLabel = `${formatDayMonth(weekStart)} – ${formatDayMonth(weekEnd)}`;
        period = {
          offset: query.offset,
          label:
            query.offset === 0
              ? `Tuần này (${rangeLabel})`
              : query.offset === -1
                ? `Tuần trước (${rangeLabel})`
                : rangeLabel,
          startDate: weekStart,
          endDate: weekEnd,
          canGoNext: query.offset < 0,
        };

        dailySeries = weekDates.map((dateStr, idx) => {
          if (dateStr > todayDate) {
            return {
              key: dateStr,
              label: WEEKDAY_SHORT_LABELS[idx]!,
              sublabel: formatDayMonth(dateStr),
              completedCount: 0,
              scheduledCount: 0,
              percentage: 0,
            };
          }
          const stats = computeDayStats(dateStr);
          return {
            key: dateStr,
            label: WEEKDAY_SHORT_LABELS[idx]!,
            sublabel: formatDayMonth(dateStr),
            completedCount: stats.completedCount,
            scheduledCount: stats.scheduledCount,
            percentage: stats.percentage,
          };
        });
      } else {
        const [yearStr, monthStr] = todayDate.split('-');
        const target = shiftYearMonth(Number(yearStr), Number(monthStr), query.offset);
        const prevTarget = shiftYearMonth(target.year, target.month, -1);

        const totalDaysInMonth = getDaysInCalendarMonth(target.year, target.month);
        const monthPrefix = `${target.year}-${String(target.month).padStart(2, '0')}`;
        const firstOfMonth = `${monthPrefix}-01`;
        const lastOfMonth = `${monthPrefix}-${String(totalDaysInMonth).padStart(2, '0')}`;
        const effectiveEnd = lastOfMonth <= todayDate ? lastOfMonth : todayDate;

        rangeDates = firstOfMonth <= effectiveEnd ? enumerateDates(firstOfMonth, effectiveEnd) : [];

        const prevTotalDays = getDaysInCalendarMonth(prevTarget.year, prevTarget.month);
        const prevPrefix = `${prevTarget.year}-${String(prevTarget.month).padStart(2, '0')}`;
        prevRangeDates = enumerateDates(
          `${prevPrefix}-01`,
          `${prevPrefix}-${String(prevTotalDays).padStart(2, '0')}`,
        );

        period = {
          offset: query.offset,
          label: `Tháng ${target.month}/${target.year}`,
          startDate: firstOfMonth,
          endDate: lastOfMonth,
          canGoNext: query.offset < 0,
        };

        // Group calendar month into 4-5 weekly buckets (1-7, 8-14, 15-21, 22-28, 29-end)
        const buckets: Array<{ startDay: number; endDay: number }> = [];
        for (let startDay = 1; startDay <= totalDaysInMonth; startDay += 7) {
          buckets.push({
            startDay,
            endDay: Math.min(startDay + 6, totalDaysInMonth),
          });
        }

        dailySeries = buckets.map((bucket, idx) => {
          let scheduledSum = 0;
          let completedScheduledSum = 0;
          let completedTotalSum = 0;

          for (let d = bucket.startDay; d <= bucket.endDay; d += 1) {
            const dateStr = `${monthPrefix}-${String(d).padStart(2, '0')}`;
            if (dateStr > todayDate) continue;
            const stats = computeDayStats(dateStr);
            scheduledSum += stats.scheduledCount;
            completedScheduledSum += stats.completedScheduled;
            completedTotalSum += stats.completedCount;
          }

          const percentage =
            scheduledSum > 0
              ? Math.min(100, Math.round((completedScheduledSum / scheduledSum) * 100))
              : completedTotalSum > 0
                ? 100
                : 0;

          return {
            key: `${monthPrefix}-w${idx + 1}`,
            label: `Tuần ${idx + 1}`,
            sublabel: `${bucket.startDay}–${bucket.endDay}/${target.month}`,
            completedCount: completedTotalSum,
            scheduledCount: scheduledSum,
            percentage,
          };
        });
      }

      // 3. Summary KPIs & Period Comparison
      const summarizeDates = (dates: string[]) => {
        let totalScheduled = 0;
        let totalCompletedScheduled = 0;
        let totalCompletedCheckins = 0;
        let perfectDays = 0;

        for (const dateStr of dates) {
          const stats = computeDayStats(dateStr);
          totalScheduled += stats.scheduledCount;
          totalCompletedScheduled += stats.completedScheduled;
          totalCompletedCheckins += stats.completedCount;
          if (stats.scheduledCount > 0 && stats.completedScheduled >= stats.scheduledCount) {
            perfectDays += 1;
          }
        }

        const completionRate =
          totalScheduled > 0
            ? Math.min(100, Math.round((totalCompletedScheduled / totalScheduled) * 100))
            : 0;

        return { completionRate, perfectDays, totalCompletedCheckins };
      };

      const currentSummary = summarizeDates(rangeDates);
      const prevSummary = summarizeDates(prevRangeDates);

      const comparison: StatsPeriodComparisonDto = {
        previousCompletionRate: prevSummary.completionRate,
        completionRateDelta: currentSummary.completionRate - prevSummary.completionRate,
        previousPerfectDays: prevSummary.perfectDays,
        perfectDaysDelta: currentSummary.perfectDays - prevSummary.perfectDays,
        previousCompletedCheckins: prevSummary.totalCompletedCheckins,
        completedCheckinsDelta:
          currentSummary.totalCompletedCheckins - prevSummary.totalCompletedCheckins,
      };

      const { completionRate, perfectDays, totalCompletedCheckins } = currentSummary;

      let longestStreak = 0;
      for (const streak of streakByHabit.values()) {
        if (streak.longest > longestStreak) {
          longestStreak = streak.longest;
        }
      }

      // 4. Top habits ranking
      const topHabits: TopHabitStatDto[] = activeHabits
        .map((habit) => {
          const scheduleSet = scheduleSets.get(habit.id)!;
          const effectiveStartDate = startDateByHabit.get(habit.id)!;
          let scheduledDays = 0;
          let completedScheduledDays = 0;
          let completedDays = 0;

          for (const dateStr of rangeDates) {
            const isScheduled =
              dateStr >= effectiveStartDate && scheduleSet.has(getIsoWeekday(dateStr));
            const isCompleted = logByHabitDate.get(`${habit.id}:${dateStr}`)?.completed === true;

            if (isScheduled) {
              scheduledDays += 1;
              if (isCompleted) completedScheduledDays += 1;
            }
            if (isCompleted) {
              completedDays += 1;
            }
          }

          const habitCompletionRate =
            scheduledDays > 0
              ? Math.min(100, Math.round((completedScheduledDays / scheduledDays) * 100))
              : completedDays > 0
                ? 100
                : 0;

          return {
            id: habit.id,
            name: habit.name,
            colorToken: habit.colorToken,
            iconName: habit.iconName,
            type: habit.type,
            completionRate: habitCompletionRate,
            completedDays,
            scheduledDays,
            streak: streakByHabit.get(habit.id) ?? { current: 0, longest: 0 },
          };
        })
        .sort(
          (a, b) =>
            b.completionRate - a.completionRate ||
            b.streak.current - a.streak.current ||
            b.completedDays - a.completedDays ||
            a.name.localeCompare(b.name, 'vi'),
        );

      return {
        range: query.range,
        todayDate,
        period,
        comparison,
        summary: {
          completionRate,
          perfectDays,
          longestStreak,
          totalCompletedCheckins,
          activeHabitsCount: activeHabits.length,
        },
        dailySeries,
        heatmap,
        topHabits,
      };
    },

    async getHabitStats(
      userId: string,
      timezone: string,
      habitId: string,
      query: StatsHabitQuery,
    ): Promise<HabitStatsResponseDto> {
      if (!UUID_REGEX.test(habitId)) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      const habit = await repo.findHabitByIdForUser(userId, habitId);
      if (!habit) {
        throw new AppError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }

      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const monthKey = todayDate.slice(0, 7);
      const [logs, freezes, usedThisMonth] = await Promise.all([
        repo.findLogsByHabitId(userId, habitId),
        repo.findStreakFreezesByHabitId(userId, habitId),
        repo.countStreakFreezesForUserInMonth(userId, monthKey),
      ]);
      const frozenDateSet = new Set(freezes.map((f) => f.freezeDate));
      const logByDate = new Map<string, StoredHabitLog>();
      let totalCompletedDays = 0;

      for (const log of logs) {
        logByDate.set(log.logDate, log);
        if (log.completed && log.logDate <= todayDate) {
          totalCompletedDays += 1;
        }
      }

      const refDate =
        habit.isArchived && habit.archivedAt
          ? getDateStringInTimezone(habit.archivedAt, timezone)
          : todayDate;

      const streak = calculateSmartStreak(habit.scheduleDays, logs, refDate, frozenDateSet, {
        frequencyType: habit.frequencyType,
        weeklyTarget: habit.weeklyTarget,
      });
      const streakFreeze = buildHabitStreakFreezeInfo({
        habit,
        logs,
        freezes,
        todayDate,
        usedThisMonth,
      });

      // 30-day completion rate
      const scheduleSet = new Set(habit.scheduleDays);
      const effectiveStartDate = getHabitEffectiveStartDate(habit, logs, timezone);
      const start30d = addDaysToDateString(todayDate, -29);
      const dates30d = enumerateDates(start30d, todayDate);
      let scheduledDays30d = 0;
      let completedDays30d = 0;

      for (const dateStr of dates30d) {
        const isScheduled =
          dateStr >= effectiveStartDate && scheduleSet.has(getIsoWeekday(dateStr));
        const isCompleted = logByDate.get(dateStr)?.completed === true;
        if (isScheduled) {
          scheduledDays30d += 1;
          if (isCompleted) completedDays30d += 1;
        }
      }

      const completionRate30d =
        scheduledDays30d > 0
          ? Math.min(100, Math.round((completedDays30d / scheduledDays30d) * 100))
          : 0;

      // Habit heatmap
      const heatmapStart = getMondayAlignedHeatmapStart(todayDate, query.months);
      const heatmapDates = enumerateDates(heatmapStart, todayDate);
      const heatmap: HabitHeatmapDayDto[] = heatmapDates.map((dateStr) => {
        const log = logByDate.get(dateStr);
        const isScheduled =
          dateStr >= effectiveStartDate && scheduleSet.has(getIsoWeekday(dateStr));
        const value = log?.value ?? 0;
        const targetSnapshot = log?.targetSnapshot ?? habit.targetValue;
        const completed = log?.completed === true;
        const percentage = completed
          ? 100
          : targetSnapshot > 0
            ? Math.min(100, Math.round((value / targetSnapshot) * 100))
            : 0;

        return {
          date: dateStr,
          completed,
          isScheduled,
          isFrozen: frozenDateSet.has(dateStr),
          value,
          targetSnapshot,
          percentage,
          level: computeHeatmapLevel(percentage),
          note: log?.note ?? null,
        };
      });

      const recentNotes: HabitNoteItemDto[] = logs
        .filter(
          (log) => log.note !== null && log.note.trim().length > 0 && log.logDate <= todayDate,
        )
        .sort((a, b) => b.logDate.localeCompare(a.logDate))
        .slice(0, 20)
        .map((log) => ({
          logDate: log.logDate,
          value: log.value,
          targetSnapshot: log.targetSnapshot,
          completed: log.completed,
          note: log.note!,
          updatedAt: log.updatedAt.toISOString(),
        }));

      return {
        habit: toHabitDto(habit),
        todayDate,
        streak,
        streakFreeze,
        completionRate30d,
        completedDays30d,
        scheduledDays30d,
        totalCompletedDays,
        heatmap,
        recentNotes,
      };
    },

    async getMilestones(userId: string, timezone: string): Promise<MilestonesResponseDto> {
      const todayDate = getDateStringInTimezone(getNow(), timezone);
      const monthKey = todayDate.slice(0, 7);

      const [activeHabits, archivedHabits, usedThisMonth] = await Promise.all([
        repo.listHabitsByUser(userId, false),
        repo.listHabitsByUser(userId, true),
        repo.countStreakFreezesForUserInMonth(userId, monthKey),
      ]);

      const allHabits = [...activeHabits, ...archivedHabits];
      const allHabitIds = allHabits.map((h) => h.id);

      const [allLogs, allFreezes] = await Promise.all([
        repo.findLogsByHabitIds(userId, allHabitIds),
        repo.findStreakFreezesByHabitIds(userId, allHabitIds),
      ]);

      const logsByHabit = new Map<string, StoredHabitLog[]>();
      const freezesByHabit = new Map<string, string[]>();
      const completedByDateHabit = new Set<string>();
      const candidateDates = new Set<string>();
      let totalCompletedCheckins = 0;

      for (const log of allLogs) {
        const list = logsByHabit.get(log.habitId) ?? [];
        list.push(log);
        logsByHabit.set(log.habitId, list);
        if (log.completed && log.logDate <= todayDate) {
          totalCompletedCheckins += 1;
          completedByDateHabit.add(`${log.habitId}:${log.logDate}`);
          candidateDates.add(log.logDate);
        }
      }

      for (const freeze of allFreezes) {
        const list = freezesByHabit.get(freeze.habitId) ?? [];
        list.push(freeze.freezeDate);
        freezesByHabit.set(freeze.habitId, list);
      }

      let longestStreak = 0;
      for (const habit of allHabits) {
        const habitLogs = logsByHabit.get(habit.id) ?? [];
        const frozenDates = freezesByHabit.get(habit.id) ?? [];
        const refDate =
          habit.isArchived && habit.archivedAt
            ? getDateStringInTimezone(habit.archivedAt, timezone)
            : todayDate;
        const streak = calculateSmartStreak(habit.scheduleDays, habitLogs, refDate, frozenDates, {
          frequencyType: habit.frequencyType,
          weeklyTarget: habit.weeklyTarget,
        });
        if (streak.longest > longestStreak) {
          longestStreak = streak.longest;
        }
      }

      // Compute total perfect days (100% of scheduled active habits completed on that date)
      let totalPerfectDays = 0;
      if (activeHabits.length > 0 && candidateDates.size > 0) {
        const activeSchedules = activeHabits.map((h) => ({
          id: h.id,
          scheduleSet: new Set(h.scheduleDays),
          effectiveStartDate: getHabitEffectiveStartDate(h, logsByHabit.get(h.id) ?? [], timezone),
        }));

        for (const dateStr of candidateDates) {
          const weekday = getIsoWeekday(dateStr);
          let scheduledCount = 0;
          let completedScheduled = 0;

          for (const habit of activeSchedules) {
            if (dateStr >= habit.effectiveStartDate && habit.scheduleSet.has(weekday)) {
              scheduledCount += 1;
              if (completedByDateHabit.has(`${habit.id}:${dateStr}`)) {
                completedScheduled += 1;
              }
            }
          }

          if (scheduledCount > 0 && completedScheduled >= scheduledCount) {
            totalPerfectDays += 1;
          }
        }
      }

      const milestones = evaluateMilestones({
        longestStreak,
        totalCompletedCheckins,
        totalPerfectDays,
      });

      return {
        milestones,
        streakFreeze: buildStreakFreezeQuota(todayDate, usedThisMonth),
      };
    },

    async exportData(
      userId: string,
      timezone: string,
      format: StatsExportFormat,
    ): Promise<{ filename: string; contentType: string; body: string }> {
      const [activeHabits, archivedHabits] = await Promise.all([
        repo.listHabitsByUser(userId, false),
        repo.listHabitsByUser(userId, true),
      ]);
      const allHabits = [...activeHabits, ...archivedHabits];
      const allHabitIds = allHabits.map((h) => h.id);
      const [logs, freezes] = await Promise.all([
        repo.findLogsByHabitIds(userId, allHabitIds),
        repo.findStreakFreezesByHabitIds(userId, allHabitIds),
      ]);

      const now = getNow();
      const todayDate = getDateStringInTimezone(now, timezone);
      const filename = `oruva-export-${todayDate}.${format}`;

      const habitById = new Map(allHabits.map((h) => [h.id, h]));
      const sortedLogs = [...logs].sort((a, b) => {
        const dateCmp = b.logDate.localeCompare(a.logDate);
        if (dateCmp !== 0) return dateCmp;
        const habitA = habitById.get(a.habitId);
        const habitB = habitById.get(b.habitId);
        if (!habitA || !habitB) return a.habitId.localeCompare(b.habitId);
        return habitA.sortOrder - habitB.sortOrder || habitA.name.localeCompare(habitB.name, 'vi');
      });

      if (format === 'json') {
        const exportedFreezes: ExportedStreakFreezeDto[] = freezes.map((f) => ({
          habitId: f.habitId,
          freezeDate: f.freezeDate,
          monthKey: f.monthKey,
        }));
        const payload: StatsExportJsonDto = {
          meta: {
            app: 'Oruva',
            version: ORUVA_EXPORT_SCHEMA_VERSION,
            exportedAt: now.toISOString(),
            timezone,
            totalHabits: allHabits.length,
            totalLogs: sortedLogs.length,
          },
          habits: allHabits.map(toExportedHabit),
          logs: sortedLogs.map(toExportedLog),
          streakFreezes: exportedFreezes,
        };

        return {
          filename,
          contentType: 'application/json; charset=utf-8',
          body: JSON.stringify(payload, null, 2),
        };
      }

      const headers = [
        'Ngày',
        'Tên thói quen',
        'Loại',
        'Buổi',
        'Giá trị',
        'Mục tiêu',
        'Đơn vị',
        'Hoàn thành',
        'Ghi chú',
        'Trạng thái thói quen',
      ];

      const rows = sortedLogs
        .map((log) => {
          const habit = habitById.get(log.habitId);
          if (!habit) return null;
          return [
            log.logDate,
            habit.name,
            habit.type === 'measurable' ? 'Đo lường' : 'Đánh dấu',
            TIME_OF_DAY_EXPORT_LABELS[habit.timeOfDay],
            log.value,
            log.targetSnapshot,
            habit.unit ?? '',
            log.completed ? 'Hoàn thành' : 'Chưa đạt',
            log.note ?? '',
            habit.isArchived ? 'Đã lưu trữ' : 'Đang hoạt động',
          ]
            .map(escapeCsvCell)
            .join(',');
        })
        .filter((row): row is string => row !== null);

      const csvBody = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
      return {
        filename,
        contentType: 'text/csv; charset=utf-8',
        body: csvBody,
      };
    },

    async importData(userId: string, payload: StatsImportPayload): Promise<StatsImportResponseDto> {
      const executeImport = async (txRepo: HabitRepository): Promise<StatsImportResponseDto> => {
        const [activeHabits, archivedHabits] = await Promise.all([
          txRepo.listHabitsByUser(userId, false),
          txRepo.listHabitsByUser(userId, true),
        ]);
        const existingHabits = [...activeHabits, ...archivedHabits];

        // Ghép theo cặp (tên chuẩn hóa + loại), mỗi thói quen hiện có chỉ ghép tối đa 1 lần
        const existingBuckets = new Map<string, StoredHabit[]>();
        for (const habit of existingHabits) {
          const key = `${habit.name.trim().toLowerCase()}::${habit.type}`;
          const list = existingBuckets.get(key) ?? [];
          list.push(habit);
          existingBuckets.set(key, list);
        }

        const idMap = new Map<string, string>();
        let importedHabits = 0;
        let mergedHabits = 0;

        for (const item of payload.habits) {
          const key = `${item.name.trim().toLowerCase()}::${item.type}`;
          const bucket = existingBuckets.get(key);
          const matched = bucket?.shift();

          if (matched) {
            await txRepo.updateHabit(userId, matched.id, {
              description: item.description ?? null,
              targetValue: item.targetValue,
              unit: item.unit ?? null,
              stepValue: item.stepValue,
              scheduleDays: item.scheduleDays,
              frequencyType: item.frequencyType,
              weeklyTarget: item.weeklyTarget ?? null,
              goalDirection: item.goalDirection,
              category: item.category,
              timeOfDay: item.timeOfDay,
              reminderTime: item.reminderTime ?? null,
              colorToken: item.colorToken,
              iconName: item.iconName,
              sortOrder: item.sortOrder,
            });

            if (matched.isArchived !== item.isArchived) {
              await txRepo.setHabitArchived(userId, matched.id, item.isArchived);
            }

            idMap.set(item.id, matched.id);
            mergedHabits += 1;
          } else {
            const created = await txRepo.createHabit({
              userId,
              name: item.name,
              description: item.description ?? null,
              type: item.type,
              targetValue: item.targetValue,
              unit: item.unit ?? null,
              stepValue: item.stepValue,
              scheduleDays: item.scheduleDays,
              frequencyType: item.frequencyType,
              weeklyTarget: item.weeklyTarget ?? null,
              goalDirection: item.goalDirection,
              category: item.category,
              timeOfDay: item.timeOfDay,
              reminderTime: item.reminderTime ?? null,
              colorToken: item.colorToken,
              iconName: item.iconName,
              sortOrder: item.sortOrder,
              isArchived: item.isArchived,
              archivedAt: item.archivedAt ? new Date(item.archivedAt) : null,
            });

            idMap.set(item.id, created.id);
            importedHabits += 1;
          }
        }

        let importedLogs = 0;
        let skippedLogs = 0;

        for (const log of payload.logs) {
          const targetHabitId = idMap.get(log.habitId);
          if (!targetHabitId) {
            skippedLogs += 1;
            continue;
          }

          await txRepo.upsertHabitLog({
            habitId: targetHabitId,
            userId,
            logDate: log.logDate,
            value: log.value,
            targetSnapshot: log.targetSnapshot,
            completed: log.completed,
            note: log.note ?? null,
          });
          importedLogs += 1;
        }

        let importedFreezes = 0;
        const freezesInput = payload.streakFreezes ?? [];
        if (freezesInput.length > 0) {
          const targetHabitIds = Array.from(new Set(idMap.values()));
          const existingFreezes = await txRepo.findStreakFreezesByHabitIds(userId, targetHabitIds);
          const existingFreezeKeys = new Set(
            existingFreezes.map((f) => `${f.habitId}:${f.freezeDate}`),
          );

          for (const freeze of freezesInput) {
            const targetHabitId = idMap.get(freeze.habitId);
            if (!targetHabitId) continue;
            const dedupeKey = `${targetHabitId}:${freeze.freezeDate}`;
            if (existingFreezeKeys.has(dedupeKey)) continue;

            const monthKey = freeze.monthKey ?? freeze.freezeDate.slice(0, 7);
            if (txRepo.upsertStreakFreezeIgnoreConflict) {
              const inserted = await txRepo.upsertStreakFreezeIgnoreConflict({
                habitId: targetHabitId,
                userId,
                freezeDate: freeze.freezeDate,
                monthKey,
              });
              if (inserted) {
                existingFreezeKeys.add(dedupeKey);
                importedFreezes += 1;
              }
            } else {
              await txRepo.createStreakFreeze({
                habitId: targetHabitId,
                userId,
                freezeDate: freeze.freezeDate,
                monthKey,
              });
              existingFreezeKeys.add(dedupeKey);
              importedFreezes += 1;
            }
          }
        }

        return {
          importedHabits,
          mergedHabits,
          importedLogs,
          skippedLogs,
          importedFreezes,
        };
      };

      return repo.runInTransaction ? repo.runInTransaction(executeImport) : executeImport(repo);
    },
  };
}

export type StatsService = ReturnType<typeof createStatsService>;
