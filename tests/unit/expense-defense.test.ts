import { describe, expect, it } from 'vitest';
import {
  calculateExpenseWithDefense,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  getUsableDefenseItems,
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

describe('Phase 2 Expense Defense Mechanics', () => {
  it('applies full EXPENSE immediately without AWAITING_EXPENSE_RESPONSE when player has no defense items', () => {
    const base = createInitialGameState(TEST_CONFIG);
    // Position 3 + roll 1 -> Tile 4 (EXPENSE -6 PP)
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
          cash: 20,
          position: 3,
          inventory: [null, null, null, null],
        },
      },
    };

    const r = dispatchGameAction(
      preRoll,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([1]),
    );
    if (!r.ok) return;
    const a = dispatchGameAction(r.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: r.state.activeActionId!,
    });
    if (!a.ok) return;
    const m = dispatchGameAction(a.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!m.ok) return;
    const done = dispatchGameAction(m.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: m.state.activeActionId!,
    });
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(done.state.phase).toBe('RESOLVING_TILE');
    expect(done.state.players.mones.cash).toBe(14);
  });

  it('pauses in AWAITING_EXPENSE_RESPONSE when a defense item exists and preserves optional item limit independence', () => {
    const base = createInitialGameState(TEST_CONFIG);
    // Position 18 + roll 1 -> Tile 19 (EXPENSE -10 PP)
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
          cash: 20,
          position: 18,
          inventory: [
            makeItem('prep-item', 'reklam-brosuru'),
            makeItem('def-tamir', 'tamir-cantasi'),
            makeItem('def-sigorta', 'sigorta-policesi'),
            null,
          ],
        },
      },
    };

    // Use preparation item first (uses optional item quota)
    const afterPrep = dispatchGameAction(preRoll, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'prep-item',
    });
    expect(afterPrep.ok).toBe(true);
    if (!afterPrep.ok) return;
    expect(afterPrep.state.turnFlags.optionalItemUsedThisTurn).toBe(true);

    const r = dispatchGameAction(
      afterPrep.state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([1]),
    );
    if (!r.ok) return;
    const a = dispatchGameAction(r.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: r.state.activeActionId!,
    });
    if (!a.ok) return;
    const m = dispatchGameAction(a.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!m.ok) return;
    const landed = dispatchGameAction(m.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: m.state.activeActionId!,
    });
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;

    expect(landed.state.phase).toBe('AWAITING_EXPENSE_RESPONSE');
    expect(landed.state.pendingExpense?.baseAmount).toBe(10);
    // Cash is not yet deducted before resolution
    expect(landed.state.players.mones.cash).toBe(20);

    // Tamir Çantası reduces 10 PP expense by 8 PP -> 2 PP paid -> 18 PP remaining!
    const resolved = dispatchGameAction(landed.state, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: 'def-tamir',
    });
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.state.phase).toBe('SHOPPING');
    expect(resolved.state.players.mones.cash).toBe(18);
    expect(resolved.state.turnFlags.defenseItemUsedThisTurn).toBe(true);
    expect(resolved.state.players.mones.inventory[1]).toBeNull();
  });

  it('respects source matching (Tamir Çantası TILE-only vs Sigorta Poliçesi/Şemsiye TILE+CARD) and max 1 defense item/turn', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const cardExpenseState: GameState = {
      ...base,
      phase: 'AWAITING_EXPENSE_RESPONSE',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      pendingExpense: {
        id: 'card-exp-1',
        source: 'CARD',
        tileIndex: 4,
        tileName: 'Test Kart Masrafı',
        baseAmount: 10,
        startPassBonusAwarded: 0,
      },
      turnFlags: {
        ...base.turnFlags,
        turnNumber: 1,
        startIncomeApplied: true,
        defenseItemUsedThisTurn: false,
      },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          cash: 8,
          inventory: [
            makeItem('def-tamir', 'tamir-cantasi'),
            makeItem('def-semsiye', 'semsiye'),
            null,
            null,
          ],
        },
      },
    };

    const usable = getUsableDefenseItems(cardExpenseState, 'mones', 'CARD', 10);
    expect(usable.map((u) => u.itemId)).toEqual(['semsiye']);

    const rejectTamir = dispatchGameAction(cardExpenseState, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: 'def-tamir',
    });
    expect(rejectTamir.ok).toBe(false);

    // Cash clamp floor at 0 test (player with 3 PP loses 3 PP either way -> finalPayable: 3, actualSavings: 0)
    expect(
      calculateExpenseWithDefense({ baseAmount: 10, currentCash: 3, maxReduction: 5 }),
    ).toMatchObject({
      reducedAmount: 5,
      finalPayable: 3,
      actualSavings: 0,
      cashAfterDefense: 0,
    });

    // With cash: 8, 10 PP with Şemsiye (-5) -> 5 PP payable -> 3 PP left (actualSavings = 3)
    expect(
      calculateExpenseWithDefense({ baseAmount: 10, currentCash: 8, maxReduction: 5 }),
    ).toMatchObject({
      actualSavings: 3,
      finalPayable: 5,
      cashAfterDefense: 3,
    });

    // If defenseItemUsedThisTurn is already true, another defense item cannot be used
    const alreadyDefendedState: GameState = {
      ...cardExpenseState,
      turnFlags: { ...cardExpenseState.turnFlags, defenseItemUsedThisTurn: true },
    };
    const rejectSecond = dispatchGameAction(alreadyDefendedState, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: 'def-semsiye',
    });
    expect(rejectSecond.ok).toBe(false);
    if (!rejectSecond.ok) expect(rejectSecond.errorCode).toBe('ITEM_UNUSABLE');
  });
});
