import type { AvatarColorToken } from '@oruva/shared';
import { cn } from '@/lib/cn';
import { AVATAR_COLOR_STYLES } from './avatarStyles';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface UserAvatarProps {
  displayName: string;
  avatarColor?: AvatarColorToken;
  avatarEmoji?: string | null;
  size?: AvatarSize;
  className?: string;
}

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
