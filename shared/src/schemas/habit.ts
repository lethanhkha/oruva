import { z } from 'zod';
import { isValidDateString } from '../date.js';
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

export const HABIT_ICON_NAMES = [
  'check-circle-2',
  'droplets',
  'book-open',
  'dumbbell',
  'brain',
  'moon',
  'sun',
  'heart',
  'flame',
  'coffee',
  'apple',
  'footprints',
  'music',
  'pen-tool',
  'code-2',
  'sparkles',
] as const;

export const habitIconNameSchema = z.enum(HABIT_ICON_NAMES);
export type HabitIconName = z.infer<typeof habitIconNameSchema>;

export const dateStringSchema = z
  .string()
  .refine(isValidDateString, 'Ngày không hợp lệ (định dạng chuẩn YYYY-MM-DD)');

export const REMINDER_TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const reminderTimeSchema = z
  .string()
  .trim()
  .regex(REMINDER_TIME_REGEX, 'Giờ nhắc nhở không hợp lệ (định dạng chuẩn HH:mm)');

export const scheduleDaysSchema = z
  .array(
    z
      .number()
      .int('Thứ trong tuần phải là số nguyên')
      .min(1, 'Thứ trong tuần phải từ 1 (T2) đến 7 (CN)')
      .max(7, 'Thứ trong tuần phải từ 1 (T2) đến 7 (CN)'),
  )
  .min(1, 'Vui lòng chọn ít nhất 1 ngày trong tuần')
  .max(7, 'Tối đa 7 ngày trong tuần')
  .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b));

const positiveNumberSchema = (fieldLabel: string) =>
  z
    .number({ invalid_type_error: `${fieldLabel} phải là số hợp lệ` })
    .finite(`${fieldLabel} phải là số hữu hạn`)
    .positive(`${fieldLabel} phải lớn hơn 0`)
    .max(1_000_000, `${fieldLabel} quá lớn`);

export const createHabitSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Tên thói quen không được để trống')
      .max(80, 'Tên thói quen tối đa 80 ký tự'),
    description: z
      .string()
      .trim()
      .max(240, 'Mô tả ngắn tối đa 240 ký tự')
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    type: habitTypeSchema.default('boolean'),
    targetValue: positiveNumberSchema('Mục tiêu').optional(),
    unit: z
      .string()
      .trim()
      .max(32, 'Đơn vị tối đa 32 ký tự')
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    stepValue: positiveNumberSchema('Mỗi lần bấm +').optional(),
    scheduleDays: scheduleDaysSchema.default([1, 2, 3, 4, 5, 6, 7]),
    frequencyType: habitFrequencyTypeSchema.default('specific_days'),
    weeklyTarget: z
      .number()
      .int('Mục tiêu tuần phải là số nguyên')
      .min(1, 'Tối thiểu 1 ngày/tuần')
      .max(7, 'Tối đa 7 ngày/tuần')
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
  })
  .superRefine((data, ctx) => {
    if (data.type === 'measurable') {
      if (data.targetValue === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['targetValue'],
          message: 'Vui lòng nhập mục tiêu mỗi ngày',
        });
      }
      if (data.stepValue === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stepValue'],
          message: 'Vui lòng nhập số lượng cho mỗi lần bấm +',
        });
      }
    }
    if (
      data.frequencyType === 'weekly_target' &&
      (data.weeklyTarget === null || data.weeklyTarget === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['weeklyTarget'],
        message: 'Vui lòng chọn số ngày mục tiêu mỗi tuần (1–7)',
      });
    }
  });

export type CreateHabitInput = z.infer<typeof createHabitSchema>;

export const updateHabitSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Tên thói quen không được để trống')
      .max(80, 'Tên thói quen tối đa 80 ký tự')
      .optional(),
    description: z
      .string()
      .trim()
      .max(240, 'Mô tả ngắn tối đa 240 ký tự')
      .nullable()
      .optional()
      .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null)),
    targetValue: positiveNumberSchema('Mục tiêu').optional(),
    unit: z
      .string()
      .trim()
      .max(32, 'Đơn vị tối đa 32 ký tự')
      .nullable()
      .optional()
      .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null)),
    stepValue: positiveNumberSchema('Mỗi lần bấm +').optional(),
    scheduleDays: scheduleDaysSchema.optional(),
    frequencyType: habitFrequencyTypeSchema.optional(),
    weeklyTarget: z
      .number()
      .int('Mục tiêu tuần phải là số nguyên')
      .min(1, 'Tối thiểu 1 ngày/tuần')
      .max(7, 'Tối đa 7 ngày/tuần')
      .nullable()
      .optional(),
    goalDirection: habitGoalDirectionSchema.optional(),
    category: habitCategorySchema.optional(),
    timeOfDay: habitTimeOfDaySchema.optional(),
    reminderTime: z
      .union([reminderTimeSchema, z.literal(''), z.null()])
      .optional()
      .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null)),
    colorToken: habitColorTokenSchema.optional(),
    iconName: habitIconNameSchema.optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần cung cấp ít nhất một thông tin để cập nhật',
  });

export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;

export const archiveHabitSchema = z.object({
  archived: z.boolean(),
});
export type ArchiveHabitInput = z.infer<typeof archiveHabitSchema>;

export const reorderHabitsSchema = z.object({
  habitIds: z
    .array(z.string().uuid('Mã thói quen không hợp lệ'))
    .min(1, 'Danh sách sắp xếp không được để trống')
    .max(200, 'Tối đa 200 thói quen mỗi lần sắp xếp')
    .refine((ids) => new Set(ids).size === ids.length, 'Danh sách thói quen bị trùng lặp'),
});
export type ReorderHabitsInput = z.infer<typeof reorderHabitsSchema>;

