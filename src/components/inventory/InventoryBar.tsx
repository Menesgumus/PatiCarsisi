'use client';

import { ITEMS_BY_ID } from '@/game-data/items';
import { evaluateItemUsability } from '@/game-engine';
import { cn } from '@/lib/cn';
import type { GameState, InventoryItemInstance } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';

export function InventoryBar({
  gameState,
  onSelectItem,
  compact = false,
}: {
  gameState: GameState;
  onSelectItem: (item: InventoryItemInstance) => void;
  compact?: boolean;
}) {
  const activePlayer = gameState.players[gameState.activePlayerId];

  return (
    <div
      data-testid="inventory-bar"
      className="flex items-center gap-1.5 sm:gap-2"
      aria-label="Envanter Yuvaları"
    >
      {activePlayer.inventory.map((slot, idx) => {
        const def = slot ? ITEMS_BY_ID[slot.itemId] : null;
        const usability = slot
          ? evaluateItemUsability(gameState, activePlayer.id, slot)
          : null;

        return (
          <button
            key={slot?.instanceId ?? `empty-${idx}`}
            type="button"
            disabled={!slot}
            onClick={() => slot && onSelectItem(slot)}
            data-testid={`inventory-slot-${idx}`}
            title={
              def
                ? `${def.name}${usability?.usable ? ' (Kullanılabilir)' : ''}`
                : `Boş Yuva ${idx + 1}`
            }
            aria-label={def ? def.name : `Boş Envanter Yuvası ${idx + 1}`}
            className={cn(
              'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border transition-all',
              compact ? 'h-11 w-11' : 'h-12 w-12 sm:h-14 sm:w-14',
              slot
                ? usability?.usable
                  ? 'border-2 border-[#B88D49] bg-[#FFFBF2] ring-2 ring-[#E8BC61]/55 hover:bg-[#F7ECD6] cursor-pointer shadow-sm p-0.5'
                  : 'border-[#CBB692] bg-[#FAF3E6] opacity-75 hover:opacity-95 cursor-pointer p-0.5'
                : 'border-dashed border-[#CCB693] bg-[#F4EAD8]/75 cursor-default',
            )}
          >
            {slot ? (
              <>
                <GameAssetImage
                  target={{ kind: 'item', id: slot.itemId }}
                  alt={def?.name ?? slot.itemId}
                  priority
                  className="rounded-lg object-contain"
                />
                {usability?.usable && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[#3D7A52] ring-1 ring-[#FFFBF2]"
                  />
                )}
              </>
            ) : (
              <span className="text-[10px] font-semibold text-[#8E795F]">Boş</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
