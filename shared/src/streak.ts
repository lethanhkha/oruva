import { addDaysToDateString, getIsoWeekday } from './date.js';
import type { HabitFrequencyType } from './schemas/common.js';

export type StreakLogEntry = {
  logDate: string; // YYYY-MM-DD
  completed: boolean;
};

export type StreakResult = {
  current: number;
  longest: number;
};

export type StreakOptions = {
  frequencyType?: HabitFrequencyType;
  weeklyTarget?: number | null;
};

function getWeekStartDate(dateStr: string): string {
  return addDaysToDateString(dateStr, -(getIsoWeekday(dateStr) - 1));
}

export function computeWeeklyProgress(
  logs: readonly StreakLogEntry[],
  referenceDate: string,
  weeklyTarget: number,
): { completed: number; target: number; met: boolean } {
  const weekStart = getWeekStartDate(referenceDate);
  const weekEnd = addDaysToDateString(weekStart, 6);
  const completedDates = new Set<string>();
  for (const log of logs) {
    if (!log.completed) continue;
    if (log.logDate >= weekStart && log.logDate <= weekEnd && log.logDate <= referenceDate) {
      completedDates.add(log.logDate);
    }
  }
  const completed = completedDates.size;
  return {
    completed,
    target: weeklyTarget,
    met: completed >= weeklyTarget,
  };
}

export const STREAK_FREEZE_MONTHLY_LIMIT = 2;
export const STREAK_FREEZE_MAX_LOOKBACK_DAYS = 7;

/**
 * Smart Streak Engine (PRD 5.2 + Oruva v2.0 Streak Freeze):
 * - scheduleDays: ISO weekdays 1 (T2) .. 7 (CN).
 * - Rest day (not in scheduleDays):
 *   - Not completed => does NOT break streak.
 *   - Completed => bonus +1 to streak.
 * - Frozen day (in frozenDates):
 *   - Protects a missed scheduled day from breaking the streak (bridges without adding +1).
 * - Today (referenceDate):
 *   - If today is scheduled and not yet completed, currentStreak is NOT reset to 0 yet;
 *     it reflects the active streak up to the day before today.
 *   - If today is completed, it counts toward currentStreak.
 */
export function calculateSmartStreak(
  scheduleDays: readonly number[],
  logs: readonly StreakLogEntry[],
  referenceDate: string,
  frozenDates: readonly string[] | ReadonlySet<string> = [],
  options: StreakOptions = {},
): StreakResult {
  const completedDates = new Set<string>();
  let earliestCompleted: string | null = null;

  for (const log of logs) {
    if (!log.completed) continue;
    // Ignore future logs beyond referenceDate for streak calculation
    if (log.logDate > referenceDate) continue;
    completedDates.add(log.logDate);
    if (earliestCompleted === null || log.logDate < earliestCompleted) {
      earliestCompleted = log.logDate;
    }
  }

  if (completedDates.size === 0 || earliestCompleted === null) {
    return { current: 0, longest: 0 };
  }

  const frozenSet = frozenDates instanceof Set ? frozenDates : new Set(frozenDates);

  if (
    options.frequencyType === 'weekly_target' &&
    options.weeklyTarget &&
    options.weeklyTarget >= 1
  ) {
    const target = options.weeklyTarget;
    const weekCountMap = new Map<string, number>();
    for (const dateStr of completedDates) {
      const wk = getWeekStartDate(dateStr);
      weekCountMap.set(wk, (weekCountMap.get(wk) ?? 0) + 1);
    }

    const weekHasFreeze = (wkStart: string): boolean => {
      for (let i = 0; i < 7; i += 1) {
        if (frozenSet.has(addDaysToDateString(wkStart, i))) return true;
      }
      return false;
    };

    const currentWeekStart = getWeekStartDate(referenceDate);
    let longest = 0;
    let running = 0;
    let wkCursor = getWeekStartDate(earliestCompleted);

    while (wkCursor <= currentWeekStart) {
      const count = weekCountMap.get(wkCursor) ?? 0;
      if (wkCursor === currentWeekStart) {
        if (count > 0) {
          longest = Math.max(longest, running + count);
        }
      } else if (count >= target) {
        running += count;
        longest = Math.max(longest, running);
      } else if (weekHasFreeze(wkCursor)) {
        running += count;
        longest = Math.max(longest, running);
      } else {
        running = 0;
      }
      wkCursor = addDaysToDateString(wkCursor, 7);
    }

    let current = weekCountMap.get(currentWeekStart) ?? 0;
    let backWk = addDaysToDateString(currentWeekStart, -7);
    const earliestWk = getWeekStartDate(earliestCompleted);
    while (backWk >= earliestWk) {
      const count = weekCountMap.get(backWk) ?? 0;
      if (count >= target) {
        current += count;
      } else if (weekHasFreeze(backWk)) {
        current += count;
      } else {
        break;
      }
      backWk = addDaysToDateString(backWk, -7);
    }

    return {
      current,
      longest: Math.max(longest, current),
    };
  }

  const scheduleSet = new Set(scheduleDays);

  // 1. Compute longestStreak by scanning chronologically from earliestCompleted to referenceDate
  let longest = 0;
  let running = 0;
  let cursor = earliestCompleted;

  while (cursor <= referenceDate) {
    const isCompleted = completedDates.has(cursor);
    const isScheduled = scheduleSet.has(getIsoWeekday(cursor));
    const isFrozen = frozenSet.has(cursor);

    if (isCompleted) {
      running += 1;
      if (running > longest) {
        longest = running;
      }
    } else if (isScheduled && cursor < referenceDate && !isFrozen) {
      // Missed an unprotected scheduled day before today => breaks streak
      running = 0;
    }
    // Rest day, frozen day, OR today without check-in => does not break streak

    cursor = addDaysToDateString(cursor, 1);
  }

  // 2. Compute currentStreak by walking backward from referenceDate
  let current = 0;
  let backCursor = referenceDate;

  // If today is completed, count it; if not completed, start checking from yesterday
  if (completedDates.has(backCursor)) {
    current += 1;
  }
  backCursor = addDaysToDateString(backCursor, -1);

  while (backCursor >= earliestCompleted) {
    const isCompleted = completedDates.has(backCursor);
    const isScheduled = scheduleSet.has(getIsoWeekday(backCursor));
    const isFrozen = frozenSet.has(backCursor);

    if (isCompleted) {
      current += 1;
    } else if (isScheduled && !isFrozen) {
      // Missed unprotected scheduled day => current streak ends
      break;
    }
    // Uncompleted rest day or frozen day => skip without breaking

    backCursor = addDaysToDateString(backCursor, -1);
  }

  return {
    current,
    longest: Math.max(longest, current),
  };
}

