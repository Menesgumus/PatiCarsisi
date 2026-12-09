'use client';

import { CheckCircle2 } from 'lucide-react';
import {
  evaluateResourceAbilityUsability,
  getPlayerBusinessAbility,
} from '@/game-engine';
import { cn } from '@/lib/cn';
import type { GameState, PlayerState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';

export function BusinessAbilityButton({
  player,
  gameState,
  isActivePlayer = true,
  onOpenAbilityModal,
  className,
  presentation = 'compact',
}: {
  player: PlayerState;
  gameState?: GameState;
  isActivePlayer?: boolean;
  onOpenAbilityModal?: () => void;
  className?: string;
  presentation?: 'compact' | 'details';
}) {
  const ability = getPlayerBusinessAbility(player);
  const { abilityUsed } = player.business.signatureAbility;
  const isDiscount = ability.effectType !== 'GAIN_RESOURCES';

  const resourceUsability =
    !abilityUsed && !isDiscount && gameState
      ? evaluateResourceAbilityUsability(gameState, player.id)
      : null;

  const isActionableReady =
    isActivePlayer &&
    !abilityUsed &&
    (isDiscount
      ? gameState?.phase === 'SHOPPING' &&
        gameState.shop.purchasesUsedThisTurn < gameState.shop.maxPurchasesPerTurn
      : resourceUsability?.usable ?? false);

  return (
    <div
      data-testid="business-ability-widget"
      className={cn(
        'rounded-2xl border p-2.5 text-xs',
        abilityUsed
          ? 'border-[#D9CEBE] bg-[#F4EFE6] text-[#6E5B4B]'
          : isActionableReady
            ? 'border-[#C9A45D] bg-[#FDF5E4] text-[#3E3025]'
            : 'border-[#DFCDAE] bg-[#FFFBF2] text-[#3E3025]',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <div
          className={cn(
            'shrink-0 overflow-hidden rounded-xl border border-[#DFCDAE] bg-[#FFFBF2] p-1',
            presentation === 'details' ? 'size-20 sm:size-24' : 'size-12',
            abilityUsed && 'opacity-70',
          )}
        >
          <GameAssetImage
            target={{ kind: 'business-ability', id: ability.id }}
            alt=""
            testId="business-ability-emblem"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-1.5">
          <div>
            <p className="font-display text-xs font-bold text-[#3E3025]">{ability.name}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#245234]">
              {ability.shortEffectLabel}
            </p>
          </div>

          <span
            data-testid="business-ability-status-badge"
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
              abilityUsed
                ? 'bg-[#E5DDD0] text-[#6E5B4B]'
                : isActionableReady
                  ? 'bg-[#D3EEDB] text-[#245234]'
                  : 'bg-[#EFE3CE] text-[#7C5920]',
            )}
          >
            {abilityUsed && <CheckCircle2 className="h-3 w-3" />}
            {abilityUsed ? 'Kullanıldı' : isActionableReady ? 'Hazır' : 'Bekler'}
          </span>
        </div>
      </div>

      {isActivePlayer && onOpenAbilityModal && !abilityUsed && (
        <GameButton
          variant={isActionableReady ? 'gold' : 'cream'}
          size="sm"
          onClick={onOpenAbilityModal}
          data-testid="open-business-ability-btn"
          className="mt-2 w-full"
        >
          {isDiscount ? 'İndirim Yeteneği Detayı' : 'Özel Yeteneği Kullan'}
        </GameButton>
      )}
    </div>
  );
}
