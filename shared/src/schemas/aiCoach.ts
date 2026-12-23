import { z } from 'zod';
import type { HabitTimeOfDay } from './common.js';

export const aiCoachSourceSchema = z.enum(['ai', 'gemini', 'fallback']);
export type AiCoachSource = z.infer<typeof aiCoachSourceSchema>;

export const aiCoachPrioritySchema = z.enum(['high', 'medium', 'low']);
export type AiCoachPriority = z.infer<typeof aiCoachPrioritySchema>;

export const aiCoachQuerySchema = z.object({
  days: z.coerce
    .number()
    .int('Số ngày phân tích phải là số nguyên')
    .min(14, 'Tối thiểu 14 ngày để phân tích xu hướng')
    .max(30, 'Tối đa 30 ngày phân tích')
    .default(21),
  refresh: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .optional()
    .transform((val) => val === true || val === 'true' || val === '1'),
});
export type AiCoachQuery = z.infer<typeof aiCoachQuerySchema>;

export const aiCoachActionTypeSchema = z.enum([
  'adjust_target',
  'change_time_of_day',
  'switch_to_weekly_target',
  'add_schedule_day',
  'remove_schedule_day',
]);
export type AiCoachActionType = z.infer<typeof aiCoachActionTypeSchema>;

export const aiCoachActionSchema = z.object({
  type: aiCoachActionTypeSchema,
  label: z.string().trim().min(1).max(80),
  targetValue: z.number().positive().optional(),
  timeOfDay: z.enum(['anytime', 'morning', 'afternoon', 'evening']).optional(),
  weeklyTarget: z.number().int().min(1).max(7).optional(),
  scheduleDays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
});
export type AiCoachActionDto = z.infer<typeof aiCoachActionSchema>;

export const aiCoachSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(140),
  detail: z.string().trim().min(1).max(400),
  habitName: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  priority: aiCoachPrioritySchema.default('medium'),
  action: aiCoachActionSchema
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});
export type AiCoachSuggestionDto = z.infer<typeof aiCoachSuggestionSchema>;

export const aiCoachNarrativeSchema = z.object({
  headline: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(600),
  highlights: z.array(z.string().trim().min(1).max(240)).min(1).max(4),
  dropoffPatterns: z.array(z.string().trim().min(1).max(260)).max(4),
  suggestions: z.array(aiCoachSuggestionSchema).min(1).max(4),
});
export type AiCoachNarrative = z.infer<typeof aiCoachNarrativeSchema>;

export interface AiCoachWeekdayStatDto {
  weekday: number; // 1..7 (T2..CN)
  label: string;
  completionRate: number;
  completedCount: number;
  scheduledCount: number;
}

export interface AiCoachTimeOfDayStatDto {
  timeOfDay: HabitTimeOfDay;
  label: string;
  completionRate: number;
  completedCount: number;
  scheduledCount: number;
}

export interface AiCoachHabitSnapshotDto {
  habitId: string;
  name: string;
  timeOfDay: HabitTimeOfDay;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  missedDays: number;
}

export interface AiCoachReportDto {
  source: AiCoachSource;
  cached: boolean;
  reportDate: string; // YYYY-MM-DD
  generatedAt: string; // ISO
  windowDays: number;
  overallRate: number;
  headline: string;
  summary: string;
  highlights: string[];
  dropoffPatterns: string[];
  suggestions: AiCoachSuggestionDto[];
  weakestWeekday: AiCoachWeekdayStatDto | null;
  strongestWeekday: AiCoachWeekdayStatDto | null;
  weakestTimeOfDay: AiCoachTimeOfDayStatDto | null;
  strongestTimeOfDay: AiCoachTimeOfDayStatDto | null;
  needsAttentionHabits: AiCoachHabitSnapshotDto[];
}
