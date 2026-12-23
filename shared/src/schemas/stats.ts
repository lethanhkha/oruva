import { z } from 'zod';
import type { MilestonesEvaluation } from '../milestones.js';
import type { HeatmapLevel } from '../streak.js';
import {
  habitCategorySchema,
  habitColorTokenSchema,
  habitFrequencyTypeSchema,
  habitGoalDirectionSchema,
  habitTimeOfDaySchema,
  habitTypeSchema,
  type HabitCategory,
  type HabitColorToken,
  type HabitFrequencyType,
  type HabitGoalDirection,
  type HabitTimeOfDay,
  type HabitType,
} from './common.js';
import {
  dateStringSchema,
  habitIconNameSchema,
  reminderTimeSchema,
  scheduleDaysSchema,
  type HabitDto,
  type HabitIconName,
  type HabitStreakDto,
  type HabitStreakFreezeInfoDto,
  type StreakFreezeQuotaDto,
} from './habit.js';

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
  isFrozen: boolean;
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
  streakFreeze: HabitStreakFreezeInfoDto;
  completionRate30d: number;
  completedDays30d: number;
  scheduledDays30d: number;
  totalCompletedDays: number;
  heatmap: HabitHeatmapDayDto[];
  recentNotes: HabitNoteItemDto[];
}

export interface MilestonesResponseDto {
  milestones: MilestonesEvaluation;
  streakFreeze: StreakFreezeQuotaDto;
}

export const ORUVA_EXPORT_SCHEMA_VERSION = 2 as const;

export const statsExportFormatSchema = z.enum(['csv', 'json']);
export type StatsExportFormat = z.infer<typeof statsExportFormatSchema>;

export const statsExportQuerySchema = z.object({
  format: statsExportFormatSchema.default('json'),
});
export type StatsExportQuery = z.infer<typeof statsExportQuerySchema>;

export const exportedHabitSchema = z.object({
  id: z.string().min(1, 'Thiếu mã thói quen').max(128, 'Mã thói quen quá dài'),
  name: z
    .string()
    .trim()
    .min(1, 'Tên thói quen không được để trống')
    .max(80, 'Tên thói quen tối đa 80 ký tự'),
  description: z
    .string()
    .trim()
    .max(240, 'Mô tả ngắn tối đa 240 ký tự')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  type: habitTypeSchema.default('boolean'),
  targetValue: z
    .number({ invalid_type_error: 'Mục tiêu phải là số hợp lệ' })
    .finite('Mục tiêu phải là số hữu hạn')
    .positive('Mục tiêu phải lớn hơn 0')
    .max(1_000_000, 'Mục tiêu quá lớn'),
  unit: z
    .string()
    .trim()
    .max(32, 'Đơn vị tối đa 32 ký tự')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  stepValue: z
    .number({ invalid_type_error: 'Bước tăng phải là số hợp lệ' })
    .finite('Bước tăng phải là số hữu hạn')
    .positive('Bước tăng phải lớn hơn 0')
    .max(1_000_000, 'Bước tăng quá lớn'),
  scheduleDays: scheduleDaysSchema.default([1, 2, 3, 4, 5, 6, 7]),
  frequencyType: habitFrequencyTypeSchema.default('specific_days'),
  weeklyTarget: z
    .number()
    .int()
    .min(1)
    .max(7)
    .nullable()
    .optional()
    .transform((val) => val ?? null),
  goalDirection: habitGoalDirectionSchema.default('at_least'),
  category: habitCategorySchema.default('general'),
  timeOfDay: habitTimeOfDaySchema.default('anytime'),
  reminderTime: z
    .union([reminderTimeSchema, z.literal(''), z.null()])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  colorToken: habitColorTokenSchema.default('emerald'),
  iconName: habitIconNameSchema.default('check-circle-2'),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isArchived: z.boolean().default(false),
  archivedAt: z
    .string()
    .datetime({ message: 'Thời điểm lưu trữ không hợp lệ' })
    .nullable()
    .optional()
    .transform((val) => val ?? null),
  createdAt: z.string().datetime({ message: 'Thời điểm tạo không hợp lệ' }).optional(),
  updatedAt: z.string().datetime({ message: 'Thời điểm cập nhật không hợp lệ' }).optional(),
});

