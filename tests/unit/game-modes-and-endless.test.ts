import { describe, expect, it } from 'vitest';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
} from '@/game-engine';
import type { GameModeId, GameSetupConfig, GameState } from '@/types';

function makeConfig(mode: GameModeId): GameSetupConfig {
  return {
    mode,
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
    },
  };
}

function playSingleTurn(state: GameState, dice: number): GameState {
  const rng = createSequenceRng([dice]);
  const actor = state.activePlayerId;

  const accepted = dispatchGameAction(state, {
    type: 'ACCEPT_HANDOVER',
    actorId: actor,
  });
  if (!accepted.ok) throw new Error(accepted.reason);
  let next = accepted.state;
  const turnNumber = next.turnFlags.turnNumber;

  const started = dispatchGameAction(next, {
    type: 'APPLY_TURN_START',
    actorId: actor,
    turnNumber,
  });
  if (!started.ok) throw new Error(started.reason);
  next = started.state;

  const rolled = dispatchGameAction(
    next,
    { type: 'ROLL_DICE', actorId: actor, turnNumber },
    rng,
  );
  if (!rolled.ok) throw new Error(rolled.reason);
  next = rolled.state;

  const rollAnim = dispatchGameAction(next, {
    type: 'COMPLETE_ROLL_ANIMATION',
    actorId: actor,
    turnNumber,
    actionId: next.activeActionId!,
  });
  if (!rollAnim.ok) throw new Error(rollAnim.reason);
  next = rollAnim.state;

  const moveStart = dispatchGameAction(next, {
    type: 'BEGIN_MOVEMENT',
    actorId: actor,
    turnNumber,
  });
  if (!moveStart.ok) throw new Error(moveStart.reason);
  next = moveStart.state;

  const moveEnd = dispatchGameAction(
    next,
    {
      type: 'COMPLETE_MOVEMENT',
      actorId: actor,
      turnNumber,
      actionId: next.activeActionId!,
    },
    rng,
  );
  if (!moveEnd.ok) throw new Error(moveEnd.reason);
  next = moveEnd.state;

  for (let guard = 0; guard < 10 && next.phase !== 'SHOPPING'; guard += 1) {
    if (next.phase === 'AWAITING_CHOICE') {
      const chosen = dispatchGameAction(next, {
        type: 'SUBMIT_CHOICE',
        actorId: actor,
        turnNumber,
        optionId: 'cash',
      });
      if (!chosen.ok) throw new Error(chosen.reason);
      next = chosen.state;
    } else if (next.phase === 'RESOLVING_TILE') {
      const confirmed = dispatchGameAction(next, {
        type: 'CONFIRM_TILE_OUTCOME',
        actorId: actor,
        turnNumber,
      });
      if (!confirmed.ok) throw new Error(confirmed.reason);
      next = confirmed.state;
    } else if (next.phase === 'CARD_REVEAL' && next.pendingCard) {
      if (next.pendingCard.revealState === 'FACE_DOWN') {
        const revealed = dispatchGameAction(next, {
          type: 'REVEAL_CARD',
          actorId: actor,
          turnNumber,
          resolutionId: next.pendingCard.resolutionId,
        });
        if (!revealed.ok) throw new Error(revealed.reason);
        next = revealed.state;
      } else {
        const variant = getResolvedCardVariant(
          ALL_CARDS_BY_ID[next.pendingCard.cardId],
        );
        if (variant.choices.length > 0) {
          const picked = dispatchGameAction(
            next,
            {
              type: 'SUBMIT_CARD_CHOICE',
              actorId: actor,
              turnNumber,
              resolutionId: next.pendingCard.resolutionId,
              optionId: variant.choices[0]!.id,
            },
            rng,
          );
          if (!picked.ok) throw new Error(picked.reason);
          next = picked.state;
        } else {
          const confirmed = dispatchGameAction(
            next,
            {
              type: 'CONFIRM_CARD',
              actorId: actor,
              turnNumber,
              resolutionId: next.pendingCard.resolutionId,
            },
            rng,
          );
          if (!confirmed.ok) throw new Error(confirmed.reason);
          next = confirmed.state;
        }
      }
    } else if (next.phase === 'AWAITING_EXPENSE_RESPONSE') {
      const resolved = dispatchGameAction(next, {
        type: 'RESOLVE_EXPENSE',
        actorId: actor,
        turnNumber,
        defenseItemInstanceId: null,
      });
      if (!resolved.ok) throw new Error(resolved.reason);
      next = resolved.state;
    } else if (next.phase === 'AWAITING_REWARD_INVENTORY' && next.pendingCard) {
      const resolved = dispatchGameAction(next, {
        type: 'RESOLVE_REWARD_INVENTORY',
        actorId: actor,
        turnNumber,
        resolutionId: next.pendingCard.resolutionId,
        replaceInstanceId: null,
      });
      if (!resolved.ok) throw new Error(resolved.reason);
      next = resolved.state;
    } else {
      throw new Error(`Unexpected phase during playSingleTurn: ${next.phase}`);
    }
  }

  const ended = dispatchGameAction(next, {
    type: 'END_TURN',
    actorId: actor,
    turnNumber,
  });
  if (!ended.ok) throw new Error(ended.reason);
  return ended.state;
}

