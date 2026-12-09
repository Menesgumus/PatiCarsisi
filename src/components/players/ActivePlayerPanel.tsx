'use client';

import { Sparkles, Store, Trophy } from 'lucide-react';
import { CHARACTERS_BY_ID } from '@/game-data/characters';
import { getScoreBreakdown } from '@/game-engine';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/format';
import type { PlayerState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { ParchmentCard } from '../ui/ParchmentCard';

export function ActivePlayerPanel({
  player,
  className,
}: {
  player: PlayerState;
  className?: string;
}) {
  const character = CHARACTERS_BY_ID[player.characterId];
  const score = getScoreBreakdown(player);
  const isMones = player.id === 'mones';

  return (
    <ParchmentCard
      data-testid="active-player-panel"
      className={cn(
        'flex flex-col gap-3 p-3.5',
        isMones
          ? 'border-[#51725D] bg-gradient-to-b from-[#F4F9F5] to-[#FFFBF2]'
          : 'border-[#B46E7C] bg-gradient-to-b from-[#FCF3F5] to-[#FFFBF2]',
        className,
      )}
    >
      {/* Large Character Portrait */}
      <div className="flex flex-col items-center text-center">
        <div
          className={cn(
            'aspect-[364/302] w-full max-w-[180px] overflow-hidden rounded-2xl border-2 bg-[#F7F0E3] shadow-sm',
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

        <div className="mt-2 flex items-center gap-2">
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[11px] font-bold text-[#FFFBF2]',
              isMones ? 'bg-[#51725D]' : 'bg-[#B46E7C]',
            )}
          >
            Aktif Oyuncu
          </span>
          <span className="text-xs font-semibold text-[#6E5B4B]">
            {character.name}
          </span>
        </div>

        <h3 className="font-display mt-0.5 truncate text-xl font-bold text-[#3E3025]">
          {player.name}
        </h3>
      </div>

      {/* Prominent Cash & Stats (minimal nested boxes) */}
      <div className="divide-y divide-[#E7D8BE] rounded-2xl border border-[#E2D0B3] bg-[#FFFBF2] px-3 py-1">
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2">
            <div className="h-7 w-10 shrink-0">
              <GameAssetImage
                target={{ kind: 'icon', id: 'coins' }}
                alt="Pati Parası"
                blendMultiply
                priority
              />
            </div>
            <span className="text-xs font-bold text-[#5B493A]">Pati Parası</span>
          </div>
          <span
            data-testid="active-player-cash"
            className="text-lg font-extrabold text-[#3E3025]"
          >
            {formatCurrency(player.cash)}
          </span>
        </div>

        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#5B493A]">
            <Sparkles className="h-4 w-4 text-[#865BB8]" />
            <span>İtibar</span>
          </div>
          <span
            data-testid="active-player-reputation"
            className="text-lg font-extrabold text-[#3E3025]"
          >
            {player.reputation}
          </span>
        </div>

        <div className="flex items-center justify-between py-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#6E5B4B]">
            <Trophy className="h-4 w-4 text-[#B88D49]" />
            <span>Toplam Skor</span>
          </div>
          <span
            data-testid="active-player-score"
            className="text-sm font-extrabold text-[#3E3025]"
          >
            {score.totalScore}
          </span>
        </div>

        <div className="flex items-center justify-between py-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#6E5B4B]">
            <Store className="h-4 w-4 text-[#93683F]" />
            <span>İşletme Seviyesi</span>
          </div>
          <span className="text-sm font-extrabold text-[#3E3025]">
            Seviye {player.business.level}
          </span>
        </div>
      </div>
    </ParchmentCard>
  );
}
