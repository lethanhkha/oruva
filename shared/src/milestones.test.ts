import { describe, expect, it } from 'vitest';
import { evaluateMilestones, MILESTONE_DEFINITIONS } from './index.js';

describe('Milestones Engine (@oruva/shared)', () => {
  it('returns 0 unlocked when all metrics are zero and picks a locked next milestone', () => {
    const result = evaluateMilestones({
      longestStreak: 0,
      totalCompletedCheckins: 0,
      totalPerfectDays: 0,
    });

    expect(result.unlockedCount).toBe(0);
    expect(result.totalCount).toBe(MILESTONE_DEFINITIONS.length);
    expect(result.completionPercentage).toBe(0);
    expect(result.items.every((m) => !m.unlocked && m.progress === 0)).toBe(true);
    expect(result.nextMilestone).not.toBeNull();
  });

  it('unlocks streak, checkin, and perfect_day milestones accurately and computes nextMilestone', () => {
    const result = evaluateMilestones({
      longestStreak: 25, // unlocks 7 & 21; 30 is 83%
      totalCompletedCheckins: 55, // unlocks 10 & 50; 100 is 55%
      totalPerfectDays: 7, // unlocks 1 & 7; 30 is 23%
    });

    const unlockedIds = result.items.filter((m) => m.unlocked).map((m) => m.id);
    expect(unlockedIds).toEqual([
      'streak_7',
      'streak_21',
      'checkins_10',
      'checkins_50',
      'perfect_1',
      'perfect_7',
    ]);
    expect(result.unlockedCount).toBe(6);
    expect(result.nextMilestone?.id).toBe('streak_30');
    expect(result.nextMilestone?.progress).toBe(83);
  });

  it('returns null nextMilestone when all milestones are unlocked and clamps negative metrics', () => {
    const allUnlocked = evaluateMilestones({
      longestStreak: 120,
      totalCompletedCheckins: 500,
      totalPerfectDays: 45,
    });
    expect(allUnlocked.unlockedCount).toBe(allUnlocked.totalCount);
    expect(allUnlocked.completionPercentage).toBe(100);
    expect(allUnlocked.nextMilestone).toBeNull();

    const negativeSafe = evaluateMilestones({
      longestStreak: -5,
      totalCompletedCheckins: Number.NaN,
      totalPerfectDays: -1,
    });
    expect(negativeSafe.metrics).toEqual({
      longestStreak: 0,
      totalCompletedCheckins: 0,
      totalPerfectDays: 0,
    });
  });
});
