'use client';

import { Coins, Sparkles } from 'lucide-react';
import { SPECIAL_EVENTS_BY_ID } from '@/game-data/events';
import { computeBusinessPassives } from '@/game-engine';
import type { GameState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameModal } from '../ui/GameModal';

export function SpecialEventModal({
  gameState,
  onSelectOption,
}: {
  gameState: GameState;
  onSelectOption: (optionId: 'cash' | 'reputation') => void;
}) {
  const choice = gameState.pendingChoice;
  const isOpen =
    gameState.phase === 'AWAITING_CHOICE' &&
    choice !== null &&
    choice.type === 'EVENT_CHOICE';

  if (!isOpen || !choice || !choice.eventId) return null;

  const eventDef = SPECIAL_EVENTS_BY_ID[choice.eventId];
  const activePlayer = gameState.players[gameState.activePlayerId];
  const eventCashBonus = computeBusinessPassives(
    activePlayer.business,
    activePlayer.turnsCompleted + 1,
  ).specialEventCashBonus;

  return (
    <GameModal
      open={isOpen}
      title={eventDef.name}
      subtitle="Özel Çarşı Etkinliği"
      hideCloseButton
      maxWidthClass="max-w-lg [@media(max-height:500px)_and_(orientation:landscape)]:max-w-2xl"
    >
      <div
        data-testid={`special-event-modal-${eventDef.id}`}
        className="flex flex-col gap-2.5 rounded-3xl border-2 border-[#D97834] bg-gradient-to-b from-[#FFF5EC] to-[#FFFBF2] p-3 shadow-md sm:gap-3.5 sm:p-4 [@media(max-height:500px)_and_(orientation:landscape)]:gap-2 [@media(max-height:500px)_and_(orientation:landscape)]:p-2.5"
      >
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-[#FCE0C7] px-3 py-0.5 text-xs font-extrabold text-[#8A4414]">
            Özel Etkinlik
          </span>
          <span className="text-xs font-bold text-[#8A4414]">
            Kare {eventDef.tileIndex}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 sm:gap-3.5 [@media(max-height:500px)_and_(orientation:landscape)]:grid [@media(max-height:500px)_and_(orientation:landscape)]:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] [@media(max-height:500px)_and_(orientation:landscape)]:items-center [@media(max-height:500px)_and_(orientation:landscape)]:gap-3">
          <div className="aspect-[3/2] w-full overflow-hidden rounded-2xl bg-[#FFFBF2] shadow-sm">
            <GameAssetImage
              target={{
                kind: 'event',
                id: eventDef.id,
                category: 'SPECIAL_EVENT',
              }}
              alt={eventDef.name}
              testId="special-event-artwork"
              priority
            />
          </div>

          <div className="flex flex-col gap-2.5 sm:gap-3 [@media(max-height:500px)_and_(orientation:landscape)]:gap-1.5">
            <p className="text-center text-sm leading-relaxed text-[#4A3A2D] [@media(max-height:500px)_and_(orientation:landscape)]:text-xs [@media(max-height:500px)_and_(orientation:landscape)]:leading-snug">
              {eventDef.description}
            </p>

            {eventCashBonus > 0 && (
              <div className="rounded-xl border border-[#8AB898] bg-[#EAF7EE] px-3 py-1.5 text-center text-xs font-bold text-[#245234]">
                Festival Standı Aktif: Hangi seçimi yaparsan yap ek +{eventCashBonus} PP kazanırsın!
              </div>
            )}

            <div className="grid gap-2 sm:gap-2.5 [@media(max-height:500px)_and_(orientation:landscape)]:gap-1.5">
              {choice.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`event-choice-${opt.id}`}
                  onClick={() => onSelectOption(opt.id)}
                  className="flex items-center gap-3 rounded-2xl border-2 border-[#D97834] bg-[#FFFBF2] px-3.5 py-2.5 text-left transition-all hover:bg-[#FFF2E6] cursor-pointer shadow-xs sm:px-4 sm:py-3 [@media(max-height:500px)_and_(orientation:landscape)]:px-3 [@media(max-height:500px)_and_(orientation:landscape)]:py-1.5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCE0C7] text-[#8A4414] [@media(max-height:500px)_and_(orientation:landscape)]:h-8 [@media(max-height:500px)_and_(orientation:landscape)]:w-8">
                    {opt.id === 'cash' ? (
                      <Coins className="h-5 w-5 [@media(max-height:500px)_and_(orientation:landscape)]:h-4 [@media(max-height:500px)_and_(orientation:landscape)]:w-4" />
                    ) : (
                      <Sparkles className="h-5 w-5 [@media(max-height:500px)_and_(orientation:landscape)]:h-4 [@media(max-height:500px)_and_(orientation:landscape)]:w-4" />
                    )}
                  </div>
                  <div>
                    <p className="font-display text-sm font-extrabold text-[#3E3025]">
                      {opt.label}
                    </p>
                    <p className="text-xs text-[#5B493A]">{opt.effectSummary}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </GameModal>
  );
}
