'use client';

import { ArrowRight } from 'lucide-react';
import { ITEMS_BY_ID } from '@/game-data/items';
import {
  getUsablePostRollItems,
  getValidDiceModificationTargets,
} from '@/game-engine';
import type { GameState, ItemUseChoice } from '@/types';
import { DiceRoller } from '../animations/DiceRoller';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function DiceModifierModal({
  gameState,
  onKeepRoll,
  onUseDiceItem,
}: {
  gameState: GameState;
  onKeepRoll: () => void;
  onUseDiceItem: (instanceId: string, choice?: ItemUseChoice) => void;
}) {
  const usableItems = getUsablePostRollItems(gameState, gameState.activePlayerId);
  const isOpen = gameState.phase === 'POST_ROLL' && usableItems.length > 0;
  const currentRoll = gameState.diceState.effectiveRoll ?? gameState.lastDiceRoll ?? 1;

  return (
    <GameModal
      open={isOpen}
      title="Zar Sonucunu Onayla veya Değiştir"
      subtitle="İsteğe bağlı olarak uygun eşyalarından birini kullanabilirsin"
      hideCloseButton
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex justify-end">
          <GameButton
            variant="gold"
            size="lg"
            onClick={onKeepRoll}
            data-testid="dice-keep-roll-btn"
            className="w-full sm:w-auto"
          >
            Mevcut Zarla İlerle ({currentRoll})
            <ArrowRight className="h-4 w-4" />
          </GameButton>
        </div>
      }
    >
      {isOpen && (
        <div data-testid="dice-modifier-modal" className="space-y-3.5">
          <div className="flex items-center gap-4 rounded-2xl border border-[#E5D4B7] bg-[#F7F0E3] p-3.5">
            <DiceRoller value={currentRoll} isRolling={false} size="md" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#7C5920]">
                Gelen Zar
              </p>
              <p className="font-display text-xl font-extrabold text-[#3E3025]">
                {currentRoll} Adım
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {usableItems.map((instance) => {
              const def = ITEMS_BY_ID[instance.itemId];
              const targets = getValidDiceModificationTargets(def.id, currentRoll);
              const isReroll = def.effectType === 'REROLL_DICE_MANDATORY';

              return (
                <div
                  key={instance.instanceId}
                  data-testid={`dice-mod-item-${def.id}`}
                  className="rounded-2xl border border-[#DFCDAE] bg-[#FFFBF2] p-3 shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#F7F0E3] p-0.5">
                      <GameAssetImage
                        target={{ kind: 'item', id: def.id }}
                        alt={def.name}
                        priority
                        className="rounded-lg object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold text-[#3E3025]">
                        {def.name}
                      </p>
                      <p className="text-xs text-[#6E5B4B]">{def.description}</p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {isReroll ? (
                      <GameButton
                        variant="wood"
                        size="sm"
                        data-testid={`dice-mod-reroll-${def.id}`}
                        onClick={() => onUseDiceItem(instance.instanceId)}
                      >
                        Yeniden Zar At (Yeni Sonuç Zorunlu)
                      </GameButton>
                    ) : (
                      targets.map((val) => {
                        const diff = val - currentRoll;
                        const label =
                          def.effectType === 'SET_DICE_VALUE'
                            ? `${val} Yap`
                            : `${diff > 0 ? `+${diff}` : diff} → ${val} Yap`;
                        return (
                          <GameButton
                            key={val}
                            variant="wood"
                            size="sm"
                            data-testid={`dice-mod-option-${def.id}-${val}`}
                            onClick={() =>
                              onUseDiceItem(instance.instanceId, {
                                targetDiceValue: val,
                              })
                            }
                          >
                            {label}
                          </GameButton>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </GameModal>
  );
}
