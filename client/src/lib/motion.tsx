import { useEffect, useState } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { EASE_OUT_EXPO } from './motionConfig';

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
