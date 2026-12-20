import type { LucideIcon } from 'lucide-react';
import {
  Apple,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Code2,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Moon,
  Music,
  PenTool,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react';
import type {
  HabitCategory,
  HabitColorToken,
  HabitIconName,
  HabitTimeOfDay,
} from '@oruva/shared';

export const HABIT_COLOR_META: Record<
  HabitColorToken,
  { label: string; cssVar: string; softBg: string }
> = {
  emerald: {
    label: 'Ngọc lục bảo',
    cssVar: 'var(--habit-emerald)',
    softBg: 'color-mix(in srgb, var(--habit-emerald) 13%, transparent)',
  },
  sky: {
    label: 'Xanh trời',
    cssVar: 'var(--habit-sky)',
    softBg: 'color-mix(in srgb, var(--habit-sky) 13%, transparent)',
  },
  amber: {
    label: 'Hổ phách',
    cssVar: 'var(--habit-amber)',
    softBg: 'color-mix(in srgb, var(--habit-amber) 13%, transparent)',
  },
  coral: {
    label: 'San hô',
    cssVar: 'var(--habit-coral)',
    softBg: 'color-mix(in srgb, var(--habit-coral) 13%, transparent)',
  },
  rose: {
    label: 'Hồng phấn',
    cssVar: 'var(--habit-rose)',
    softBg: 'color-mix(in srgb, var(--habit-rose) 13%, transparent)',
  },
  indigo: {
    label: 'Chàm dịu',
    cssVar: 'var(--habit-indigo)',
    softBg: 'color-mix(in srgb, var(--habit-indigo) 13%, transparent)',
  },
  teal: {
    label: 'Xanh ngọc',
    cssVar: 'var(--habit-teal)',
    softBg: 'color-mix(in srgb, var(--habit-teal) 13%, transparent)',
  },
  slate: {
    label: 'Xám đá',
    cssVar: 'var(--habit-slate)',
    softBg: 'color-mix(in srgb, var(--habit-slate) 13%, transparent)',
  },
};

export const HABIT_ICON_MAP: Record<HabitIconName, { label: string; icon: LucideIcon }> = {
  'check-circle-2': { label: 'Hoàn thành', icon: CheckCircle2 },
  droplets: { label: 'Uống nước', icon: Droplets },
  'book-open': { label: 'Đọc sách', icon: BookOpen },
  dumbbell: { label: 'Tập luyện', icon: Dumbbell },
  brain: { label: 'Thiền & Học', icon: Brain },
  moon: { label: 'Ngủ sớm', icon: Moon },
  sun: { label: 'Buổi sáng', icon: Sun },
  heart: { label: 'Sức khỏe', icon: Heart },
  flame: { label: 'Năng lượng', icon: Flame },
  coffee: { label: 'Tỉnh táo', icon: Coffee },
  apple: { label: 'Ăn uống', icon: Apple },
  footprints: { label: 'Đi bộ', icon: Footprints },
  music: { label: 'Âm nhạc', icon: Music },
  'pen-tool': { label: 'Viết lách', icon: PenTool },
  'code-2': { label: 'Lập trình', icon: Code2 },
  sparkles: { label: 'Sáng tạo', icon: Sparkles },
};

export const WEEKDAY_OPTIONS = [
  { value: 1, short: 'T2', full: 'Thứ Hai' },
  { value: 2, short: 'T3', full: 'Thứ Ba' },
  { value: 3, short: 'T4', full: 'Thứ Tư' },
  { value: 4, short: 'T5', full: 'Thứ Năm' },
  { value: 5, short: 'T6', full: 'Thứ Sáu' },
  { value: 6, short: 'T7', full: 'Thứ Bảy' },
  { value: 7, short: 'CN', full: 'Chủ Nhật' },
] as const;

export const TIME_OF_DAY_ORDER: readonly HabitTimeOfDay[] = [
  'morning',
  'afternoon',
  'evening',
  'anytime',
] as const;

export const HABIT_TIME_OF_DAY_META: Record<
  HabitTimeOfDay,
  { label: string; shortLabel: string; icon: LucideIcon }
> = {
  morning: { label: 'Buổi sáng', shortLabel: 'Sáng', icon: Sunrise },
  afternoon: { label: 'Buổi chiều', shortLabel: 'Chiều', icon: Sun },
  evening: { label: 'Buổi tối', shortLabel: 'Tối', icon: Moon },
  anytime: { label: 'Bất kỳ lúc nào', shortLabel: 'Bất kỳ', icon: Clock },
};

export const HABIT_CATEGORY_META: Record<HabitCategory, { label: string }> = {
  general: { label: 'Tổng quát' },
  health: { label: 'Sức khỏe' },
  mind: { label: 'Tâm trí' },
  learning: { label: 'Học tập' },
  productivity: { label: 'Năng suất' },
  finance: { label: 'Tài chính' },
};

export function formatScheduleLabel(days: number[]): string {
  const sorted = Array.from(new Set(days)).sort((a, b) => a - b);
  if (sorted.length === 7) return 'Hàng ngày';
  if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) return 'T2 – T6';
  if (sorted.length === 2 && sorted[0] === 6 && sorted[1] === 7) return 'Cuối tuần';
  return sorted
    .map((day) => WEEKDAY_OPTIONS.find((item) => item.value === day)?.short ?? '')
    .filter(Boolean)
    .join(', ');
}

export function formatViShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

export function formatViNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatVietnameseFullDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year!, month! - 1, day!));
  const weekdayIdx = utcDate.getUTCDay();
  const weekdayMap = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  return `${weekdayMap[weekdayIdx]}, ${day} Tháng ${month}`;
}

export function getGreetingByHour(displayName?: string): string {
  const hour = new Date().getHours();
  const trimmed = displayName?.trim();
  const namePart = trimmed ? `, ${trimmed}` : '';
  if (hour < 12) return `Chào buổi sáng${namePart}`;
  if (hour < 18) return `Chào buổi chiều${namePart}`;
  return `Chào buổi tối${namePart}`;
}
