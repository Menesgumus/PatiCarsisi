'use client';

import { CheckCircle2, Sparkles, Tag } from 'lucide-react';
import {
  evaluateResourceAbilityUsability,
  getPlayerBusinessAbility,
} from '@/game-engine';
import { cn } from '@/lib/cn';
import type { GameState, PlayerState } from '@/types';
import { GameButton } from '../ui/GameButton';

export function BusinessAbilityButton({
  player,
  gameState,
  isActivePlayer = true,
  onOpenAbilityModal,
  className,
}: {
  player: PlayerState;
  gameState?: GameState;
  isActivePlayer?: boolean;
  onOpenAbilityModal?: () => void;
  className?: string;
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
    (isDiscount ? true : resourceUsability?.usable ?? false);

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
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {isDiscount ? (
              <Tag className="h-3.5 w-3.5 shrink-0 text-[#8A621C]" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8A621C]" />
            )}
            <span className="truncate font-display text-xs font-bold text-[#3E3025]">
              {ability.name}
            </span>
          </div>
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
          {abilityUsed
            ? 'Kullanıldı'
            : isDiscount
              ? 'Maçta 1 kez · Mağaza'
              : resourceUsability?.usable
                ? 'Hazır (Maçta 1)'
                : 'Maçta 1 kez'}
        </span>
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
