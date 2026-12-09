'use client';

import {
  Award,
  Coins,
  Coffee,
  Flag,
  Gift,
  Receipt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import type { BoardCoordinate, TileDefinition, TileType } from '@/types';

const TILE_THEME: Record<
  TileType,
  { band: string; bg: string; border: string; badgeBg: string; badgeText: string }
> = {
  START: {
    band: 'bg-[#B88D49]',
    bg: 'bg-[#FFF5D6]',
    border: 'border-[#C9A35B]',
    badgeBg: 'bg-[#F3E1AF]',
    badgeText: 'text-[#6E4D16]',
  },
  INCOME: {
    band: 'bg-[#3D7A52]',
    bg: 'bg-[#EAF7EE]',
    border: 'border-[#8AB898]',
    badgeBg: 'bg-[#D3EEDB]',
    badgeText: 'text-[#245234]',
  },
  CHANCE: {
    band: 'bg-[#865BB8]',
    bg: 'bg-[#F4EDFC]',
    border: 'border-[#BBA1DC]',
    badgeBg: 'bg-[#E6D9F8]',
    badgeText: 'text-[#54327D]',
  },
  REWARD: {
    band: 'bg-[#D49A28]',
    bg: 'bg-[#FFF7DC]',
    border: 'border-[#DFB657]',
    badgeBg: 'bg-[#FAE7B1]',
    badgeText: 'text-[#7A530D]',
  },
  EXPENSE: {
    band: 'bg-[#C9555A]',
    bg: 'bg-[#FDEEEE]',
    border: 'border-[#DFA0A3]',
    badgeBg: 'bg-[#FAD7D8]',
    badgeText: 'text-[#8C2B30]',
  },
  MARKET: {
    band: 'bg-[#D97834]',
    bg: 'bg-[#FFF2E6]',
    border: 'border-[#E3AE82]',
    badgeBg: 'bg-[#FCE0C7]',
    badgeText: 'text-[#8A4414]',
  },
  INVESTMENT: {
    band: 'bg-[#2F849A]',
    bg: 'bg-[#EAF6F9]',
    border: 'border-[#8EC0CE]',
    badgeBg: 'bg-[#D2ECF3]',
    badgeText: 'text-[#1C5868]',
  },
  EVENT: {
    band: 'bg-[#9E82C9]',
    bg: 'bg-[#F4F0FA]',
    border: 'border-[#C5B3DF]',
    badgeBg: 'bg-[#E7DFF5]',
    badgeText: 'text-[#5A4280]',
  },
  REST: {
    band: 'bg-[#6A8E62]',
    bg: 'bg-[#F3F6EA]',
    border: 'border-[#A9C0A2]',
    badgeBg: 'bg-[#E1EBD8]',
    badgeText: 'text-[#3B5934]',
  },
};

export function TileTypeIcon({
  type,
  className = 'h-3.5 w-3.5 sm:h-4 sm:w-4',
}: {
  type: TileType;
  className?: string;
}) {
  switch (type) {
    case 'START':
      return <Flag className={cn(className, 'text-[#8B6321]')} />;
    case 'INCOME':
      return <Coins className={cn(className, 'text-[#3D7A52]')} />;
    case 'EXPENSE':
      return <Receipt className={cn(className, 'text-[#C9555A]')} />;
    case 'CHANCE':
      return <Sparkles className={cn(className, 'text-[#7A4EB0]')} />;
    case 'REWARD':
      return <Gift className={cn(className, 'text-[#C28416]')} />;
    case 'MARKET':
      return <ShoppingBag className={cn(className, 'text-[#C86420]')} />;
    case 'INVESTMENT':
      return <TrendingUp className={cn(className, 'text-[#28768A]')} />;
    case 'EVENT':
      return <Award className={cn(className, 'text-[#7E60B0]')} />;
    case 'REST':
      return <Coffee className={cn(className, 'text-[#4F7347]')} />;
  }
}

export function BoardTile({
  tile,
  coord,
  isLastLanded,
  onSelect,
  children,
}: {
  tile: TileDefinition;
  coord: BoardCoordinate;
  isLastLanded: boolean;
  onSelect: (tile: TileDefinition) => void;
  children?: React.ReactNode;
}) {
  const theme = TILE_THEME[tile.type];

  return (
    <button
      type="button"
      onClick={() => onSelect(tile)}
      data-testid={`board-tile-${tile.index}`}
      data-tile-row={coord.row}
      data-tile-col={coord.col}
      style={{ gridRow: coord.row, gridColumn: coord.col }}
      aria-label={`${tile.index}. kare: ${tile.name} (${tile.effectBadge})`}
      className={cn(
        'relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-lg border border-b-2 text-center shadow-xs transition-shadow cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#B88D49]',
        theme.bg,
        theme.border,
        isLastLanded &&
          'border-[#B88D49] ring-2 ring-[#E8BC61] ring-offset-1 ring-offset-[#DEC8A4] shadow-md',
      )}
    >
      <span className={cn('h-1 w-full shrink-0 sm:h-1.5', theme.band)} />

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5">
        <TileTypeIcon type={tile.type} className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4" />
        <span className="hidden max-w-full truncate text-[9px] font-bold leading-none text-[#3E3025] sm:block md:text-[10px]">
          {tile.shortLabel}
        </span>
      </div>

      <span
        className={cn(
          'mb-0.5 max-w-[92%] truncate rounded px-1 py-[1px] text-[8px] font-extrabold leading-tight sm:text-[9px]',
          theme.badgeBg,
          theme.badgeText,
        )}
      >
        {tile.type === 'INVESTMENT' ? (
          <>
            <span className="sm:hidden">İnd. -4</span>
            <span className="hidden sm:inline">{tile.effectBadge}</span>
          </>
        ) : (
          tile.effectBadge
        )}
      </span>

      {/* Pawns sit in the upper-middle area so bottom value pills stay legible */}
      <div className="pointer-events-none absolute inset-x-0 top-1 bottom-3.5 flex items-center justify-center">
        {children}
      </div>
    </button>
  );
}
