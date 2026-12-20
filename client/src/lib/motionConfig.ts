import type { Transition, Variants } from 'motion/react';

/**
 * Chuẩn chuyển động phong cách Linear / Apple cho Oruva:
 * Gọn, dứt khoát, không bounce lố, tự động giảm chuyển động theo hệ điều hành.
 */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export const SPRING_NAV: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};

export const SPRING_POPOVER: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 34,
  mass: 0.7,
};

export const SPRING_TACTILE: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 30,
};

export const PAGE_VARIANTS: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.12, ease: 'easeIn' },
  },
};

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: EASE_OUT_EXPO },
  },
};
