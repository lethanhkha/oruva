import { z } from 'zod';
import type { HeatmapLevel } from '../streak.js';
import type { HabitColorToken, HabitType } from './common.js';
import type { HabitDto, HabitIconName, HabitStreakDto } from './habit.js';

export const statsRangeSchema = z.enum(['week', 'month']);
export type StatsRange = z.infer<typeof statsRangeSchema>;

export const statsOverviewQuerySchema = z.object({
  range: statsRangeSchema.default('week'),
  months: z.coerce
    .number()
    .int('Số tháng phải là số nguyên')
    .min(1, 'Tối thiểu 1 tháng')
    .max(12, 'Tối đa 12 tháng')
    .default(6),
  offset: z.coerce
    .number()
    .int('Độ lệch kỳ phải là số nguyên')
    .min(-52, 'Chỉ hỗ trợ xem lại tối đa 52 kỳ trước')
    .max(0, 'Không thể xem kỳ trong tương lai')
    .default(0),
});
export type StatsOverviewQuery = z.infer<typeof statsOverviewQuerySchema>;

export const statsHabitQuerySchema = z.object({
  months: z.coerce
    .number()
    .int('Số tháng phải là số nguyên')
    .min(1, 'Tối thiểu 1 tháng')
    .max(12, 'Tối đa 12 tháng')
    .default(6),
});
export type StatsHabitQuery = z.infer<typeof statsHabitQuerySchema>;

export interface HeatmapDayDto {
  date: string; // YYYY-MM-DD
  completedCount: number;
  scheduledCount: number;
  percentage: number;
  level: HeatmapLevel;
}

export interface HabitHeatmapDayDto {
  date: string; // YYYY-MM-DD
  completed: boolean;
  isScheduled: boolean;
  value: number;
  targetSnapshot: number;
  percentage: number;
  level: HeatmapLevel;
  note: string | null;
}

export interface HabitNoteItemDto {
  logDate: string;
  value: number;
  targetSnapshot: number;
  completed: boolean;
  note: string;
  updatedAt: string;
}

export interface StatsDailySeriesItemDto {
  key: string;
  label: string;
  sublabel: string;
  completedCount: number;
  scheduledCount: number;
  percentage: number;
}

export interface TopHabitStatDto {
  id: string;
  name: string;
  colorToken: HabitColorToken;
  iconName: HabitIconName;
  type: HabitType;
  completionRate: number;
  completedDays: number;
  scheduledDays: number;
  streak: HabitStreakDto;
}

export interface StatsOverviewSummaryDto {
  completionRate: number;
  perfectDays: number;
  longestStreak: number;
  totalCompletedCheckins: number;
  activeHabitsCount: number;
}

export interface StatsPeriodMetaDto {
  offset: number;
  label: string;
  startDate: string;
  endDate: string;
  canGoNext: boolean;
}

export interface StatsPeriodComparisonDto {
  previousCompletionRate: number;
  completionRateDelta: number;
  previousPerfectDays: number;
  perfectDaysDelta: number;
  previousCompletedCheckins: number;
  completedCheckinsDelta: number;
}

export interface StatsOverviewResponseDto {
  range: StatsRange;
  todayDate: string;
  period: StatsPeriodMetaDto;
  comparison: StatsPeriodComparisonDto;
  summary: StatsOverviewSummaryDto;
  dailySeries: StatsDailySeriesItemDto[];
  heatmap: HeatmapDayDto[];
  topHabits: TopHabitStatDto[];
}

export interface HabitStatsResponseDto {
  habit: HabitDto;
  todayDate: string;
  streak: HabitStreakDto;
  completionRate30d: number;
  completedDays30d: number;
  scheduledDays30d: number;
  totalCompletedDays: number;
  heatmap: HabitHeatmapDayDto[];
  recentNotes: HabitNoteItemDto[];
}
