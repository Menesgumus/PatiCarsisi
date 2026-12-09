'use client';

import { useEffect } from 'react';
import { useAvailableAssets } from '@/components/ui/AssetProvider';
import { resolveBusinessShowcaseSpec } from '@/game-data/assets';
import type { BusinessId } from '@/types';

const preloadedUrls = new Set<string>();

/**
 * Controlled preload for the active player's next business level artwork.
 * Only preloads `currentLevel + 1` (never all 30 sprites upfront).
 */
export function usePreloadNextBusinessLevel(
  businessId: BusinessId,
  currentLevel: number,
): void {
  const availableAssets = useAvailableAssets();

  useEffect(() => {
    if (typeof window === 'undefined' || currentLevel >= 5) {
      return;
    }

    const next = resolveBusinessShowcaseSpec(
      businessId,
      currentLevel + 1,
      availableAssets,
    );
    if (!next.isLevelSpecific) {
      return;
    }

    const nextUrl = next.spec.candidates.find((candidate) =>
      availableAssets.has(candidate),
    );
    if (!nextUrl || preloadedUrls.has(nextUrl)) {
      return;
    }

    preloadedUrls.add(nextUrl);
    const img = new window.Image();
    img.src = nextUrl;
  }, [availableAssets, businessId, currentLevel]);
}