function startWithWinner(mode: GameModeId): GameState {
  const rng = createSequenceRng([5, 2]);
  let state = createInitialGameState(makeConfig(mode));
  for (const actor of ['mones', 'pril'] as const) {
    const r = dispatchGameAction(
      state,
      { type: 'ROLL_STARTING_DICE', actorId: actor },
      rng,
    );
    if (!r.ok) throw new Error(r.reason);
    const c = dispatchGameAction(r.state, {
      type: 'COMPLETE_STARTING_ROLL_ANIMATION',
      actorId: actor,
      actionId: r.state.activeActionId!,
    });
    if (!c.ok) throw new Error(c.reason);
    state = c.state;
  }
  const confirmed = dispatchGameAction(state, { type: 'CONFIRM_STARTING_WINNER' });
  if (!confirmed.ok) throw new Error(confirmed.reason);
  return confirmed.state;
}

describe('Game Modes & Endless Mode Rules', () => {
  it.each([
    ['quick', 12],
    ['classic', 24],
    ['grand', 36],
  ] as const)('completes %s mode after %i full rounds with equal turns', (mode, rounds) => {
    let state = startWithWinner(mode);

    for (let r = 1; r <= rounds; r += 1) {
      expect(state.round).toBe(r);
      state = playSingleTurn(state, 1);
      // Round must NOT advance after first player finishes turn
      expect(state.round).toBe(r);
      expect(state.phase).toBe('TURN_HANDOVER');

      state = playSingleTurn(state, 2);
      if (r < rounds) {
        expect(state.round).toBe(r + 1);
        expect(state.phase).toBe('TURN_HANDOVER');
      }
    }

    expect(state.phase).toBe('GAME_OVER');
    expect(state.players.mones.turnsCompleted).toBe(rounds);
    expect(state.players.pril.turnsCompleted).toBe(rounds);
  });

  it('finishes endless mode with equal turns when 1st player requests finish', () => {
    let state = startWithWinner('endless');
    // Move to first player's SHOPPING phase in round 1
    const a = dispatchGameAction(state, { type: 'ACCEPT_HANDOVER', actorId: 'mones' });
    if (!a.ok) throw new Error(a.reason);
    const s = dispatchGameAction(a.state, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!s.ok) throw new Error(s.reason);
    const req = dispatchGameAction(s.state, {
      type: 'REQUEST_ENDLESS_FINISH',
      actorId: 'mones',
    });
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    state = req.state;

    // Complete 1st player's turn -> game MUST continue so 2nd player gets equal turns
    const rng = createSequenceRng([1]);
    const r = dispatchGameAction(
      state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      rng,
    );
    if (!r.ok) throw new Error(r.reason);
    // Endless finish blocked while rolling
    expect(
      dispatchGameAction(r.state, { type: 'REQUEST_ENDLESS_FINISH', actorId: 'mones' }).ok,
    ).toBe(false);

    const ra = dispatchGameAction(r.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: r.state.activeActionId!,
    });
    if (!ra.ok) throw new Error(ra.reason);
    const mb = dispatchGameAction(ra.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!mb.ok) throw new Error(mb.reason);
    const me = dispatchGameAction(mb.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: mb.state.activeActionId!,
    });
    if (!me.ok) throw new Error(me.reason);
    const co = dispatchGameAction(me.state, {
      type: 'CONFIRM_TILE_OUTCOME',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!co.ok) throw new Error(co.reason);
    const et1 = dispatchGameAction(co.state, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!et1.ok) throw new Error(et1.reason);
    expect(et1.state.phase).toBe('TURN_HANDOVER');

    // Now 2nd player finishes their turn -> GAME_OVER with equal turns
    const end = playSingleTurn(et1.state, 1);
    expect(end.phase).toBe('GAME_OVER');
    expect(end.players.mones.turnsCompleted).toBe(1);
    expect(end.players.pril.turnsCompleted).toBe(1);
  });

  it('finishes endless mode with equal turns when 2nd player requests finish', () => {
    let state = startWithWinner('endless');
    state = playSingleTurn(state, 1); // Mones finishes turn 1 -> Pril's turn

    const a = dispatchGameAction(state, { type: 'ACCEPT_HANDOVER', actorId: 'pril' });
    if (!a.ok) throw new Error(a.reason);
    const s = dispatchGameAction(a.state, {
      type: 'APPLY_TURN_START',
      actorId: 'pril',
      turnNumber: a.state.turnFlags.turnNumber,
    });
    if (!s.ok) throw new Error(s.reason);

    const req = dispatchGameAction(s.state, {
      type: 'REQUEST_ENDLESS_FINISH',
      actorId: 'pril',
    });
    expect(req.ok).toBe(true);
    if (!req.ok) return;

    const rng = createSequenceRng([1]);
    const tn = req.state.turnFlags.turnNumber;
    const r = dispatchGameAction(
      req.state,
      { type: 'ROLL_DICE', actorId: 'pril', turnNumber: tn },
      rng,
    );
    if (!r.ok) throw new Error(r.reason);
    const ra = dispatchGameAction(r.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'pril',
      turnNumber: tn,
      actionId: r.state.activeActionId!,
    });
    if (!ra.ok) throw new Error(ra.reason);
    const mb = dispatchGameAction(ra.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'pril',
      turnNumber: tn,
    });
    if (!mb.ok) throw new Error(mb.reason);
    const me = dispatchGameAction(mb.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'pril',
      turnNumber: tn,
      actionId: mb.state.activeActionId!,
    });
    if (!me.ok) throw new Error(me.reason);
    const co = dispatchGameAction(me.state, {
      type: 'CONFIRM_TILE_OUTCOME',
      actorId: 'pril',
      turnNumber: tn,
    });
    if (!co.ok) throw new Error(co.reason);
    const end = dispatchGameAction(co.state, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: tn,
    });
    if (!end.ok) throw new Error(end.reason);

    expect(end.state.phase).toBe('GAME_OVER');
    expect(end.state.players.mones.turnsCompleted).toBe(1);
    expect(end.state.players.pril.turnsCompleted).toBe(1);
  });

  it('caps history length in endless mode so state never grows unbounded', () => {
    let state = startWithWinner('endless');
    for (let r = 0; r < 30; r += 1) {
      state = playSingleTurn(state, 1);
      state = playSingleTurn(state, 1);
    }
    expect(state.history.length).toBeLessThanOrEqual(ECONOMY_CONFIG.maxHistoryEntries);
  });
});
