'use client';

import { Gift, XCircle } from 'lucide-react';
import { ITEMS_BY_ID } from '@/game-data/items';
import { ALL_CARDS_BY_ID } from '@/game-data/reward-cards';
import type { GameState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function RewardInventoryModal({
  gameState,
  onResolveRewardInventory,
}: {
  gameState: GameState;
  onResolveRewardInventory: (
    resolutionId: string,
    replaceInstanceId: string | null,
  ) => void;
}) {
  const pendingCard = gameState.pendingCard;
  const pendingReward = pendingCard?.pendingReward ?? null;
  const isOpen =
    gameState.phase === 'AWAITING_REWARD_INVENTORY' &&
    pendingCard !== null &&
    pendingReward !== null;

  if (!isOpen || !pendingCard || !pendingReward) return null;

  const activePlayer = gameState.players[gameState.activePlayerId];
  const rewardDef = ITEMS_BY_ID[pendingReward.itemId];
  const cardDef = ALL_CARDS_BY_ID[pendingReward.sourceCardId];

  return (
    <GameModal
      open={isOpen}
      title="Envanter Dolu — Ücretsiz Eşya Ödülü"
      subtitle={`${cardDef.name} ödülünü almak için bir eşyayla değiştir veya reddet`}
      hideCloseButton
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end">
          <GameButton
            variant="cream"
            data-testid="reward-reject-btn"
            onClick={() =>
              onResolveRewardInventory(pendingReward.resolutionId, null)
            }
            className="w-full sm:w-auto"
          >
            <XCircle className="h-4 w-4 text-[#8C2B30]" />
            Ödülü Reddet (0 PP)
          </GameButton>
        </div>
      }
    >
      <div data-testid="reward-inventory-modal" className="space-y-3.5">
        {/* Predetermined Free Reward Showcase */}
        <div className="flex items-center gap-3.5 rounded-2xl border-2 border-[#B88D49] bg-[#FFF7DC] p-3.5 shadow-xs">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[#B88D49] bg-[#FFFBF2] p-0.5">
            <GameAssetImage
              target={{ kind: 'item', id: rewardDef.id }}
              alt={rewardDef.name}
              priority
              className="rounded-xl object-contain"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D3EEDB] px-2 py-0.5 text-[10px] font-extrabold text-[#245234]">
                <Gift className="h-3 w-3" />
                Ücretsiz Ödül · 0 PP
              </span>
              <span className="rounded-full bg-[#EFE3CE] px-2 py-0.5 text-[10px] font-bold text-[#6D4B2B]">
                {rewardDef.usageWindowLabel}
              </span>
            </div>
            <p className="font-display text-base font-bold text-[#3E3025]">
              {rewardDef.name}
            </p>
            <p className="text-xs text-[#5B493A]">{rewardDef.description}</p>
          </div>
        </div>

        <p className="text-xs font-bold text-[#5B493A]">
          Ücretsiz eşyayı koymak için mevcut bir eşyanı seç (ödeme alınmaz):
        </p>

        <div className="space-y-2">
          {activePlayer.inventory.map((slot, idx) => {
            if (!slot) return null;
            const slotDef = ITEMS_BY_ID[slot.itemId];
            return (
              <button
                key={slot.instanceId}
                type="button"
                data-testid={`reward-replace-slot-${idx}`}
                onClick={() =>
                  onResolveRewardInventory(
                    pendingReward.resolutionId,
                    slot.instanceId,
                  )
                }
                className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#D4BEA0] bg-[#FFFBF2] p-2.5 text-left transition-colors hover:border-[#B88D49] hover:bg-[#FDF5E4] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#F7F0E3] p-0.5">
                    <GameAssetImage
                      target={{ kind: 'item', id: slot.itemId }}
                      alt={slotDef.name}
                      priority
                      className="rounded-lg object-contain"
                    />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#3E3025]">
                      {slotDef.name}
                    </p>
                    <p className="text-xs text-[#6E5B4B]">
                      {slotDef.usageWindowLabel}
                    </p>
                  </div>
                </div>
                <span className="rounded-xl bg-[#FAE7B1] px-2.5 py-1 text-xs font-bold text-[#7A530D]">
                  Yerine Koy
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </GameModal>
  );
}
