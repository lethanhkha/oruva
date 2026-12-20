import { describe, expect, it } from 'vitest';
import {
  addDaysToDateString,
  calculateSmartStreak,
  computeHeatmapLevel,
  computeWeeklyProgress,
  findLatestFreezableMissedDate,
  getIsoWeekday,
  getWeekDateStrings,
  isValidDateString,
} from './index.js';

describe('Date & Smart Streak Engine (@oruva/shared)', () => {
  it('validates YYYY-MM-DD calendar dates accurately', () => {
    expect(isValidDateString('2026-12-04')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false); // 2026 is not leap year
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('04-12-2026')).toBe(false);
  });

  it('computes ISO weekday (1=T2..7=CN) and 7-day week strip', () => {
    // 2026-12-04 is Friday (5)
    expect(getIsoWeekday('2026-12-04')).toBe(5);
    expect(addDaysToDateString('2026-12-04', -1)).toBe('2026-12-03');
    expect(getWeekDateStrings('2026-12-04')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('TC-17: ngày nghỉ theo lịch (T7-CN) không gãy chuỗi và làm thêm ngày nghỉ thưởng +1', () => {
    // Schedule T2–T6: [1, 2, 3, 4, 5]
    // 2026-12-04 = Fri, 2026-12-05 = Sat (rest), 2026-12-06 = Sun (rest), 2026-12-07 = Mon
    const withoutBonus = calculateSmartStreak(
      [1, 2, 3, 4, 5],
      [
        { logDate: '2026-12-03', completed: true }, // Thu
        { logDate: '2026-12-04', completed: true }, // Fri
        { logDate: '2026-12-07', completed: true }, // Mon
      ],
      '2026-12-07',
    );
    expect(withoutBonus).toEqual({ current: 3, longest: 3 });

    const withSaturdayBonus = calculateSmartStreak(
      [1, 2, 3, 4, 5],
      [
        { logDate: '2026-12-03', completed: true }, // Thu
        { logDate: '2026-12-04', completed: true }, // Fri
        { logDate: '2026-12-05', completed: true }, // Sat bonus!
        { logDate: '2026-12-07', completed: true }, // Mon
      ],
      '2026-12-07',
    );
    expect(withSaturdayBonus).toEqual({ current: 4, longest: 4 });
  });

  it('TC-18: hôm nay thuộc lịch nhưng chưa check-in vẫn giữ nguyên currentStreak chưa về 0', () => {
    const result = calculateSmartStreak(
      [1, 2, 3, 4, 5, 6, 7],
      [
        { logDate: '2026-12-02', completed: true },
        { logDate: '2026-12-03', completed: true },
      ],
      '2026-12-04', // Today not checked in yet
    );
    expect(result).toEqual({ current: 2, longest: 2 });

    // Once next day arrives (2026-12-05) without checking in 2026-12-04 -> current resets to 0
    const nextDay = calculateSmartStreak(
      [1, 2, 3, 4, 5, 6, 7],
      [
        { logDate: '2026-12-02', completed: true },
        { logDate: '2026-12-03', completed: true },
      ],
      '2026-12-05',
    );
    expect(nextDay).toEqual({ current: 0, longest: 2 });
  });

  it('handles empty logs, incomplete logs, future logs, and tracks historical longest streak', () => {
    expect(calculateSmartStreak([1, 2, 3, 4, 5], [], '2026-12-04')).toEqual({
      current: 0,
      longest: 0,
    });

    const mixed = calculateSmartStreak(
      [1, 2, 3, 4, 5, 6, 7],
      [
        { logDate: '2026-11-20', completed: true },
        { logDate: '2026-11-21', completed: true },
        { logDate: '2026-11-22', completed: true },
        { logDate: '2026-11-23', completed: true },
        // Gap on 2026-11-24
        { logDate: '2026-11-24', completed: false },
        { logDate: '2026-12-03', completed: true },
        { logDate: '2026-12-04', completed: true },
        // Future log beyond referenceDate should be ignored
        { logDate: '2026-12-05', completed: true },
      ],
      '2026-12-04',
    );
    expect(mixed).toEqual({ current: 2, longest: 4 });
  });

  it('maps completion percentages to 5-level heatmap scale accurately', () => {
    expect(computeHeatmapLevel(0)).toBe(0);
    expect(computeHeatmapLevel(-5)).toBe(0);
    expect(computeHeatmapLevel(1)).toBe(1);
    expect(computeHeatmapLevel(25)).toBe(1);
    expect(computeHeatmapLevel(26)).toBe(2);
    expect(computeHeatmapLevel(50)).toBe(2);
    expect(computeHeatmapLevel(51)).toBe(3);
    expect(computeHeatmapLevel(75)).toBe(3);
    expect(computeHeatmapLevel(76)).toBe(4);
    expect(computeHeatmapLevel(100)).toBe(4);
    expect(computeHeatmapLevel(130)).toBe(4);
  });

  it('Streak Freeze bridges a missed scheduled day without adding +1 and detects latest freezable date', () => {
    const daily = [1, 2, 3, 4, 5, 6, 7];
    const logs = [
      { logDate: '2026-12-08', completed: true },
      { logDate: '2026-12-09', completed: true },
      { logDate: '2026-12-10', completed: true },
      // Missed 2026-12-11
      { logDate: '2026-12-12', completed: true },
    ];

    // Without freeze: streak broken on 2026-12-11 -> current = 1, longest = 3
    expect(calculateSmartStreak(daily, logs, '2026-12-12')).toEqual({
      current: 1,
      longest: 3,
    });

    // Latest freezable missed date should be 2026-12-11
    expect(findLatestFreezableMissedDate(daily, logs, '2026-12-12')).toBe('2026-12-11');

    // With freeze on 2026-12-11: streak bridged -> current = 4, longest = 4
    expect(calculateSmartStreak(daily, logs, '2026-12-12', ['2026-12-11'])).toEqual({
      current: 4,
      longest: 4,
    });

    // After freezing 2026-12-11, no other missed date exists
    expect(findLatestFreezableMissedDate(daily, logs, '2026-12-12', ['2026-12-11'])).toBeNull();
  });

  it('does not offer freeze when there is no completed log before the missed date', () => {
    const daily = [1, 2, 3, 4, 5, 6, 7];
    const logs = [{ logDate: '2026-12-12', completed: true }];
    expect(findLatestFreezableMissedDate(daily, logs, '2026-12-12')).toBeNull();
  });

  it('computes Smart Streak and weeklyProgress for weekly_target habits', () => {
    // Week 1 (2026-11-30..2026-12-06): 3 completions (target 3 -> met)
    // Week 2 (2026-12-07..2026-12-13): 3 completions (target 3 -> met)
    // Week 3 (2026-12-14..2026-12-20): 2 completions so far on 2026-12-16
    const logs = [
      { logDate: '2026-12-01', completed: true },
      { logDate: '2026-12-03', completed: true },
      { logDate: '2026-12-05', completed: true },
      { logDate: '2026-12-08', completed: true },
      { logDate: '2026-12-10', completed: true },
      { logDate: '2026-12-12', completed: true },
      { logDate: '2026-12-14', completed: true },
      { logDate: '2026-12-16', completed: true },
    ];

    expect(
      calculateSmartStreak([1, 2, 3, 4, 5, 6, 7], logs, '2026-12-16', [], {
        frequencyType: 'weekly_target',
        weeklyTarget: 3,
      }),
    ).toEqual({
      current: 8,
      longest: 8,
    });

    expect(computeWeeklyProgress(logs, '2026-12-16', 3)).toEqual({
      completed: 2,
      target: 3,
      met: false,
    });
  });
});