export const exportedHabitLogSchema = z.object({
  habitId: z.string().min(1, 'Thiếu mã thói quen trong bản ghi').max(128, 'Mã thói quen quá dài'),
  logDate: dateStringSchema,
  value: z
    .number({ invalid_type_error: 'Giá trị check-in phải là số hợp lệ' })
    .finite('Giá trị check-in phải là số hữu hạn')
    .min(0, 'Giá trị check-in không được âm')
    .max(10_000_000, 'Giá trị check-in quá lớn'),
  targetSnapshot: z
    .number({ invalid_type_error: 'Mục tiêu bản ghi phải là số hợp lệ' })
    .finite('Mục tiêu bản ghi phải là số hữu hạn')
    .positive('Mục tiêu bản ghi phải lớn hơn 0')
    .max(1_000_000, 'Mục tiêu bản ghi quá lớn'),
  completed: z.boolean(),
  note: z
    .string()
    .trim()
    .max(240, 'Ghi chú tối đa 240 ký tự')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  updatedAt: z.string().datetime({ message: 'Thời điểm cập nhật bản ghi không hợp lệ' }).optional(),
});

export const exportedStreakFreezeSchema = z.object({
  habitId: z.string().min(1, 'Thiếu mã thói quen trong lá chắn').max(128, 'Mã thói quen quá dài'),
  freezeDate: dateStringSchema,
  monthKey: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Tháng lá chắn không hợp lệ')
    .optional(),
});

export const statsImportPayloadSchema = z.object({
  meta: z
    .object({
      app: z.literal('Oruva').optional(),
      version: z.union([z.literal(1), z.literal(2)]).default(1),
      exportedAt: z.string().optional(),
      timezone: z.string().optional(),
      totalHabits: z.number().int().min(0).optional(),
      totalLogs: z.number().int().min(0).optional(),
    })
    .optional(),
  habits: z
    .array(exportedHabitSchema)
    .min(1, 'Tệp sao lưu không có thói quen nào để nhập')
    .max(200, 'Tối đa 200 thói quen mỗi lần nhập'),
  logs: z
    .array(exportedHabitLogSchema)
    .max(50_000, 'Tối đa 50.000 lượt check-in mỗi lần nhập')
    .default([]),
  streakFreezes: z
    .array(exportedStreakFreezeSchema)
    .max(5_000, 'Tối đa 5.000 lượt lá chắn mỗi lần nhập')
    .default([]),
});

export type StatsImportPayload = z.infer<typeof statsImportPayloadSchema>;

export interface StatsExportMetaDto {
  app: 'Oruva';
  version: typeof ORUVA_EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  timezone: string;
  totalHabits: number;
  totalLogs: number;
}

export interface ExportedHabitDto {
  id: string;
  name: string;
  description: string | null;
  type: HabitType;
  targetValue: number;
  unit: string | null;
  stepValue: number;
  scheduleDays: number[];
  frequencyType?: HabitFrequencyType;
  weeklyTarget?: number | null;
  goalDirection?: HabitGoalDirection;
  category?: HabitCategory;
  timeOfDay: HabitTimeOfDay;
  reminderTime?: string | null;
  colorToken: HabitColorToken;
  iconName: HabitIconName;
  sortOrder: number;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportedHabitLogDto {
  habitId: string;
  logDate: string;
  value: number;
  targetSnapshot: number;
  completed: boolean;
  note: string | null;
  updatedAt: string;
}

export interface ExportedStreakFreezeDto {
  habitId: string;
  freezeDate: string;
  monthKey: string;
}

export interface StatsExportJsonDto {
  meta: StatsExportMetaDto;
  habits: ExportedHabitDto[];
  logs: ExportedHabitLogDto[];
  streakFreezes?: ExportedStreakFreezeDto[];
}

export interface StatsImportResponseDto {
  importedHabits: number;
  mergedHabits: number;
  importedLogs: number;
  skippedLogs: number;
  importedFreezes?: number;
}
