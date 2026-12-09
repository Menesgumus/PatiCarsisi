'use client';

import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import type { PlayerId } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';

export function PlayerToken({
  playerId,
  playerName,
  isActive,
  sharedTile,
}: {
  playerId: PlayerId;
  playerName: string;
  isActive: boolean;
  sharedTile: boolean;
}) {
  const reducedMotion = useEffectiveReducedMotion();

  const offsetClass = sharedTile
    ? playerId === 'mones'
      ? '-translate-x-[36%] -translate-y-[18%]'
      : 'translate-x-[36%] translate-y-[12%]'
    : '';

  return (
    <div
      data-testid={`player-token-${playerId}`}
      title={`${playerName} piyonu`}
      className={cn(
        'pointer-events-none relative flex items-center justify-center rounded-full border-2 bg-[#FFFDF9]/95 p-0.5 shadow-md',
        sharedTile
          ? 'h-4 w-4 sm:h-5.5 sm:w-5.5 md:h-6 md:w-6'
          : 'h-5 w-5 sm:h-7 sm:w-7 md:h-8 md:w-8',
        !reducedMotion && 'transition-transform duration-200',
        playerId === 'mones' ? 'border-[#51725D]' : 'border-[#B46E7C]',
        offsetClass,
        isActive
          ? 'z-20 ring-2 ring-[#E8BC61] ring-offset-1 ring-offset-[#FFFBF2]'
          : 'z-10 opacity-90',
      )}
    >
      <GameAssetImage
        target={{ kind: 'token', id: playerId }}
        alt={`${playerName} piyonu`}
        priority
        className="h-full w-full rounded-full object-contain"
      />
    </div>
  );
}
