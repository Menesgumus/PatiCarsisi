import { ECONOMY_CONFIG } from '@/game-data/economy';
import type { BoardCoordinate, PendingMovement } from '@/types';

export function normalizeTileIndex(index: number): number {
  const size = ECONOMY_CONFIG.boardSize;
  return ((Math.floor(index) % size) + size) % size;
}

/**
 * Maps tile index 0..27 clockwise onto the outer perimeter of an 8x8 grid (1-indexed).
 */
export function getTileCoordinate(rawIndex: number): BoardCoordinate {
  const index = normalizeTileIndex(rawIndex);

  if (index <= 7) {
    return { row: 1, col: index + 1 };
  }
  if (index <= 14) {
    return { row: index - 6, col: 8 };
  }
  if (index <= 21) {
    return { row: 8, col: 22 - index };
  }
  return { row: 29 - index, col: 1 };
}

export function areCoordinatesAdjacent(a: BoardCoordinate, b: BoardCoordinate): boolean {
  const distance = Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
  return distance === 1;
}

export function computeMovementPlan(
  fromPosition: number,
  diceValue: number,
): PendingMovement {
  const start = normalizeTileIndex(fromPosition);
  const steps: number[] = [];

  for (let step = 1; step <= diceValue; step += 1) {
    steps.push(normalizeTileIndex(start + step));
  }

  const toPosition = steps[steps.length - 1] ?? start;
  const passedOrLandedStart = steps.includes(0);

  return {
    diceValue,
    fromPosition: start,
    toPosition,
    steps,
    passedOrLandedStart,
  };
}
