import { addDaysToDateString, getIsoWeekday } from './date.js';

export type StreakLogEntry = {
  logDate: string; // YYYY-MM-DD
  completed: boolean;
};

export type StreakResult = {
  current: number;
  longest: number;
};

/**
 * Smart Streak Engine (PRD 5.2):
 * - scheduleDays: ISO weekdays 1 (T2) .. 7 (CN).
 * - Rest day (not in scheduleDays):
 *   - Not completed => does NOT break streak.
 *   - Completed => bonus +1 to streak.
 * - Today (referenceDate):
 *   - If today is scheduled and not yet completed, currentStreak is NOT reset to 0 yet;
 *     it reflects the active streak up to the day before today.
 *   - If today is completed, it counts toward currentStreak.
 */
export function calculateSmartStreak(
  scheduleDays: readonly number[],
  logs: readonly StreakLogEntry[],
  referenceDate: string,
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

  const scheduleSet = new Set(scheduleDays);

  // 1. Compute longestStreak by scanning chronologically from earliestCompleted to referenceDate
  let longest = 0;
  let running = 0;
  let cursor = earliestCompleted;

  while (cursor <= referenceDate) {
    const isCompleted = completedDates.has(cursor);
    const isScheduled = scheduleSet.has(getIsoWeekday(cursor));

    if (isCompleted) {
      running += 1;
      if (running > longest) {
        longest = running;
      }
    } else if (isScheduled && cursor < referenceDate) {
      // Missed a scheduled day before today => breaks streak
      running = 0;
    }
    // Rest day without check-in OR today without check-in => does not break streak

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

    if (isCompleted) {
      current += 1;
    } else if (isScheduled) {
      // Missed scheduled day => current streak ends
      break;
    }
    // Uncompleted rest day => skip without breaking

    backCursor = addDaysToDateString(backCursor, -1);
  }

  return {
    current,
    longest: Math.max(longest, current),
  };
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
