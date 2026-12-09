import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
} from '@/game-engine';
import type { GameSetupConfig, GameState } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function setupPreRollState(): GameState {
  const base = createInitialGameState(TEST_CONFIG);
  return {
    ...base,
    phase: 'PRE_ROLL',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
      startPassBonusApplied: false,
      tileResolved: false,
    },
  };
}

describe('Turn State Machine & Animation Guards', () => {
  it('blocks double dice rolling and unauthorized player actions', () => {
    const rng = createSequenceRng([4]);
    const state = setupPreRollState();

    const wrongPlayer = dispatchGameAction(
      state,
      { type: 'ROLL_DICE', actorId: 'pril', turnNumber: 1 },
      rng,
    );
    expect(wrongPlayer.ok).toBe(false);
    if (!wrongPlayer.ok) expect(wrongPlayer.errorCode).toBe('UNAUTHORIZED_PLAYER');

    const rolled = dispatchGameAction(
      state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      rng,
    );
    expect(rolled.ok).toBe(true);
    if (!rolled.ok) return;

    const secondRoll = dispatchGameAction(
      rolled.state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      rng,
    );
    expect(secondRoll.ok).toBe(false);
    if (!secondRoll.ok) expect(secondRoll.errorCode).toBe('INVALID_PHASE');
  });

  it('rejects stale turnNumber and stale actionId animation callbacks', () => {
    const rng = createSequenceRng([3]);
    const state = setupPreRollState();

    const rolled = dispatchGameAction(
      state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      rng,
    );
    expect(rolled.ok).toBe(true);
    if (!rolled.ok) return;

    const staleTurn = dispatchGameAction(rolled.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 0,
      actionId: rolled.state.activeActionId!,
    });
    expect(staleTurn.ok).toBe(false);

    const staleAction = dispatchGameAction(rolled.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: 'roll-t0-old',
    });
    expect(staleAction.ok).toBe(false);
  });

  it('blocks ending turn while moving, resolving tile, or awaiting Mola choice', () => {
    // Move from 11 + 3 -> 14 (Mola / REST)
    const rng = createSequenceRng([3]);
    let state = setupPreRollState();
    state = {
      ...state,
      players: {
        ...state.players,
        mones: { ...state.players.mones, position: 11 },
      },
    };

    const rolled = dispatchGameAction(
      state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      rng,
    );
    if (!rolled.ok) throw new Error(rolled.reason);

    const animDone = dispatchGameAction(rolled.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: rolled.state.activeActionId!,
    });
    if (!animDone.ok) throw new Error(animDone.reason);

    const moving = dispatchGameAction(animDone.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!moving.ok) throw new Error(moving.reason);

    expect(
      dispatchGameAction(moving.state, {
        type: 'END_TURN',
        actorId: 'mones',
        turnNumber: 1,
      }).ok,
    ).toBe(false);

    const landed = dispatchGameAction(moving.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: moving.state.activeActionId!,
    });
    if (!landed.ok) throw new Error(landed.reason);

    expect(landed.state.phase).toBe('AWAITING_CHOICE');
    expect(
      dispatchGameAction(landed.state, {
        type: 'END_TURN',
        actorId: 'mones',
        turnNumber: 1,
      }).ok,
    ).toBe(false);

    const chosen = dispatchGameAction(landed.state, {
      type: 'SUBMIT_CHOICE',
      actorId: 'mones',
      turnNumber: 1,
      optionId: 'reputation',
    });
    if (!chosen.ok) throw new Error(chosen.reason);

    expect(chosen.state.phase).toBe('SHOPPING');
    expect(chosen.state.players.mones.reputation).toBe(1);

    const ended = dispatchGameAction(chosen.state, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(ended.ok).toBe(true);
  });
});
