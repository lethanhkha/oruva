import {
  calculateSmartStreak,
  findLatestFreezableMissedDate,
  STREAK_FREEZE_MONTHLY_LIMIT,
  type HabitStreakFreezeInfoDto,
  type StreakFreezeBlockedReason,
  type StreakFreezeQuotaDto,
} from '@oruva/shared';
import type { StoredHabit, StoredHabitLog, StoredStreakFreeze } from '../repositories/habitRepository.js';

export function buildStreakFreezeQuota(
  todayDate: string,
  usedThisMonth: number,
): StreakFreezeQuotaDto {
  const monthKey = todayDate.slice(0, 7);
  const safeUsed = Math.max(0, usedThisMonth);
  return {
    monthKey,
    monthlyLimit: STREAK_FREEZE_MONTHLY_LIMIT,
    usedThisMonth: safeUsed,
    remaining: Math.max(0, STREAK_FREEZE_MONTHLY_LIMIT - safeUsed),
  };
}

export function buildHabitStreakFreezeInfo(params: {
  habit: StoredHabit;
  logs: StoredHabitLog[];
  freezes: StoredStreakFreeze[];
  todayDate: string;
  usedThisMonth: number;
}): HabitStreakFreezeInfoDto {
  const { habit, logs, freezes, todayDate, usedThisMonth } = params;
  const quota = buildStreakFreezeQuota(todayDate, usedThisMonth);
  const frozenDates = freezes
    .map((f) => f.freezeDate)
    .sort((a, b) => b.localeCompare(a));

  if (habit.isArchived) {
    return {
      quota,
      frozenDates,
      eligibleDate: null,
      projectedStreak: null,
      canFreeze: false,
      blockedReason: 'HABIT_ARCHIVED',
    };
  }

  const eligibleDate = findLatestFreezableMissedDate(
    habit.scheduleDays,
    logs,
    todayDate,
    frozenDates,
  );

  let projectedStreak: number | null = null;
  if (eligibleDate) {
    projectedStreak = calculateSmartStreak(
      habit.scheduleDays,
      logs,
      todayDate,
      [...frozenDates, eligibleDate],
    ).current;
  }

  let blockedReason: StreakFreezeBlockedReason = null;
  if (!eligibleDate) {
    blockedReason = 'NO_MISSED_DAY';
  } else if (quota.remaining <= 0) {
    blockedReason = 'QUOTA_EXCEEDED';
  }

  return {
    quota,
    frozenDates,
    eligibleDate,
    projectedStreak,
    canFreeze: eligibleDate !== null && quota.remaining > 0,
    blockedReason,
  };
}
