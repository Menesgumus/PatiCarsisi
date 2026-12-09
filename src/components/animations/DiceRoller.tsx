'use client';

import { motion } from 'motion/react';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export function DiceRoller({
  value,
  isRolling,
  size = 'md',
  accentColor = '#B88D49',
}: {
  value: number | null;
  isRolling: boolean;
  size?: 'sm' | 'md' | 'lg';
  accentColor?: string;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const hasDieFace = value !== null;
  const clamped = hasDieFace ? Math.min(6, Math.max(1, Math.round(value))) : 1;
  const pips = PIP_POSITIONS[clamped] ?? PIP_POSITIONS[1]!;

  const sizeClass =
    size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-20 w-20' : 'h-14 w-14 sm:h-16 sm:w-16';

  return (
    <motion.div
      animate={
        isRolling && !reducedMotion
          ? { rotate: [0, -10, 12, -8, 6, 0], scale: [1, 1.08, 0.96, 1.05, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.45, repeat: isRolling && !reducedMotion ? Infinity : 0 }}
      className={cn(
        'relative flex items-center justify-center rounded-2xl border-2 bg-[#FFFBF2] shadow-md',
        sizeClass,
      )}
      style={{ borderColor: accentColor }}
      aria-label={hasDieFace ? `Zar değeri ${clamped}` : 'Zar atılmaya hazır'}
    >
      {hasDieFace || isRolling ? (
        <svg viewBox="0 0 100 100" className="h-full w-full">
          {pips.map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="9" fill="#3E3025" />
          ))}
        </svg>
      ) : (
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
          <rect
            x="18"
            y="18"
            width="64"
            height="64"
            rx="14"
            fill="none"
            stroke="#C9B18D"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <circle cx="50" cy="50" r="8" fill="#B88D49" opacity="0.65" />
        </svg>
      )}
    </motion.div>
  );
}