/**
 * Find the most recent missed scheduled date before `referenceDate` (within `maxLookbackDays`)
 * that broke an active streak and can be protected with a Streak Freeze.
 */
export function findLatestFreezableMissedDate(
  scheduleDays: readonly number[],
  logs: readonly StreakLogEntry[],
  referenceDate: string,
  frozenDates: readonly string[] | ReadonlySet<string> = [],
  maxLookbackDays = STREAK_FREEZE_MAX_LOOKBACK_DAYS,
  options: StreakOptions = {},
): string | null {
  if (options.frequencyType === 'weekly_target') {
    return null;
  }
  const completedDates = new Set<string>();
  let earliestCompleted: string | null = null;

  for (const log of logs) {
    if (!log.completed || log.logDate > referenceDate) continue;
    completedDates.add(log.logDate);
    if (earliestCompleted === null || log.logDate < earliestCompleted) {
      earliestCompleted = log.logDate;
    }
  }

  if (earliestCompleted === null) {
    return null;
  }

  const scheduleSet = new Set(scheduleDays);
  const frozenSet = frozenDates instanceof Set ? frozenDates : new Set(frozenDates);
  const minAllowedDate = addDaysToDateString(referenceDate, -maxLookbackDays);

  let cursor = addDaysToDateString(referenceDate, -1);
  while (cursor >= minAllowedDate && cursor > earliestCompleted) {
    const isScheduled = scheduleSet.has(getIsoWeekday(cursor));
    const isCompleted = completedDates.has(cursor);
    const isFrozen = frozenSet.has(cursor);

    if (isScheduled && !isCompleted && !isFrozen) {
      // Confirmed there is at least one completed log strictly before `cursor` (since cursor > earliestCompleted)
      return cursor;
    }

    cursor = addDaysToDateString(cursor, -1);
  }

  return null;
}

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

/**
 * Map a completion percentage (0..100+) to Oruva's 5-level heatmap scale (DESIGN.md 2.2):
 * 0: 0% | 1: 1–25% | 2: 26–50% | 3: 51–75% | 4: 76–100%+
 */
export function computeHeatmapLevel(percentage: number): HeatmapLevel {
  if (!Number.isFinite(percentage) || percentage <= 0) return 0;
  if (percentage <= 25) return 1;
  if (percentage <= 50) return 2;
  if (percentage <= 75) return 3;
  return 4;
}
