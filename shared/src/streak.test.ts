import { describe, expect, it } from 'vitest';
import {
  addDaysToDateString,
  calculateSmartStreak,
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
});
