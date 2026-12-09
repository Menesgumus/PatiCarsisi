'use client';

import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => undefined;

export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
