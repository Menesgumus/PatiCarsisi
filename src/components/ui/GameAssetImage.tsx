'use client';

import { useState } from 'react';
import {
  BOARD_CENTER_SPEC,
  BUSINESS_CARD_ASSETS,
  BUSINESS_PORTRAIT_ASSETS,
  CARD_BACK_ASSETS,
  CHANCE_CARD_ASSETS,
  CHARACTER_CARD_ASSETS,
  CHARACTER_PORTRAIT_ASSETS,
  EVENT_ASSETS,
  ICON_ASSETS,
  ITEM_ASSETS,
  REWARD_CARD_ASSETS,
  TOKEN_ASSETS,
  UPGRADE_ASSETS,
  resolveBusinessInteriorSpec,
  resolveBusinessShowcaseSpec,
  type AssetIconId,
  type AssetSpec,
  type CardBackId,
} from '@/game-data/assets';
import { cn } from '@/lib/cn';
import type {
  BusinessId,
  CardCategory,
  ChanceCardId,
  CharacterId,
  PlayerId,
  RewardCardId,
  SpecialEventId,
  UpgradeCategory,
  UpgradeId,
} from '@/types';
import { useAvailableAssets } from './AssetProvider';
import { CardArtworkPlaceholder } from './CardArtworkPlaceholder';
import { UpgradeArtworkPlaceholder } from './UpgradeArtworkPlaceholder';
import {
  AssetIconFallback,
  BoardCenterIllustration,
  BusinessIllustration,
  CardBackIllustration,
  CharacterIllustration,
  ItemIllustration,
  TokenIllustration,
} from './StorybookIcons';

export type AssetTarget =
  | { kind: 'character-card'; id: CharacterId }
  | { kind: 'character-portrait'; id: CharacterId }
  | { kind: 'business-card'; id: BusinessId }
  | { kind: 'business-portrait'; id: BusinessId }
  | { kind: 'business-level'; id: BusinessId; level: number }
  | { kind: 'business-interior'; id: BusinessId }
  | { kind: 'item'; id: string }
  | { kind: 'upgrade'; id: UpgradeId; category: UpgradeCategory }
  | { kind: 'token'; id: PlayerId }
  | { kind: 'card-back'; id: CardBackId }
  | { kind: 'chance-card'; id: ChanceCardId; category: CardCategory }
  | { kind: 'reward-card'; id: RewardCardId; category: CardCategory }
  | { kind: 'event'; id: SpecialEventId; category: CardCategory }
  | { kind: 'icon'; id: AssetIconId }
  | { kind: 'board-center' };

function resolveSpec(target: AssetTarget): AssetSpec {
  switch (target.kind) {
    case 'character-card':
      return CHARACTER_CARD_ASSETS[target.id];
    case 'character-portrait':
      return CHARACTER_PORTRAIT_ASSETS[target.id];
    case 'business-card':
      return BUSINESS_CARD_ASSETS[target.id];
    case 'business-portrait':
      return BUSINESS_PORTRAIT_ASSETS[target.id];
    case 'business-level':
      return resolveBusinessShowcaseSpec(target.id, target.level).spec;
    case 'business-interior':
      return resolveBusinessInteriorSpec(target.id).spec;
    case 'item':
      return (ITEM_ASSETS as Partial<Record<string, AssetSpec>>)[target.id] ?? {
        path: `/assets/items/${target.id}.webp`,
        width: 140,
        height: 140,
        candidates: [`/assets/items/${target.id}.webp`],
      };
    case 'upgrade':
      return UPGRADE_ASSETS[target.id];
    case 'token':
      return TOKEN_ASSETS[target.id];
    case 'card-back':
      return CARD_BACK_ASSETS[target.id];
    case 'chance-card':
      return CHANCE_CARD_ASSETS[target.id];
    case 'reward-card':
      return REWARD_CARD_ASSETS[target.id];
    case 'event':
      return EVENT_ASSETS[target.id];
    case 'icon':
      return ICON_ASSETS[target.id];
    case 'board-center':
      return BOARD_CENTER_SPEC;
  }
}