export const upsertHabitLogSchema = z.object({
  value: z
    .number({ invalid_type_error: 'Giá trị check-in phải là số hợp lệ' })
    .finite('Giá trị check-in phải là số hữu hạn')
    .min(0, 'Giá trị check-in không được âm')
    .max(10_000_000, 'Giá trị check-in quá lớn'),
  note: z
    .string()
    .trim()
    .max(240, 'Ghi chú tối đa 240 ký tự')
    .nullable()
    .optional()
    .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null)),
});
export type UpsertHabitLogInput = z.infer<typeof upsertHabitLogSchema>;

export const activateStreakFreezeSchema = z.object({
  date: dateStringSchema.optional(),
});
export type ActivateStreakFreezeInput = z.infer<typeof activateStreakFreezeSchema>;

export interface StreakFreezeQuotaDto {
  monthKey: string; // YYYY-MM
  monthlyLimit: number;
  usedThisMonth: number;
  remaining: number;
}

export type StreakFreezeBlockedReason =
  'NO_MISSED_DAY' | 'QUOTA_EXCEEDED' | 'HABIT_ARCHIVED' | null;

export interface HabitStreakFreezeInfoDto {
  quota: StreakFreezeQuotaDto;
  frozenDates: string[];
  eligibleDate: string | null;
  projectedStreak: number | null;
  canFreeze: boolean;
  blockedReason: StreakFreezeBlockedReason;
}

export interface ActivateStreakFreezeResponseDto {
  freezeDate: string;
  streak: HabitStreakDto;
  streakFreeze: HabitStreakFreezeInfoDto;
}

export interface HabitStreakDto {
  current: number;
  longest: number;
}

export interface HabitDto {
  id: string;
  name: string;
  description: string | null;
  type: HabitType;
  targetValue: number;
  unit: string | null;
  stepValue: number;
  scheduleDays: number[];
  frequencyType: HabitFrequencyType;
  weeklyTarget: number | null;
  goalDirection: HabitGoalDirection;
  category: HabitCategory;
  timeOfDay: HabitTimeOfDay;
  reminderTime: string | null;
  colorToken: HabitColorToken;
  iconName: HabitIconName;
  sortOrder: number;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HabitWithStreakDto extends HabitDto {
  streak: HabitStreakDto;
}

export interface HabitLogDto {
  id: string;
  habitId: string;
  logDate: string;
  value: number;
  targetSnapshot: number;
  completed: boolean;
  note: string | null;
  updatedAt: string;
}

export interface HabitWeeklyProgressDto {
  completed: number;
  target: number;
  met: boolean;
}

export interface TodayHabitItemDto {
  habit: HabitWithStreakDto;
  isScheduled: boolean;
  weeklyProgress: HabitWeeklyProgressDto | null;
  log: {
    value: number;
    targetSnapshot: number;
    completed: boolean;
    note: string | null;
    updatedAt: string | null;
  };
}

export interface TodaySummaryDto {
  completedCount: number;
  scheduledCount: number;
  percentage: number;
}

export interface TodayResponseDto {
  date: string;
  todayDate: string;
  summary: TodaySummaryDto;
  scheduledHabits: TodayHabitItemDto[];
  otherHabits: TodayHabitItemDto[];
  totalActiveHabits: number;
}

export interface UpsertLogResponseDto {
  log: HabitLogDto;
  streak: HabitStreakDto;
}

export interface HabitTemplate {
  id: string;
  label: string;
  payload: {
    name: string;
    description: string;
    type: HabitType;
    targetValue: number;
    unit: string | null;
    stepValue: number;
    scheduleDays: number[];
    timeOfDay: HabitTimeOfDay;
    reminderTime: string | null;
    colorToken: HabitColorToken;
    iconName: HabitIconName;
  };
}

export const QUICK_HABIT_TEMPLATES: readonly HabitTemplate[] = [
  {
    id: 'water-2000ml',
    label: 'Uống 2000 ml nước',
    payload: {
      name: 'Uống đủ nước',
      description: 'Bổ sung nước đều đặn trong ngày để giữ tỉnh táo',
      type: 'measurable',
      targetValue: 2000,
      unit: 'ml',
      stepValue: 250,
      scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      timeOfDay: 'anytime',
      reminderTime: null,
      colorToken: 'sky',
      iconName: 'droplets',
    },
  },
  {
    id: 'read-20-pages',
    label: 'Đọc 20 trang sách',
    payload: {
      name: 'Đọc sách mỗi ngày',
      description: 'Đọc tối thiểu 20 trang trước khi ngủ',
      type: 'measurable',
      targetValue: 20,
      unit: 'trang',
      stepValue: 5,
      scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      timeOfDay: 'evening',
      reminderTime: null,
      colorToken: 'indigo',
      iconName: 'book-open',
    },
  },
  {
    id: 'meditate-10m',
    label: 'Thiền 10 phút',
    payload: {
      name: 'Thiền 10 phút buổi sáng',
      description: 'Hít thở sâu, tĩnh tâm khởi đầu ngày mới',
      type: 'boolean',
      targetValue: 1,
      unit: null,
      stepValue: 1,
      scheduleDays: [1, 2, 3, 4, 5, 6, 7],
      timeOfDay: 'morning',
      reminderTime: null,
      colorToken: 'emerald',
      iconName: 'brain',
    },
  },
] as const;
