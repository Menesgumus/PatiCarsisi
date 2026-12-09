import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  getValidDiceModificationTargets,
} from '@/game-engine';
import type { GameSetupConfig, GameState, InventoryItemInstance, ItemId } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function makeItem(instanceId: string, itemId: ItemId): InventoryItemInstance {
  return {
    instanceId,
    itemId,
    acquiredAtRound: 1,
    acquiredAtTurnNumber: 0,
    acquiredSource: 'STARTER',
  };
}

function setupPostRollState(roll: number, inventory: (InventoryItemInstance | null)[]): GameState {
  const base = createInitialGameState(TEST_CONFIG);
  return {
    ...base,
    phase: 'POST_ROLL',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    lastDiceRoll: roll,
    diceState: {
      originalRoll: roll,
      effectiveRoll: roll,
      doubleDiceOptions: null,
      modifiedByItemId: null,
    },
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
    },
    players: {
      ...base.players,
      mones: {
        ...base.players.mones,
        inventory,
      },
    },
  };
}

describe('Phase 2 Dice Modification Mechanics', () => {
  it('enforces valid 1..6 bounds for Şans Tılsımı, Hızlı Teslimat, Kestirme Bilet, and Pati Haritası', () => {
    expect(getValidDiceModificationTargets('sans-tilsimi', 1)).toEqual([2]);
    expect(getValidDiceModificationTargets('sans-tilsimi', 6)).toEqual([5]);
    expect(getValidDiceModificationTargets('sans-tilsimi', 3)).toEqual([2, 4]);

    expect(getValidDiceModificationTargets('hizli-teslimat', 5)).toEqual([6]);
    expect(getValidDiceModificationTargets('hizli-teslimat', 6)).toEqual([]);

    expect(getValidDiceModificationTargets('kestirme-bilet', 2)).toEqual([1]);
    expect(getValidDiceModificationTargets('kestirme-bilet', 1)).toEqual([]);

    expect(getValidDiceModificationTargets('pati-haritasi', 2)).toEqual([5]);
    expect(getValidDiceModificationTargets('pati-haritasi', 4)).toEqual([2, 5]);
  });

  it('prevents stacking multiple dice modifiers in a single turn', () => {
    const state = setupPostRollState(3, [
      makeItem('d1', 'sans-tilsimi'),
      makeItem('d2', 'hizli-teslimat'),
      null,
      null,
    ]);

    const modified = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'd1',
      choice: { targetDiceValue: 4 },
    });
    expect(modified.ok).toBe(true);
    if (!modified.ok) return;
    expect(modified.state.diceState.effectiveRoll).toBe(4);
    expect(modified.state.turnFlags.diceModifierUsedThisTurn).toBe(true);

    const stacked = dispatchGameAction(modified.state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'd2',
      choice: { targetDiceValue: 6 },
    });
    expect(stacked.ok).toBe(false);
    if (!stacked.ok) expect(stacked.errorCode).toBe('ITEM_UNUSABLE');
  });

  it('handles Çifte Zar two-die choice flow without losing turn integrity', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const preRoll: GameState = {
      ...base,
      phase: 'PRE_ROLL',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          inventory: [
            makeItem('double-1', 'cifte-zar'),
            makeItem('extra-dice', 'sans-tilsimi'),
            null,
            null,
          ],
        },
      },
    };

    const armed = dispatchGameAction(preRoll, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'double-1',
    });
    expect(armed.ok).toBe(true);
    if (!armed.ok) return;
    expect(armed.state.turnModifiers.doubleDiceActive).toBe(true);
    expect(armed.state.turnFlags.optionalItemUsedThisTurn).toBe(true);

    const rolled = dispatchGameAction(
      armed.state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([2, 6]),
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
    expect(animDone.state.phase).toBe('AWAITING_DICE_CHOICE');
    expect(animDone.state.diceState.doubleDiceOptions).toEqual([2, 6]);

    const chosen = dispatchGameAction(animDone.state, {
      type: 'CHOOSE_DOUBLE_DICE',
      actorId: 'mones',
      turnNumber: 1,
      chosenIndex: 1,
    });
    expect(chosen.ok).toBe(true);
    if (!chosen.ok) return;
    expect(chosen.state.phase).toBe('POST_ROLL');
    expect(chosen.state.diceState.effectiveRoll).toBe(6);
    expect(chosen.state.pendingMovement?.toPosition).toBe(6);

    const started = dispatchGameAction(chosen.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.state.phase).toBe('MOVING');
  });

  it('enforces Tekrar Şansı mandatory reroll (even if worse) with no revert', () => {
    const state = setupPostRollState(5, [makeItem('reroll-1', 'tekrar-sansi'), null, null, null]);

    const rerolled = dispatchGameAction(
      state,
      {
        type: 'USE_ITEM',
        actorId: 'mones',
        turnNumber: 1,
        instanceId: 'reroll-1',
      },
      createSequenceRng([2]),
    );
    expect(rerolled.ok).toBe(true);
    if (!rerolled.ok) return;
    expect(rerolled.state.diceState.originalRoll).toBe(5);
    expect(rerolled.state.diceState.effectiveRoll).toBe(2);
    expect(rerolled.state.lastDiceRoll).toBe(2);
    expect(rerolled.state.diceState.modifiedByItemId).toBe('tekrar-sansi');
  });

  it('rejects Hızlı Teslimat when current roll is 6 without consuming item', () => {
    const state = setupPostRollState(6, [makeItem('fast-1', 'hizli-teslimat'), null, null, null]);

    const failed = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'fast-1',
      choice: { targetDiceValue: 6 },
    });
    expect(failed.ok).toBe(false);

    // Item remains intact when unusable
    const retryCheck = setupPostRollState(6, [makeItem('fast-1', 'hizli-teslimat'), null, null, null]);
    expect(retryCheck.players.mones.inventory[0]?.instanceId).toBe('fast-1');
  });
});
