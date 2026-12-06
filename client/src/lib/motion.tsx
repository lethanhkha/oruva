import { useEffect, useState } from 'react';
import {
  animate,
  useMotionValue,
  useReducedMotion,
  type Transition,
  type Variants,
} from 'motion/react';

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

export interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  className?: string;
}

/**
 * Hiển thị số đếm mượt theo chuyển động expo-out.
 * Tự động bỏ qua animation nếu người dùng bật Reduce Motion.
 */
export function AnimatedNumber({ value, suffix = '', className }: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const motionValue = useMotionValue(value);
  const [displayValue, setDisplayValue] = useState(() => Math.round(value));

  useEffect(() => {
    if (prefersReduced) {
      motionValue.set(value);
      setDisplayValue(Math.round(value));
      return;
    }

    const controls = animate(motionValue, value, {
      duration: 0.45,
      ease: EASE_OUT_EXPO,
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
    });

    return () => controls.stop();
  }, [value, prefersReduced, motionValue]);

  return (
    <span className={className}>
      {displayValue}
      {suffix}
    </span>
  );
}
