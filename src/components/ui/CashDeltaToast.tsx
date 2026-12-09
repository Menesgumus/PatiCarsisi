'use client';

import { motion } from 'motion/react';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

export function CashDeltaToast({
  message,
  tone = 'gold',
}: {
  message: string | null;
  tone?: 'gold' | 'positive' | 'negative';
}) {
  const reducedMotion = useEffectiveReducedMotion();
  if (!message) return null;

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
      transition={{ duration: reducedMotion ? 0 : 0.2 }}
      role="status"
      data-testid="cash-delta-toast"
      className={cn(
        'pointer-events-none fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-bold shadow-md',
        tone === 'positive' && 'border-[#51725D] bg-[#EAF5ED] text-[#285436]',
        tone === 'negative' && 'border-[#C9555A] bg-[#FDEEEE] text-[#8C2B30]',
        tone === 'gold' && 'border-[#B88D49] bg-[#FFF8E6] text-[#7C5920]',
      )}
    >
      {message}
    </motion.div>
  );
}
