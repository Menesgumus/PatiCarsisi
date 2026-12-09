'use client';

import type { GameState } from '@/types';
import { DiceRoller } from '../animations/DiceRoller';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameModal } from '../ui/GameModal';

export function DoubleDiceModal({
  gameState,
  onSelectDie,
}: {
  gameState: GameState;
  onSelectDie: (chosenIndex: 0 | 1) => void;
}) {
  const options = gameState.diceState.doubleDiceOptions;
  const isOpen =
    gameState.phase === 'AWAITING_DICE_CHOICE' && options !== null;

  return (
    <GameModal
      open={isOpen}
      title="Çifte Zar — Sonuç Seç"
      subtitle="İki zardan birini seçerek ilerle"
      hideCloseButton
      maxWidthClass="max-w-md"
    >
      {isOpen && options && (
        <div data-testid="double-dice-modal" className="space-y-3 py-1">
          <div className="flex items-center gap-3 rounded-2xl border border-[#E2D0B3] bg-[#F7F0E3] px-3 py-2">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#FFFBF2] p-0.5">
              <GameAssetImage
                target={{ kind: 'item', id: 'cifte-zar' }}
                alt="Çifte Zar"
                testId="double-dice-item-artwork"
                priority
                className="rounded-lg object-contain"
              />
            </div>
            <p className="text-xs font-semibold text-[#5B493A]">
              Çifte Zar aktif — iki zar sonucundan dilediğini seçerek ilerle.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {([0, 1] as const).map((idx) => {
              const val = options[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  data-testid={`double-dice-option-${idx}`}
                  onClick={() => onSelectDie(idx)}
                  className="flex flex-col items-center gap-3 rounded-2xl border-2 border-[#B88D49] bg-[#FFFBF2] p-4 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-[#FDF5E4] cursor-pointer"
                >
                  <DiceRoller value={val} isRolling={false} size="lg" />
                  <span className="font-display text-base font-bold text-[#3E3025]">
                    {val} Seç
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </GameModal>
  );
}
