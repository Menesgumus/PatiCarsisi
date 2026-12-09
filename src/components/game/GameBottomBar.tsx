'use client';

import { ArrowRightCircle, Dices, ShoppingBag, Wrench } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { GameState, InventoryItemInstance } from '@/types';
import { InventoryBar } from '../inventory/InventoryBar';
import { GameButton } from '../ui/GameButton';

export function GameBottomBar({
  gameState,
  onRollDice,
  onOpenShop,
  onOpenUpgrades,
  onEndTurn,
  onSelectItem,
  compact = false,
}: {
  gameState: GameState;
  onRollDice: () => void;
  onOpenShop: () => void;
  onOpenUpgrades: () => void;
  onEndTurn: () => void;
  onSelectItem: (item: InventoryItemInstance) => void;
  compact?: boolean;
}) {
  const activePlayer = gameState.players[gameState.activePlayerId];
  const canRoll = gameState.phase === 'PRE_ROLL';
  const canEndTurn = gameState.phase === 'SHOPPING';
  const isActionLocked =
    gameState.phase === 'ROLLING' ||
    gameState.phase === 'AWAITING_DICE_CHOICE' ||
    gameState.phase === 'POST_ROLL' ||
    gameState.phase === 'MOVING' ||
    gameState.phase === 'CARD_REVEAL' ||
    gameState.phase === 'AWAITING_REWARD_INVENTORY' ||
    gameState.phase === 'AWAITING_EXPENSE_RESPONSE' ||
    gameState.phase === 'AWAITING_CHOICE';

  return (
    <footer
      className={cn(
        'w-full shrink-0 border-t border-[#DEC9A8] bg-[#FFFBF2]/95 px-2.5 py-2 pb-safe sm:px-4',
        compact && 'border-t-0 bg-transparent p-0',
      )}
    >
      <div
        className={cn(
          'mx-auto flex w-full max-w-6xl items-center justify-between gap-2',
          compact ? 'flex-col items-stretch gap-2' : 'flex-col sm:flex-row',
        )}
      >
        <div className="flex items-center justify-center sm:justify-start">
          <InventoryBar
            gameState={gameState}
            onSelectItem={onSelectItem}
            compact={compact}
          />
        </div>

        {/* Fixed button slots: primary buttons stay in place across phases */}
        <div
          className={cn(
            'grid w-full gap-1.5 sm:flex sm:w-auto sm:items-center sm:justify-end sm:gap-2',
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:flex-nowrap',
          )}
        >
          <GameButton
            variant="gold"
            size={compact ? 'sm' : 'md'}
            disabled={!canRoll || isActionLocked}
            onClick={onRollDice}
            data-testid="roll-dice-btn"
            className={cn(
              'order-1',
              canRoll && !isActionLocked && 'ring-2 ring-[#E8BC61] shadow-md',
              (!canRoll || isActionLocked) && 'opacity-40 grayscale-[35%]',
            )}
          >
            <Dices className="h-4 w-4" />
            Zar At
          </GameButton>

          <GameButton
            variant={activePlayer.id === 'mones' ? 'mones' : 'pril'}
            size={compact ? 'sm' : 'md'}
            disabled={!canEndTurn || isActionLocked}
            onClick={onEndTurn}
            data-testid="end-turn-btn"
            className={cn(
              'order-2 sm:order-4',
              canEndTurn && !isActionLocked && 'ring-2 ring-[#E8BC61] shadow-md',
              (!canEndTurn || isActionLocked) && 'opacity-40 grayscale-[35%]',
            )}
          >
            <ArrowRightCircle className="h-4 w-4" />
            Turu Bitir
          </GameButton>

          <GameButton
            variant="cream"
            size={compact ? 'sm' : 'md'}
            disabled={isActionLocked}
            onClick={onOpenShop}
            data-testid="open-shop-btn"
            className="order-3 sm:order-2 text-[#5B493A]"
          >
            <ShoppingBag className="h-4 w-4 text-[#93683F]" />
            Mağaza
          </GameButton>

          <GameButton
            variant="cream"
            size={compact ? 'sm' : 'md'}
            disabled={isActionLocked}
            onClick={onOpenUpgrades}
            data-testid="open-upgrades-btn"
            className="order-4 sm:order-3 text-[#5B493A]"
          >
            <Wrench className="h-4 w-4 text-[#93683F]" />
            Geliştirmeler
          </GameButton>
        </div>
      </div>
    </footer>
  );
}
