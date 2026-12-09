import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
} from '@/game-engine';
import type { GameSetupConfig } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

describe('Starting Roll & Actor Validation', () => {
  it('validates actorId against startingRoll.activeRoller during STARTING_ROLL', () => {
    const state = createInitialGameState(TEST_CONFIG);
    expect(state.startingRoll.activeRoller).toBe('mones');

    const wrongActor = dispatchGameAction(
      state,
      { type: 'ROLL_STARTING_DICE', actorId: 'pril' },
      createSequenceRng([5]),
    );
    expect(wrongActor.ok).toBe(false);
    if (!wrongActor.ok) {
      expect(wrongActor.errorCode).toBe('UNAUTHORIZED_PLAYER');
    }
  });

  it('allows Mones to win starting roll and keeps Mones as firstPlayerId across rounds', () => {
    const rng = createSequenceRng([6, 2, 1, 1]);
    let state = createInitialGameState(TEST_CONFIG);

    const r1 = dispatchGameAction(
      state,
      { type: 'ROLL_STARTING_DICE', actorId: 'mones' },
      rng,
    );
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;

    const c1 = dispatchGameAction(state, {
      type: 'COMPLETE_STARTING_ROLL_ANIMATION',
      actorId: 'mones',
      actionId: state.activeActionId!,
    });
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    state = c1.state;
    expect(state.startingRoll.activeRoller).toBe('pril');

    const r2 = dispatchGameAction(
      state,
      { type: 'ROLL_STARTING_DICE', actorId: 'pril' },
      rng,
    );
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;

    const c2 = dispatchGameAction(state, {
      type: 'COMPLETE_STARTING_ROLL_ANIMATION',
      actorId: 'pril',
      actionId: state.activeActionId!,
    });
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    state = c2.state;
    expect(state.startingRoll.winnerId).toBe('mones');

    const confirm = dispatchGameAction(state, { type: 'CONFIRM_STARTING_WINNER' });
    expect(confirm.ok).toBe(true);
    if (!confirm.ok) return;
    expect(confirm.state.firstPlayerId).toBe('mones');
    expect(confirm.state.activePlayerId).toBe('mones');
  });

  it('allows Pril to win starting roll and handles ties with rerolls until a winner emerges', () => {
    // Attempt 1: 4 vs 4 (tie), Attempt 2: 2 vs 5 (Pril wins)
    const rng = createSequenceRng([4, 4, 2, 5]);
    let state = createInitialGameState(TEST_CONFIG);

    for (const actor of ['mones', 'pril'] as const) {
      const rolled = dispatchGameAction(
        state,
        { type: 'ROLL_STARTING_DICE', actorId: actor },
        rng,
      );
      if (!rolled.ok) throw new Error(rolled.reason);
      const completed = dispatchGameAction(rolled.state, {
        type: 'COMPLETE_STARTING_ROLL_ANIMATION',
        actorId: actor,
        actionId: rolled.state.activeActionId!,
      });
      if (!completed.ok) throw new Error(completed.reason);
      state = completed.state;
    }

    expect(state.startingRoll.isTie).toBe(true);
    expect(state.startingRoll.winnerId).toBeNull();

    const blockedStart = dispatchGameAction(state, {
      type: 'CONFIRM_STARTING_WINNER',
    });
    expect(blockedStart.ok).toBe(false);

    const retry = dispatchGameAction(state, {
      type: 'RETRY_STARTING_ROLL',
      actorId: state.startingRoll.activeRoller,
    });
    expect(retry.ok).toBe(true);
    if (!retry.ok) return;
    state = retry.state;
    expect(state.startingRoll.attempt).toBe(2);
    expect(state.startingRoll.activeRoller).toBe('mones');

    for (const actor of ['mones', 'pril'] as const) {
      const rolled = dispatchGameAction(
        state,
        { type: 'ROLL_STARTING_DICE', actorId: actor },
        rng,
      );
      if (!rolled.ok) throw new Error(rolled.reason);
      const completed = dispatchGameAction(rolled.state, {
        type: 'COMPLETE_STARTING_ROLL_ANIMATION',
        actorId: actor,
        actionId: rolled.state.activeActionId!,
      });
      if (!completed.ok) throw new Error(completed.reason);
      state = completed.state;
    }

    expect(state.startingRoll.isTie).toBe(false);
    expect(state.startingRoll.winnerId).toBe('pril');

    const confirm = dispatchGameAction(state, { type: 'CONFIRM_STARTING_WINNER' });
    expect(confirm.ok).toBe(true);
    if (!confirm.ok) return;
    expect(confirm.state.firstPlayerId).toBe('pril');
    expect(confirm.state.activePlayerId).toBe('pril');
    expect(confirm.state.phase).toBe('TURN_HANDOVER');
  });
});
