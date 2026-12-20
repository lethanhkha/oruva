import { z } from 'zod';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export const themePreferenceSchema = z.enum(THEME_PREFERENCES);
export type ThemePreference = z.infer<typeof themePreferenceSchema>;

export const AVATAR_COLOR_TOKENS = [
  'emerald',
  'teal',
  'sky',
  'indigo',
  'violet',
  'rose',
  'amber',
  'slate',
] as const;
export const avatarColorSchema = z.enum(AVATAR_COLOR_TOKENS);
export type AvatarColorToken = z.infer<typeof avatarColorSchema>;

export const HABIT_TYPES = ['boolean', 'measurable'] as const;
export const habitTypeSchema = z.enum(HABIT_TYPES);
export type HabitType = z.infer<typeof habitTypeSchema>;

export const HABIT_FREQUENCY_TYPES = ['specific_days', 'weekly_target'] as const;
export const habitFrequencyTypeSchema = z.enum(HABIT_FREQUENCY_TYPES);
export type HabitFrequencyType = z.infer<typeof habitFrequencyTypeSchema>;

export const HABIT_GOAL_DIRECTIONS = ['at_least', 'at_most'] as const;
export const habitGoalDirectionSchema = z.enum(HABIT_GOAL_DIRECTIONS);
export type HabitGoalDirection = z.infer<typeof habitGoalDirectionSchema>;

export const HABIT_CATEGORIES = [
  'general',
  'health',
  'mind',
  'learning',
  'productivity',
  'finance',
] as const;
export const habitCategorySchema = z.enum(HABIT_CATEGORIES);
export type HabitCategory = z.infer<typeof habitCategorySchema>;

export const HABIT_TIME_OF_DAYS = ['anytime', 'morning', 'afternoon', 'evening'] as const;
export const habitTimeOfDaySchema = z.enum(HABIT_TIME_OF_DAYS);
export type HabitTimeOfDay = z.infer<typeof habitTimeOfDaySchema>;

export const HABIT_COLOR_TOKENS = [
  'emerald',
  'sky',
  'amber',
  'coral',
  'rose',
  'indigo',
  'teal',
  'slate',
] as const;
export const habitColorTokenSchema = z.enum(HABIT_COLOR_TOKENS);
export type HabitColorToken = z.infer<typeof habitColorTokenSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.array(z.string())).optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  db: z.enum(['connected', 'disconnected']),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
