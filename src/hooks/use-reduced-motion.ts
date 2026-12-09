'use client';

import { useSyncExternalStore } from 'react';
import { useSettingsStore } from '@/stores/use-settings-store';

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => undefined;
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useEffectiveReducedMotion(): boolean {
  const animationsEnabled = useSettingsStore((s) => s.animationsEnabled);
  const osPrefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  return !animationsEnabled || osPrefersReduced;
}
