'use client';

import { BOARD_TILES } from '@/game-data/board-tiles';
import { getTileCoordinate } from '@/game-engine';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import type { GameState, PlayerId, TileDefinition } from '@/types';
import { DiceRoller } from '../animations/DiceRoller';
import { GameAssetImage } from '../ui/GameAssetImage';
import { BoardTile } from './BoardTile';
import { PlayerToken } from './PlayerToken';

export function GameBoard({
  gameState,
  pawnPositions,
  diceFace,
  isRollingVisual,
  onSelectTile,
}: {
  gameState: GameState;
  pawnPositions: Record<PlayerId, number>;
  diceFace: number | null;
  isRollingVisual: boolean;
  onSelectTile: (tile: TileDefinition) => void;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const monesPos = pawnPositions.mones;
  const prilPos = pawnPositions.pril;
  const shareTile = monesPos === prilPos;
  const activePlayer = gameState.players[gameState.activePlayerId];

  const statusText = (() => {
    switch (gameState.phase) {
      case 'PRE_ROLL':
        return 'Zar atmaya hazır';
      case 'ROLLING':
        return 'Zar atılıyor...';
      case 'AWAITING_DICE_CHOICE':
        return 'Çifte Zar seçimi bekleniyor';
      case 'POST_ROLL':
      case 'MOVING':
        return `${gameState.lastDiceRoll ?? ''} adım ilerliyor...`;
      case 'CARD_REVEAL':
        return 'Kart açılıyor...';
      case 'AWAITING_REWARD_INVENTORY':
        return 'Ödül yuvası seçiliyor';
      case 'AWAITING_EXPENSE_RESPONSE':
        return 'Masraf kararı bekleniyor';
      case 'RESOLVING_TILE':
      case 'AWAITING_CHOICE':
        return 'Kare etkisi çözülüyor';
      case 'SHOPPING':
        return gameState.lastDiceRoll !== null
          ? `Son Zar: ${gameState.lastDiceRoll} · Mağaza`
          : 'Tur aksiyonu tamam';
      default:
        return 'Pati Çarşısı';
    }
  })();

  return (
    <div
      data-testid="game-board"
      className="wood-frame grid aspect-square h-auto w-full max-h-full max-w-full grid-cols-8 grid-rows-8 gap-0.5 rounded-2xl bg-[#D7BE96] p-1 sm:gap-1 sm:rounded-3xl sm:p-1.5"
    >
      {BOARD_TILES.map((tile) => {
        const coord = getTileCoordinate(tile.index);
        const hasMones = monesPos === tile.index;
        const hasPril = prilPos === tile.index;

        return (
          <BoardTile
            key={tile.index}
            tile={tile}
            coord={coord}
            isLastLanded={gameState.lastLandedTileIndex === tile.index}
            onSelect={onSelectTile}
          >
            {hasMones && (
              <PlayerToken
                playerId="mones"
                playerName={gameState.players.mones.name}
                isActive={gameState.activePlayerId === 'mones'}
                sharedTile={shareTile}
              />
            )}
            {hasPril && (
              <PlayerToken
                playerId="pril"
                playerName={gameState.players.pril.name}
                isActive={gameState.activePlayerId === 'pril'}
                sharedTile={shareTile}
              />
            )}
          </BoardTile>
        );
      })}

      {/* Center 6x6 board artwork + bottom-anchored compact high-contrast dice panel */}
      <div
        style={{ gridRow: '2 / 8', gridColumn: '2 / 8' }}
        className="relative flex flex-col items-center justify-end overflow-hidden rounded-xl border border-[#B88D49]/60 bg-[#FAF3E6] p-1.5 shadow-inner sm:rounded-2xl sm:p-3"
      >
        <div className="pointer-events-none absolute inset-0">
          <GameAssetImage
            target={{ kind: 'board-center' }}
            alt="Pati Çarşısı Meydanı"
            priority
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#3E3025]/45 via-[#3E3025]/10 to-transparent" />
        </div>

        {/* Compact Dice & Status Panel (scales slightly while rolling, returns compact after) */}
        <div
          className={cn(
            'relative z-10 flex items-center gap-2 rounded-2xl border-2 border-[#B88D49] bg-[#FFFBF2]/95 px-2.5 py-1.5 shadow-lg backdrop-blur-[2px] sm:gap-3 sm:px-3.5 sm:py-2',
            !reducedMotion && 'transition-transform duration-200',
            isRollingVisual && !reducedMotion ? 'scale-110' : 'scale-100',
          )}
        >
          <DiceRoller
            value={diceFace}
            isRolling={isRollingVisual}
            size="sm"
            accentColor={
              gameState.activePlayerId === 'mones' ? '#51725D' : '#B46E7C'
            }
          />

          <div className="min-w-0 text-left">
            <span
              className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-[#FFFBF2]"
              style={{
                backgroundColor:
                  gameState.activePlayerId === 'mones' ? '#51725D' : '#B46E7C',
              }}
            >
              {activePlayer.name} Sırası
            </span>
            <p className="font-display mt-0.5 truncate text-xs font-bold text-[#3E3025] sm:text-sm">
              {statusText}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