function resolveSpecAndSrc(
  target: AssetTarget,
  availableAssets: ReadonlySet<string>,
  failedSrcs: readonly string[],
): { spec: AssetSpec; src: string | undefined; isLevelArtwork: boolean } {
  if (target.kind === 'business-level') {
    const levelSpec = resolveBusinessShowcaseSpec(target.id, target.level).spec;
    const levelSrc = levelSpec.candidates.find(
      (candidate) =>
        availableAssets.has(candidate) && !failedSrcs.includes(candidate),
    );
    if (levelSrc) {
      return { spec: levelSpec, src: levelSrc, isLevelArtwork: true };
    }

    const portraitSpec = BUSINESS_PORTRAIT_ASSETS[target.id];
    const portraitSrc = portraitSpec.candidates.find(
      (candidate) =>
        availableAssets.has(candidate) && !failedSrcs.includes(candidate),
    );
    return {
      spec: portraitSrc ? portraitSpec : levelSpec,
      src: portraitSrc,
      isLevelArtwork: false,
    };
  }

  const assetSpec = resolveSpec(target);
  const src = assetSpec.candidates.find(
    (candidate) =>
      availableAssets.has(candidate) && !failedSrcs.includes(candidate),
  );
  return { spec: assetSpec, src, isLevelArtwork: false };
}

export function GameAssetImage({
  target,
  alt,
  className,
  priority = false,
  blendMultiply = false,
  testId,
}: {
  target: AssetTarget;
  alt: string;
  className?: string;
  priority?: boolean;
  blendMultiply?: boolean;
  testId?: string;
}) {
  const availableAssets = useAvailableAssets();
  const [failedSrcs, setFailedSrcs] = useState<readonly string[]>([]);

  const {
    spec: assetSpec,
    src: resolvedSrc,
    isLevelArtwork,
  } = resolveSpecAndSrc(target, availableAssets, failedSrcs);
  const applyMultiply =
    blendMultiply && (target.kind !== 'business-level' || isLevelArtwork);

  if (resolvedSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolvedSrc}
        alt={alt}
        width={assetSpec.width}
        height={assetSpec.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding={priority ? 'sync' : 'async'}
        data-testid={testId}
        onError={() =>
          setFailedSrcs((prev) =>
            prev.includes(resolvedSrc) ? prev : [...prev, resolvedSrc],
          )
        }
        className={cn(
          'h-full w-full object-contain',
          applyMultiply && 'mix-blend-multiply',
          className,
        )}
      />
    );
  }

  return (
    <div
      data-testid={testId ? `${testId}-fallback` : 'asset-fallback'}
      className={cn('h-full w-full', className)}
    >
      {renderFallback(target)}
    </div>
  );
}

function renderFallback(target: AssetTarget) {
  switch (target.kind) {
    case 'character-card':
    case 'character-portrait':
      return <CharacterIllustration characterId={target.id} />;
    case 'business-card':
    case 'business-portrait':
    case 'business-level':
    case 'business-interior':
      return <BusinessIllustration businessId={target.id} />;
    case 'item':
      return <ItemIllustration itemId={target.id} />;
    case 'upgrade':
      return <UpgradeArtworkPlaceholder category={target.category} />;
    case 'token':
      return <TokenIllustration playerId={target.id} />;
    case 'card-back':
      return <CardBackIllustration cardBackId={target.id} />;
    case 'chance-card':
    case 'reward-card':
      return <CardArtworkPlaceholder category={target.category} cardId={target.id} />;
    case 'event':
      return <CardArtworkPlaceholder category={target.category} eventId={target.id} />;
    case 'icon':
      return <AssetIconFallback iconId={target.id} />;
    case 'board-center':
      return <BoardCenterIllustration />;
  }
}
