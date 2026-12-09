'use client';

import { ITEMS_BY_ID } from '@/game-data/items';
import type { InventoryItemInstance, ItemId } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function FullInventoryReplaceModal({
  open,
  newItemId,
  finalPrice,
  inventory,
  onSelectReplace,
  onCancel,
}: {
  open: boolean;
  newItemId: ItemId | null;
  finalPrice: number;
  inventory: (InventoryItemInstance | null)[];
  onSelectReplace: (replaceInstanceId: string) => void;
  onCancel: () => void;
}) {
  const newDef = newItemId ? ITEMS_BY_ID[newItemId] : null;

  return (
    <GameModal
      open={open && newDef !== null}
      onClose={onCancel}
      title="Envanter Dolu — Yerine Koy"
      subtitle={
        newDef
          ? `${newDef.name} (${finalPrice} PP) için değiştirilecek eşyayı seç veya vazgeç`
          : undefined
      }
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end">
          <GameButton
            variant="cream"
            data-testid="cancel-replace-btn"
            onClick={onCancel}
          >
            Satın Almaktan Vazgeç
          </GameButton>
        </div>
      }
    >
      {newDef && (
        <div data-testid="full-inventory-replace-modal" className="space-y-2.5">
          <div className="flex items-center gap-3 rounded-2xl border border-[#DFCDAE] bg-[#F7F0E3] p-2.5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#B88D49] bg-[#FFFBF2] p-0.5">
              <GameAssetImage
                target={{ kind: 'item', id: newDef.id }}
                alt={newDef.name}
                testId="replace-incoming-item-artwork"
                priority
                className="rounded-lg object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#7C5920]">
                Alınacak Yeni Eşya ({finalPrice} PP)
              </p>
              <p className="font-display truncate text-sm font-bold text-[#3E3025]">
                {newDef.name}
              </p>
            </div>
          </div>

          {inventory.map((slot, idx) => {
            if (!slot) return null;
            const slotDef = ITEMS_BY_ID[slot.itemId];
            return (
              <button
                key={slot.instanceId}
                type="button"
                data-testid={`replace-slot-${idx}`}
                onClick={() => onSelectReplace(slot.instanceId)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#D4BEA0] bg-[#FFFBF2] p-3 text-left transition-colors hover:border-[#B88D49] hover:bg-[#FDF5E4] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#F7F0E3] p-0.5">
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
                    <p className="text-xs text-[#6E5B4B]">{slotDef.usageWindowLabel}</p>
                  </div>
                </div>
                <span className="rounded-xl bg-[#EFE3CE] px-2.5 py-1 text-xs font-bold text-[#6D4B2B]">
                  Değiştir
                </span>
              </button>
            );
          })}
        </div>
      )}
    </GameModal>
  );
}
