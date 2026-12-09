'use client';

import { Dices, RefreshCw } from 'lucide-react';
import { CHARACTERS_BY_ID } from '@/game-data/characters';
import { cn } from '@/lib/cn';
import type { GameState, PlayerId } from '@/types';
import { DiceRoller } from '../animations/DiceRoller';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { ParchmentCard } from '../ui/ParchmentCard';

export function StartingRollScreen({
  gameState,
  diceFace,
  isRollingVisual,
  onRollStartingDice,
  onRetryStartingRoll,
  onConfirmWinner,
}: {
  gameState: GameState;
  diceFace: number | null;
  isRollingVisual: boolean;
  onRollStartingDice: (actorId: PlayerId) => void;
  onRetryStartingRoll: (actorId: PlayerId) => void;
  onConfirmWinner: () => void;
}) {
  const { startingRoll, players } = gameState;
  const activeRoller = startingRoll.activeRoller;
  const canRoll =
    !startingRoll.isAnimatingRoll &&
    !startingRoll.isTie &&
    startingRoll.winnerId === null &&
    startingRoll.rolls[activeRoller] === null;

  return (
    <main
      data-testid="starting-roll-screen"
      className="storybook-surface flex min-h-[100dvh] w-full flex-col items-center justify-center px-3 py-5 sm:px-6"
    >
      <ParchmentCard className="wood-frame flex w-full max-w-2xl flex-col gap-5 bg-[#FFFBF2] p-5 sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div className="h-14 w-20">
            <GameAssetImage
              target={{ kind: 'icon', id: 'dice-pair' }}
              alt="Başlangıç Zarları"
              blendMultiply
              priority
            />
          </div>
          <span className="mt-1 inline-block rounded-full bg-[#F3E9D6] px-3 py-0.5 text-xs font-bold text-[#93683F]">
            Deneme #{startingRoll.attempt}
          </span>
          <h1 className="font-display mt-1.5 text-2xl font-bold text-[#3E3025] sm:text-3xl">
            Başlangıç Zarı
          </h1>
          <p className="mt-1 text-sm text-[#6E5B4B]">
            Büyük atan oyuncu oyuna başlar ve tüm maç boyunca raundun ilk oyuncusu
            kalır.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {(['mones', 'pril'] as const).map((pid) => {
            const player = players[pid];
            const char = CHARACTERS_BY_ID[player.characterId];
            const rollValue = startingRoll.rolls[pid];
            const isCurrentRoller =
              activeRoller === pid &&
              startingRoll.winnerId === null &&
              !startingRoll.isTie;
            const isWinner = startingRoll.winnerId === pid;
            const isThisAnimating =
              startingRoll.isAnimatingRoll && activeRoller === pid;

            return (
              <div
                key={pid}
                className={cn(
                  'flex flex-col items-center gap-3 rounded-2xl border-2 p-4 text-center transition-all',
                  pid === 'mones'
                    ? 'border-[#51725D]/45 bg-[#F2F7F4]'
                    : 'border-[#B46E7C]/45 bg-[#FAF1F3]',
                  isCurrentRoller &&
                    'border-[#B88D49] ring-2 ring-[#E8BC61] shadow-md',
                  isWinner &&
                    'border-[#B88D49] ring-3 ring-[#E8BC61] shadow-lg',
                )}
              >
                <div className="aspect-[364/302] w-32 overflow-hidden rounded-2xl border-2 border-[#FFFBF2] bg-[#FFFBF2] shadow-sm sm:w-36">
                  <GameAssetImage
                    target={{ kind: 'character-portrait', id: player.characterId }}
                    alt={`${char.name} portresi`}
                    priority
                    className="object-cover"
                  />
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-[#3E3025]">
                    {player.name}
                  </h2>
                  <p className="text-xs font-medium text-[#6E5B4B]">{char.name}</p>
                </div>

                <div className="flex min-h-[84px] items-center justify-center">
                  {isThisAnimating ? (
                    <DiceRoller
                      value={diceFace}
                      isRolling={isRollingVisual}
                      size="lg"
                      accentColor={pid === 'mones' ? '#51725D' : '#B46E7C'}
                    />
                  ) : rollValue !== null ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <DiceRoller
                        value={rollValue}
                        isRolling={false}
                        size="lg"
                        accentColor={pid === 'mones' ? '#51725D' : '#B46E7C'}
                      />
                      <span className="text-xs font-extrabold text-[#3E3025]">
                        Sonuç: {rollValue}
                      </span>
                    </div>
                  ) : (
                    <span className="rounded-xl border border-dashed border-[#CCB693] bg-[#FFFBF2]/70 px-4 py-3 text-xs font-semibold text-[#7B6754]">
                      {isCurrentRoller ? 'Zar sırası sizde' : 'Sıra bekleniyor'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Area */}
        <div className="flex flex-col items-center gap-3 border-t border-[#E5D4B7] pt-4 text-center">
          {canRoll && (
            <GameButton
              variant={activeRoller === 'mones' ? 'mones' : 'pril'}
              size="lg"
              onClick={() => onRollStartingDice(activeRoller)}
              data-testid="starting-roll-btn"
              className="min-w-[230px]"
            >
              <Dices className="h-5 w-5" />
              {players[activeRoller].name} Zar Atsın
            </GameButton>
          )}

          {startingRoll.isAnimatingRoll && (
            <p className="text-sm font-semibold text-[#6E5B4B]">
              {players[activeRoller].name} zar atıyor...
            </p>
          )}

          {startingRoll.isTie && (
            <div className="flex flex-col items-center gap-2.5">
              <p className="rounded-xl border border-[#E8BC61] bg-[#FFF8E6] px-4 py-2 text-sm font-bold text-[#7C5920]">
                Eşitlik! İki oyuncu da {startingRoll.rolls.mones} attı. Tekrar zar
                atılacak.
              </p>
              <GameButton
                variant="gold"
                size="lg"
                onClick={() => onRetryStartingRoll(activeRoller)}
                data-testid="starting-roll-retry"
              >
                <RefreshCw className="h-4 w-4" />
                Tekrar Zar At
              </GameButton>
            </div>
          )}

          {startingRoll.winnerId !== null && (
            <div className="flex flex-col items-center gap-3">
              <p
                data-testid="starting-roll-winner-text"
                className="rounded-xl border border-[#B88D49] bg-[#FDF5E4] px-4 py-2 text-base font-bold text-[#3E3025]"
              >
                Başlangıç zarını {players[startingRoll.winnerId].name} kazandı! İlk
                sıra onda başlıyor.
              </p>
              <GameButton
                variant="gold"
                size="lg"
                onClick={onConfirmWinner}
                data-testid="starting-roll-confirm"
              >
                Oyuna Başla
              </GameButton>
            </div>
          )}
        </div>
      </ParchmentCard>
    </main>
  );
}
