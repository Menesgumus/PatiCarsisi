'use client';

import { useState } from 'react';
import { CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { ITEMS_BY_ID } from '@/game-data/items';
import {
  evaluateItemUsability,
  getValidDiceModificationTargets,
} from '@/game-engine';
import { cn } from '@/lib/cn';
import type { GameState, InventoryItemInstance, ItemUseChoice } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function ItemDetailModal({
  item,
  gameState,
  onUseItem,
  onClose,
}: {
  item: InventoryItemInstance | null;
  gameState: GameState;
  onUseItem: (instanceId: string, choice?: ItemUseChoice) => void;
  onClose: () => void;
}) {
  const [selectedTargetInstanceId, setSelectedTargetInstanceId] = useState<
    string | null
  >(null);
  const [selectedDiceValue, setSelectedDiceValue] = useState<number | null>(null);

  const def = item ? ITEMS_BY_ID[item.itemId] : null;
  const activePlayer = gameState.players[gameState.activePlayerId];
  const usability =
    item && def
      ? evaluateItemUsability(gameState, activePlayer.id, item)
      : { usable: false, reason: null };

  const currentRoll = gameState.diceState.effectiveRoll ?? gameState.lastDiceRoll;
  const diceTargets =
    def && usability.usable
      ? getValidDiceModificationTargets(def.id, currentRoll)
      : [];

  const isSwapTicket = def?.effectType === 'DISCARD_OTHER_FOR_CASH';
  const swapTargets =
    item && isSwapTicket
      ? activePlayer.inventory.filter(
          (slot): slot is InventoryItemInstance =>
            slot !== null && slot.instanceId !== item.instanceId,
        )
      : [];

  const isDirectUseAllowed =
    usability.usable &&
    def !== null &&
    def.effectType !== 'SHOP_ITEM_DISCOUNT' &&
    def.effectType !== 'REDUCE_EXPENSE' &&
    def.effectType !== 'UPGRADE_DISCOUNT' &&
    def.effectType !== 'UPGRADE_REPUTATION_BONUS';

  const requiresDiceSelection = diceTargets.length > 0;
  const effectiveSelectedSwapId =
    selectedTargetInstanceId &&
    swapTargets.some((t) => t.instanceId === selectedTargetInstanceId)
      ? selectedTargetInstanceId
      : (swapTargets[0]?.instanceId ?? null);

  const effectiveSelectedDice =
    selectedDiceValue !== null && diceTargets.includes(selectedDiceValue)
      ? selectedDiceValue
      : (diceTargets[0] ?? null);

  const handleConfirmUse = () => {
    if (!item || !def || !isDirectUseAllowed) return;
    if (isSwapTicket) {
      if (!effectiveSelectedSwapId) return;
      onUseItem(item.instanceId, { targetInstanceId: effectiveSelectedSwapId });
      onClose();
      return;
    }
    if (requiresDiceSelection) {
      if (effectiveSelectedDice === null) return;
      onUseItem(item.instanceId, { targetDiceValue: effectiveSelectedDice });
      onClose();
      return;
    }
    onUseItem(item.instanceId);
    onClose();
  };

  return (
    <GameModal
      open={item !== null && def !== null}
      onClose={() => {
        setSelectedTargetInstanceId(null);
        setSelectedDiceValue(null);
        onClose();
      }}
      title={def?.name ?? 'Eşya Detayı'}
      subtitle={def ? `Kullanım Zamanı: ${def.usageWindowLabel}` : undefined}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <GameButton
            variant="cream"
            onClick={() => {
              setSelectedTargetInstanceId(null);
              setSelectedDiceValue(null);
              onClose();
            }}
          >
            Kapat
          </GameButton>
          {isDirectUseAllowed && (
            <GameButton
              variant="gold"
              data-testid="item-detail-use-btn"
              onClick={handleConfirmUse}
            >
              <Sparkles className="h-4 w-4" />
              Kullan
            </GameButton>
          )}
        </div>
      }
    >
      {item && def && (
        <div data-testid="item-detail-modal" className="space-y-3.5">
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5D4B7] bg-[#F7F0E3] p-3.5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#B88D49] bg-[#FFFBF2] p-0.5 shadow-sm">
              <GameAssetImage
                target={{ kind: 'item', id: def.id }}
                alt={def.name}
                priority
                className="rounded-xl object-contain"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE3CE] px-2.5 py-0.5 text-[11px] font-bold text-[#6D4B2B]">
                  <Clock className="h-3 w-3" />
                  {def.usageWindowLabel}
                </span>
              </div>
              <p className="text-sm leading-snug text-[#3E3025]">{def.description}</p>
            </div>
          </div>

          {/* Usability status banner */}
          <div
            data-testid="item-usability-status"
            className={cn(
              'flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold',
              usability.usable
                ? 'border-[#8AB898] bg-[#EAF7EE] text-[#245234]'
                : 'border-[#DFCDAE] bg-[#F7F0E3] text-[#6E5B4B]',
            )}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {usability.usable
                ? 'Bu eşya şu anda kullanılabilir.'
                : (usability.reason ?? 'Bu eşya şu anda kullanılamaz.')}
            </span>
          </div>

          {/* Dice value choices if POST_ROLL dice modifier */}
          {isDirectUseAllowed && requiresDiceSelection && (
            <div className="space-y-2 rounded-xl border border-[#E5D4B7] bg-[#FFFBF2] p-3">
              <p className="text-xs font-bold text-[#3E3025]">
                Yeni Zar Değerini Seç (Mevcut: {currentRoll}):
              </p>
              <div className="flex flex-wrap gap-2">
                {diceTargets.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSelectedDiceValue(val)}
                    className={cn(
                      'min-h-[42px] min-w-[52px] rounded-xl border-2 px-3 py-1 text-sm font-extrabold transition-colors cursor-pointer',
                      effectiveSelectedDice === val
                        ? 'border-[#B88D49] bg-[#FDF5E4] text-[#3E3025]'
                        : 'border-[#D4BEA0] bg-[#F7F0E3] text-[#6E5B4B]',
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Swap target picker for Takas Fişi */}
          {isDirectUseAllowed && isSwapTicket && (
            <div className="space-y-2 rounded-xl border border-[#E5D4B7] bg-[#FFFBF2] p-3">
              <p className="text-xs font-bold text-[#3E3025]">
                Takas Edilecek Eşyayı Seç (+5 PP):
              </p>
              <div className="grid gap-2">
                {swapTargets.map((target) => {
                  const targetDef = ITEMS_BY_ID[target.itemId];
                  const selected = effectiveSelectedSwapId === target.instanceId;
                  return (
                    <button
                      key={target.instanceId}
                      type="button"
                      data-testid={`swap-target-${target.itemId}`}
                      onClick={() => setSelectedTargetInstanceId(target.instanceId)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border-2 p-2 text-left transition-colors cursor-pointer',
                        selected
                          ? 'border-[#B88D49] bg-[#FDF5E4]'
                          : 'border-[#E2D0B3] bg-[#F7F0E3]',
                      )}
                    >
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#D4BEA0] bg-[#FFFBF2] p-0.5">
                        <GameAssetImage
                          target={{ kind: 'item', id: target.itemId }}
                          alt={targetDef.name}
                          priority
                          className="rounded-md object-contain"
                        />
                      </div>
                      <span className="text-xs font-bold text-[#3E3025]">
                        {targetDef.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </GameModal>
  );
}
