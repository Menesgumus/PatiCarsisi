'use client';

import { BookOpen, Flag, History, Home, Settings } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatRoundLabel } from '@/lib/format';
import type { GameState } from '@/types';
import { GameButton } from '../ui/GameButton';
import { PawCrestIcon } from '../ui/StorybookIcons';

export function GameTopBar({
  gameState,
  onOpenHistory,
  onOpenHowToPlay,
  onOpenSettings,
  onReturnMenu,
  onRequestEndlessFinish,
  compact = false,
}: {
  gameState: GameState;
  onOpenHistory: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onReturnMenu: () => void;
  onRequestEndlessFinish: () => void;
  compact?: boolean;
}) {
  const activePlayer = gameState.players[gameState.activePlayerId];
  const isMones = activePlayer.id === 'mones';
  const canRequestEndless =
    gameState.mode === 'endless' &&
    gameState.endlessFinishRequestedBy === null &&
    (gameState.phase === 'PRE_ROLL' || gameState.phase === 'SHOPPING');

  return (
    <header
      className={cn(
        'flex w-full shrink-0 items-center justify-between gap-1.5 border-b border-[#DEC9A8] bg-[#FFFBF2]/95 px-2 sm:gap-2 sm:px-4',
        compact ? 'h-11' : 'h-12 sm:h-14',
      )}
    >
      {/* Left: Brand logo */}
      <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
        <PawCrestIcon className={compact ? 'h-6 w-6 shrink-0' : 'h-7 w-7 shrink-0 sm:h-8 sm:w-8'} />
        <span className="font-display hidden truncate text-base font-bold text-[#3E3025] md:inline">
          Pati Çarşısı
        </span>
      </div>

      {/* Center: Active player & Round counter */}
      <div className="flex min-w-0 items-center gap-1 sm:gap-2.5">
        <span
          data-testid="topbar-active-player-pill"
          className={cn(
            'max-w-[128px] shrink-0 truncate rounded-full px-2.5 py-0.5 text-xs font-bold text-[#FFFBF2] sm:max-w-none sm:px-3',
            isMones ? 'bg-[#51725D]' : 'bg-[#B46E7C]',
          )}
        >
          {activePlayer.name}
        </span>
        <span
          data-testid="round-counter"
          className="whitespace-nowrap rounded-full border border-[#DEC9A8] bg-[#F7F0E3] px-2 py-0.5 text-[11px] font-bold text-[#3E3025] sm:px-2.5 sm:text-xs"
        >
          <span className="min-[400px]:hidden">
            {gameState.maxRounds !== null
              ? `R ${gameState.round}/${gameState.maxRounds}`
              : `R ${gameState.round}`}
          </span>
          <span className="hidden min-[400px]:inline">
            {formatRoundLabel(gameState.round, gameState.maxRounds)}
          </span>
        </span>
        {gameState.endlessFinishRequestedBy !== null && (
          <span className="hidden rounded-full border border-[#E8BC61] bg-[#FFF6DF] px-2.5 py-0.5 text-[11px] font-bold text-[#7C5920] sm:inline-block">
            Son Raund
          </span>
        )}
      </div>

      {/* Right: Utility buttons */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        {gameState.mode === 'endless' && gameState.endlessFinishRequestedBy === null && (
          <GameButton
            variant="gold"
            size="sm"
            disabled={!canRequestEndless}
            onClick={onRequestEndlessFinish}
            data-testid="endless-finish-btn"
            title="Eşit tur sayısıyla oyunu bitir"
            className="min-h-[36px] px-2 sm:min-h-[40px] sm:px-2.5"
          >
            <Flag className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Oyunu Bitir</span>
          </GameButton>
        )}

        <GameButton
          variant="cream"
          size="sm"
          onClick={onOpenHistory}
          data-testid="open-history-btn"
          aria-label="Oyun Geçmişi"
          title="Oyun Geçmişi"
          className="h-9 w-9 min-h-[36px] px-0 sm:h-auto sm:w-auto sm:min-h-[40px] sm:px-2.5"
        >
          <History className="h-4 w-4 text-[#93683F]" />
        </GameButton>

        <GameButton
          variant="cream"
          size="sm"
          onClick={onOpenHowToPlay}
          aria-label="Nasıl Oynanır?"
          className="h-9 w-9 min-h-[36px] px-0 sm:h-auto sm:w-auto sm:min-h-[40px] sm:px-2.5"
        >
          <BookOpen className="h-4 w-4 text-[#93683F]" />
        </GameButton>

        <GameButton
          variant="cream"
          size="sm"
          onClick={onOpenSettings}
          aria-label="Ayarlar"
          className="h-9 w-9 min-h-[36px] px-0 sm:h-auto sm:w-auto sm:min-h-[40px] sm:px-2.5"
        >
          <Settings className="h-4 w-4 text-[#93683F]" />
        </GameButton>

        <GameButton
          variant="cream"
          size="sm"
          onClick={onReturnMenu}
          aria-label="Ana Menü"
          className="h-9 w-9 min-h-[36px] px-0 sm:h-auto sm:w-auto sm:min-h-[40px] sm:px-2.5"
        >
          <Home className="h-4 w-4 text-[#93683F]" />
        </GameButton>
      </div>
    </header>
  );
}
