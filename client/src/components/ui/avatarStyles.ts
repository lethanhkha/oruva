import type { AvatarColorToken } from '@oruva/shared';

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
