'use client';

import { motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';
import { CHARACTERS_BY_ID } from '@/game-data/characters';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatLocativeName, formatRoundLabel } from '@/lib/format';
import type { GameState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { ParchmentCard } from '../ui/ParchmentCard';

export function TurnHandoverOverlay({
  gameState,
  onReady,
}: {
  gameState: GameState;
  onReady: () => void;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const player = gameState.players[gameState.activePlayerId];
  const character = CHARACTERS_BY_ID[player.characterId];
  const isMones = player.id === 'mones';

  return (
    <main
      data-testid="turn-handover-overlay"
      className={cn(
        'relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-6',
        isMones
          ? 'bg-[radial-gradient(circle_at_top,#6B9479_0%,#4B6B56_58%,#364F3F_100%)]'
          : 'bg-[radial-gradient(circle_at_top,#CA8996_0%,#A86371_58%,#864855_100%)]',
      )}
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.25, ease: 'easeOut' }}
        className="w-full max-w-md"
      >
        <ParchmentCard className="wood-frame flex w-full flex-col items-center gap-5 bg-[#FFFBF2] px-6 py-7 text-center sm:px-8 sm:py-8">
          <span className="rounded-full border border-[#DEC9A8] bg-[#F7F0E3] px-3.5 py-1 text-xs font-bold text-[#6E5B4B]">
            {formatRoundLabel(gameState.round, gameState.maxRounds)}
          </span>

          {gameState.roundSupport.supportedPlayerId !== null &&
            gameState.roundSupport.lastSupportEvaluatedRound === gameState.round && (
              <div
                data-testid="round-support-banner"
                className="w-full rounded-2xl border border-[#8AB898] bg-[#EAF7EE] px-3.5 py-2 text-xs font-semibold text-[#245234]"
              >
                Çarşı Desteği —{' '}
                {gameState.players[gameState.roundSupport.supportedPlayerId].name} yeni raund başında +
                {gameState.roundSupport.supportAmount} PP kazandı.
              </div>
            )}

          <div
            className={cn(
              'aspect-[364/302] w-36 overflow-hidden rounded-3xl border-4 bg-[#F7F0E3] shadow-md sm:w-40',
              isMones ? 'border-[#51725D]' : 'border-[#B46E7C]',
            )}
          >
            <GameAssetImage
              target={{ kind: 'character-portrait', id: player.characterId }}
              alt={`${character.name} portresi`}
              priority
              className="object-cover"
            />
          </div>

          <div className="space-y-1.5">
            <h1
              data-testid="handover-title"
              className="font-display text-3xl font-extrabold text-[#3E3025] sm:text-4xl"
            >
              Sıra {formatLocativeName(player.name)}!
            </h1>
            <p className="text-sm text-[#6E5B4B]">
              Cihazı {player.name} oyuncusuna verin. Hazır olduğunuzda kendi gizli
              paneliniz açılacaktır.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3.5 py-2 text-xs text-[#5B493A]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#51725D]" />
            <span>Önceki oyuncunun envanter ve işletme detayları gizlidir.</span>
          </div>

          <GameButton
            variant={isMones ? 'mones' : 'pril'}
            size="lg"
            onClick={onReady}
            data-testid="handover-ready-btn"
            className="w-full py-3.5 text-base shadow-md"
          >
            Hazırım
          </GameButton>
        </ParchmentCard>
      </motion.div>
    </main>
  );
}
