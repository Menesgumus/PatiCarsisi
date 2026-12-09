'use client';

import type { TileOutcome } from '@/types';
import { TileTypeIcon } from '../board/BoardTile';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';
import { PhaseBadge } from '../ui/PhaseBadge';

export function TileOutcomeCard({
  outcome,
  onConfirm,
}: {
  outcome: TileOutcome | null;
  onConfirm: () => void;
}) {
  const isFlowerFestival = outcome?.tileIndex === 9 && outcome?.tileType === 'EVENT';
  const cardBackId =
    outcome?.tileType === 'CHANCE'
      ? 'chance-back'
      : outcome?.tileType === 'REWARD'
        ? 'reward-back'
        : null;

  return (
    <GameModal
      open={outcome !== null}
      title={outcome ? `${outcome.tileName}` : 'Kare Sonucu'}
      subtitle={
        isFlowerFestival
          ? 'Özel Çarşı Etkinliği'
          : outcome?.isPhase2Placeholder
            ? 'Geçici Kare Önizlemesi'
            : 'Kare Etkisi Uygulandı'
      }
      hideCloseButton
      maxWidthClass={
        isFlowerFestival
          ? 'max-w-lg [@media(max-height:500px)_and_(orientation:landscape)]:max-w-2xl'
          : 'max-w-md'
      }
      footer={
        <div className="flex justify-end">
          <GameButton
            variant="gold"
            onClick={onConfirm}
            data-testid="confirm-tile-outcome"
          >
            Devam Et
          </GameButton>
        </div>
      }
    >
      {outcome && isFlowerFestival ? (
        <div
          data-testid="special-event-flower-festival"
          className="flex flex-col gap-2.5 rounded-3xl border-2 border-[#D97834] bg-gradient-to-b from-[#FFF5EC] to-[#FFFBF2] p-3 shadow-sm sm:gap-3 sm:p-4 [@media(max-height:500px)_and_(orientation:landscape)]:gap-2 [@media(max-height:500px)_and_(orientation:landscape)]:p-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-[#FCE0C7] px-3 py-0.5 text-xs font-extrabold text-[#8A4414]">
              Özel Etkinlik
            </span>
            <span className="text-xs font-bold text-[#8A4414]">Kare 9</span>
          </div>
          <div className="flex flex-col gap-2.5 sm:gap-3 [@media(max-height:500px)_and_(orientation:landscape)]:grid [@media(max-height:500px)_and_(orientation:landscape)]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] [@media(max-height:500px)_and_(orientation:landscape)]:items-center [@media(max-height:500px)_and_(orientation:landscape)]:gap-3">
            <div className="aspect-[3/2] w-full overflow-hidden rounded-2xl bg-[#FFFBF2] shadow-sm">
              <GameAssetImage
                target={{
                  kind: 'event',
                  id: 'flower-festival',
                  category: 'SPECIAL_EVENT',
                }}
                alt="Çiçek Festivali"
                testId="flower-festival-artwork"
                priority
              />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-center text-sm font-bold text-[#3E3025]">
                {outcome.summary}
              </p>
              {outcome.startPassBonusAwarded > 0 && (
                <p className="text-center text-xs font-semibold text-[#51725D]">
                  Başlangıç geçiş bonusu: +{outcome.startPassBonusAwarded} PP eklendi.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        outcome && (
        <div className="space-y-3">
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5D4B7] bg-[#F7F0E3] p-3.5">
            {cardBackId ? (
              <div className="aspect-[140/168] w-16 shrink-0 overflow-hidden rounded-lg shadow-sm">
                <GameAssetImage
                  target={{ kind: 'card-back', id: cardBackId }}
                  alt={`${outcome.tileName} kartı`}
                />
              </div>
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4BEA0] bg-[#FFFBF2]">
                <TileTypeIcon type={outcome.tileType} className="h-6 w-6" />
              </div>
            )}

            <div className="space-y-1.5">
              {outcome.isPhase2Placeholder && <PhaseBadge />}
              <p className="text-sm font-semibold text-[#3E3025]">
                {outcome.summary}
              </p>
              {outcome.startPassBonusAwarded > 0 && outcome.tileType !== 'START' && (
                <p className="text-xs font-semibold text-[#51725D]">
                  Başlangıç geçiş bonusu: +{outcome.startPassBonusAwarded} PP eklendi.
                </p>
              )}
            </div>
          </div>
        </div>
        )
      )}
    </GameModal>
  );
}
