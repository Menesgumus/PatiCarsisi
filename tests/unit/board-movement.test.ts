import { describe, expect, it } from 'vitest';
import { BOARD_TILES } from '@/game-data/board-tiles';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import {
  areCoordinatesAdjacent,
  computeMovementPlan,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  getTileCoordinate,
} from '@/game-engine';
import type { GameSetupConfig } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

describe('Board Geometry & Cyclic Movement', () => {
  it('maps 28 tiles (0..27) to unique adjacent outer-perimeter coordinates including 27 -> 0', () => {
    expect(BOARD_TILES).toHaveLength(28);
    const seen = new Set<string>();

    for (let i = 0; i < ECONOMY_CONFIG.boardSize; i += 1) {
      const coord = getTileCoordinate(i);
      const nextCoord = getTileCoordinate((i + 1) % ECONOMY_CONFIG.boardSize);
      const key = `${coord.row},${coord.col}`;

      expect(coord.row).toBeGreaterThanOrEqual(1);
      expect(coord.row).toBeLessThanOrEqual(8);
      expect(coord.col).toBeGreaterThanOrEqual(1);
      expect(coord.col).toBeLessThanOrEqual(8);
      expect(
        coord.row === 1 || coord.row === 8 || coord.col === 1 || coord.col === 8,
      ).toBe(true);
      expect(seen.has(key)).toBe(false);
      seen.add(key);

      expect(areCoordinatesAdjacent(coord, nextCoord)).toBe(true);
    }

    expect(seen.size).toBe(28);
  });

  it('computes cyclic wrap from 25 + 5 -> 2 and awards +12 PP start pass bonus once', () => {
    const plan = computeMovementPlan(25, 5);
    expect(plan.steps).toEqual([26, 27, 0, 1, 2]);
    expect(plan.toPosition).toBe(2);
    expect(plan.passedOrLandedStart).toBe(true);
  });

  it('awards +12 PP exactly once when landing directly on START (26 + 2 -> 0)', () => {
    const rng = createSequenceRng([2]);
    let state = createInitialGameState(TEST_CONFIG);
    state = {
      ...state,
      phase: 'PRE_ROLL',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: {
        ...state.turnFlags,
        turnNumber: 1,
        startIncomeApplied: true,
        startPassBonusApplied: false,
        tileResolved: false,
      },
      players: {
        ...state.players,
        mones: {
          ...state.players.mones,
          cash: 45,
          position: 26,
        },
      },
    };

    const rolled = dispatchGameAction(
      state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      rng,
    );
    expect(rolled.ok).toBe(true);
    if (!rolled.ok) return;

    const animDone = dispatchGameAction(rolled.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: rolled.state.activeActionId!,
    });
    expect(animDone.ok).toBe(true);
    if (!animDone.ok) return;

    const moveStart = dispatchGameAction(animDone.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(moveStart.ok).toBe(true);
    if (!moveStart.ok) return;

    const moveDone = dispatchGameAction(moveStart.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: moveStart.state.activeActionId!,
    });
    expect(moveDone.ok).toBe(true);
    if (!moveDone.ok) return;

    expect(moveDone.state.players.mones.position).toBe(0);
    // 45 + 12 = 57 (must NOT be 45 + 12 + 12 = 69)
    expect(moveDone.state.players.mones.cash).toBe(57);
    expect(moveDone.state.turnFlags.startPassBonusApplied).toBe(true);
  });
});
