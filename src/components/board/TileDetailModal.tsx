'use client';

import type { TileDefinition } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';
import { PhaseBadge } from '../ui/PhaseBadge';
import { TileTypeIcon } from './BoardTile';

export function TileDetailModal({
  tile,
  onClose,
}: {
  tile: TileDefinition | null;
  onClose: () => void;
}) {
  const cardBackId =
    tile?.type === 'CHANCE'
      ? 'chance-back'
      : tile?.type === 'REWARD'
        ? 'reward-back'
        : null;

  return (
    <GameModal
      open={tile !== null}
      onClose={onClose}
      title={tile ? `${tile.index}. Kare — ${tile.name}` : ''}
      subtitle={tile ? `Etki Özeti: ${tile.effectBadge}` : undefined}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end">
          <GameButton variant="wood" onClick={onClose}>
            Anladım
          </GameButton>
        </div>
      }
    >
      {tile && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-[#E2D0B3] bg-[#F7F0E3] p-3">
            {cardBackId ? (
              <div className="aspect-[140/168] w-16 shrink-0 overflow-hidden rounded-lg shadow-sm">
                <GameAssetImage
                  target={{ kind: 'card-back', id: cardBackId }}
                  alt={`${tile.name} kart arka yüzü`}
                />
              </div>
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4BEA0] bg-[#FFFBF2]">
                <TileTypeIcon type={tile.type} className="h-6 w-6" />
              </div>
            )}

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#3E3025]">{tile.name}</span>
                {!tile.implementedInPhase1 && <PhaseBadge />}
              </div>
              <p className="text-sm text-[#6E5B4B]">{tile.description}</p>
            </div>
          </div>

          {!tile.implementedInPhase1 && tile.placeholderNotice && (
            <p className="rounded-xl border border-[#DFD2EE] bg-[#F6F1FC] px-3 py-2 text-xs text-[#5B417C]">
              {tile.placeholderNotice}
            </p>
          )}
        </div>
      )}
    </GameModal>
  );
}
