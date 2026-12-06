import type { AvatarColorToken } from '@oruva/shared';
import { cn } from '@/lib/cn';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface UserAvatarProps {
  displayName: string;
  avatarColor?: AvatarColorToken;
  avatarEmoji?: string | null;
  size?: AvatarSize;
  className?: string;
}

export const AVATAR_COLOR_STYLES: Record<
  AvatarColorToken,
  { label: string; gradientClass: string; swatchHex: string }
> = {
  emerald: {
    label: 'Ngọc lục bảo',
    gradientClass: 'from-emerald-500 to-teal-600 text-white',
    swatchHex: '#10b981',
  },
  teal: {
    label: 'Xanh ngọc',
    gradientClass: 'from-teal-500 to-cyan-600 text-white',
    swatchHex: '#14b8a6',
  },
  sky: {
    label: 'Xanh trời',
    gradientClass: 'from-sky-500 to-blue-600 text-white',
    swatchHex: '#0ea5e9',
  },
  indigo: {
    label: 'Chàm',
    gradientClass: 'from-indigo-500 to-violet-600 text-white',
    swatchHex: '#6366f1',
  },
  violet: {
    label: 'Tím oải hương',
    gradientClass: 'from-violet-500 to-purple-600 text-white',
    swatchHex: '#8b5cf6',
  },
  rose: {
    label: 'Hồng san hô',
    gradientClass: 'from-rose-500 to-pink-600 text-white',
    swatchHex: '#f43f5e',
  },
  amber: {
    label: 'Hổ phách',
    gradientClass: 'from-amber-500 to-orange-600 text-white',
    swatchHex: '#f59e0b',
  },
  slate: {
    label: 'Xám than',
    gradientClass: 'from-slate-600 to-slate-800 text-white',
    swatchHex: '#475569',
  },
};

const SIZE_CLASSES: Record<AvatarSize, { box: string; text: string; emoji: string }> = {
  sm: { box: 'h-8 w-8 rounded-full', text: 'text-xs font-bold', emoji: 'text-base leading-none' },
  md: { box: 'h-10 w-10 rounded-full', text: 'text-sm font-bold', emoji: 'text-lg leading-none' },
  lg: { box: 'h-12 w-12 rounded-2xl', text: 'text-base font-bold', emoji: 'text-2xl leading-none' },
  xl: { box: 'h-16 w-16 rounded-2xl', text: 'text-xl font-bold', emoji: 'text-3xl leading-none' },
};

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'O';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  const first = parts[0]![0] ?? '';
  const last = parts[parts.length - 1]![0] ?? '';
  return `${first}${last}`.toUpperCase();
}

export function UserAvatar({
  displayName,
  avatarColor = 'emerald',
  avatarEmoji = null,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const colorMeta = AVATAR_COLOR_STYLES[avatarColor] ?? AVATAR_COLOR_STYLES.emerald;
  const sizeMeta = SIZE_CLASSES[size];

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-gradient-to-br shadow-xs select-none',
        colorMeta.gradientClass,
        sizeMeta.box,
        className,
      )}
    >
      {avatarEmoji ? (
        <span className={sizeMeta.emoji}>{avatarEmoji}</span>
      ) : (
        <span className={cn('tracking-tight', sizeMeta.text)}>{getInitials(displayName)}</span>
      )}
    </span>
  );
}
