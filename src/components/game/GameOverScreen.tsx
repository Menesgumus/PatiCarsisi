'use client';

import { motion } from 'motion/react';
import { Home, Play } from 'lucide-react';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { CHARACTERS_BY_ID } from '@/game-data/characters';
import { getBusinessLevelInfo, getScoreBreakdown } from '@/game-engine';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/format';
import type { GameState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { ParchmentCard } from '../ui/ParchmentCard';

const CONFETTI_ACCENTS = [
  { left: '10%', delay: 0, color: '#E8BC61' },
  { left: '24%', delay: 0.25, color: '#51725D' },
  { left: '38%', delay: 0.1, color: '#B46E7C' },
  { left: '62%', delay: 0.2, color: '#A58BC7' },
  { left: '76%', delay: 0.05, color: '#E8BC61' },
  { left: '89%', delay: 0.3, color: '#51725D' },
] as const;

export function GameOverScreen({
  gameState,
  onNewGame,
  onMainMenu,
}: {
  gameState: GameState;
  onNewGame: () => void;
  onMainMenu: () => void;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const isDraw = gameState.winnerId === 'DRAW' || gameState.winnerId === null;
  const winnerPlayer =
    gameState.winnerId && gameState.winnerId !== 'DRAW'
      ? gameState.players[gameState.winnerId]
      : null;

  return (
    <main
      data-testid="game-over-screen"
      className="storybook-surface relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-6"
    >
      {/* Subtle reduced-motion-safe celebration sparkles */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden"
        >
          {CONFETTI_ACCENTS.map((dot, idx) => (
            <motion.span
              key={idx}
              initial={{ y: -12, opacity: 0 }}
              animate={{ y: [0, 90], opacity: [0.85, 0] }}
              transition={{
                duration: 2.6,
                delay: dot.delay,
                repeat: Infinity,
                repeatDelay: 1.4,
              }}
              className="absolute top-2 h-2.5 w-2.5 rounded-full"
              style={{ left: dot.left, backgroundColor: dot.color }}
            />
          ))}
        </div>
      )}

      <ParchmentCard className="wood-frame relative z-10 flex w-full max-w-3xl flex-col gap-5 bg-[#FFFBF2] p-5 sm:p-7">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex items-center justify-center gap-3">
            <div className="h-16 w-16 shrink-0">
              <GameAssetImage
                target={{ kind: 'icon', id: 'trophy' }}
                alt="Zafer Kupası"
                blendMultiply
                priority
              />
            </div>

            {winnerPlayer && (
              <div className="aspect-[364/302] w-20 overflow-hidden rounded-2xl border-2 border-[#B88D49] bg-[#F7F0E3] shadow-md">
                <GameAssetImage
                  target={{
                    kind: 'character-portrait',
                    id: winnerPlayer.characterId,
                  }}
                  alt={`${winnerPlayer.name} portresi`}
                  priority
                  className="object-cover"
                />
              </div>
            )}
          </div>

          <span className="rounded-full bg-[#F3E9D6] px-3.5 py-0.5 text-xs font-bold text-[#93683F]">
            Tamamlanan Raund: {gameState.round}
          </span>

          <h1
            data-testid="game-over-winner-title"
            className="font-display text-2xl font-extrabold text-[#3E3025] sm:text-3xl"
          >
            {isDraw
              ? 'Büyük Çarşıda Beraberlik!'
              : `Kazanan: ${winnerPlayer?.name ?? ''}!`}
          </h1>

          <p className="text-sm text-[#6E5B4B]">
            {isDraw
              ? 'İki esnaf da aynı toplam puana ulaşarak dostça berabere kaldı.'
              : 'Mönes & Pril mücadelesi tamamlandı. İşte final skor karşılaştırması:'}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {(['mones', 'pril'] as const).map((pid) => {
            const player = gameState.players[pid];
            const char = CHARACTERS_BY_ID[player.characterId];
            const biz = BUSINESSES_BY_ID[player.business.id];
            const score = getScoreBreakdown(player);
            const bizLevel = getBusinessLevelInfo(player.business.purchasedUpgrades.length);
            const isWinner = gameState.winnerId === pid;

            return (
              <div
                key={pid}
                data-testid={`game-over-card-${pid}`}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border-2 p-4 transition-all',
                  pid === 'mones'
                    ? 'border-[#51725D]/60 bg-[#F2F7F4]'
                    : 'border-[#B46E7C]/60 bg-[#FAF1F3]',
                  isWinner &&
                    'border-[#B88D49] ring-3 ring-[#E8BC61] shadow-lg',
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="aspect-[364/302] w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#FFFBF2] bg-[#FFFBF2] shadow-sm">
                    <GameAssetImage
                      target={{ kind: 'character-portrait', id: player.characterId }}
                      alt={char.name}
                      priority
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-[#3E3025]">
                        {player.name}
                      </h2>
                      {isWinner && (
                        <span className="rounded-full bg-[#B88D49] px-2.5 py-0.5 text-[10px] font-bold text-[#FFFBF2]">
                          Kazanan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6E5B4B]">
                      {char.name} · {biz.name}
                    </p>
                  </div>
                </div>

                <dl className="space-y-1.5 rounded-xl border border-[#E5D4B7] bg-[#FFFBF2] p-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#6E5B4B]">Kalan Para</dt>
                    <dd className="font-bold text-[#3E3025]">
                      {formatCurrency(score.cash)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6E5B4B]">İtibar Puanı</dt>
                    <dd className="font-bold text-[#3E3025]">
                      {score.reputation} ({score.reputationScore} puan)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6E5B4B]">İşletme Seviyesi</dt>
                    <dd className="font-bold text-[#3E3025]">
                      Seviye {bizLevel.level} · {bizLevel.currentUpgrades}/24
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6E5B4B]">Toplam Yatırım</dt>
                    <dd className="font-bold text-[#3E3025]">
                      {formatCurrency(score.totalUpgradeInvestment)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6E5B4B]">İşletme Değeri (%60)</dt>
                    <dd className="font-bold text-[#3E3025]">
                      {score.businessValue} puan
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E5D4B7] pt-1.5 text-sm">
                    <dt className="font-display font-bold text-[#3E3025]">Toplam Skor</dt>
                    <dd
                      data-testid={`game-over-total-${pid}`}
                      className="font-extrabold text-[#93683F]"
                    >
                      {score.totalScore}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#E5D4B7] pt-3">
          <GameButton
            variant="gold"
            size="lg"
            onClick={onNewGame}
            data-testid="game-over-new-game"
          >
            <Play className="h-4 w-4" />
            Yeni Oyun
          </GameButton>

          <GameButton
            variant="cream"
            size="lg"
            onClick={onMainMenu}
            data-testid="game-over-main-menu"
          >
            <Home className="h-4 w-4 text-[#93683F]" />
            Ana Menü
          </GameButton>
        </div>
      </ParchmentCard>
    </main>
  );
}
