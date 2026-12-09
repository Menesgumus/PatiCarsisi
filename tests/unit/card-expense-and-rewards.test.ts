import { describe, expect, it } from 'vitest';
import { ALL_CARDS_BY_ID } from '@/game-data/reward-cards';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  getUsableDefenseItems,
  getVisibleHistory,
  rehydrateGameState,
} from '@/game-engine';
import type { CardId, GameSetupConfig, GameState, InventoryItemInstance, ItemId } from '@/types';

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

function setupCardState(
  cardId: CardId,
  cash: number,
  inventory: (InventoryItemInstance | null)[],
): GameState {
  const base = createInitialGameState(TEST_CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'game-card-reward',
  });
  const card = ALL_CARDS_BY_ID[cardId];
  const decks =
    card.deckType === 'CHANCE'
      ? { ...base.decks, chanceDrawPile: base.decks.chanceDrawPile.filter((id) => id !== cardId) }
      : { ...base.decks, rewardDrawPile: base.decks.rewardDrawPile.filter((id) => id !== cardId) };

  return {
    ...base,
    phase: 'CARD_REVEAL',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    decks,
    turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true, tileResolved: true },
    pendingCard: {
      cardId,
      deckType: card.deckType,
      gameId: 'game-card-reward',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: `card-t1-${cardId}`,
      revealState: 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
    players: {
      ...base.players,
      mones: { ...base.players.mones, cash, inventory },
    },
  };
}

describe('Phase 3 Card Expenses & Free Reward Items', () => {
  it('allows Şemsiye/Sigorta on card cash loss, rejects Tamir Çantası, and discards card atomically on expense resolution', () => {
    const state = setupCardState('S19', 20, [
      makeItem('tamir-1', 'tamir-cantasi'),
      makeItem('semsiye-1', 'semsiye'),
      null,
      null,
    ]);

    expect(getUsableDefenseItems(state, 'mones', 'CARD', 8).map((i) => i.itemId)).toEqual([
      'semsiye',
    ]);

    const confirmed = dispatchGameAction(state, {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S19',
    });
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.state.phase).toBe('AWAITING_EXPENSE_RESPONSE');
    expect(confirmed.state.decks.chanceDiscardPile).not.toContain('S19');

    // Attempt Tamir Çantası -> rejected
    const rejectTamir = dispatchGameAction(confirmed.state, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: 'tamir-1',
    });
    expect(rejectTamir.ok).toBe(false);

    // Resolve with Şemsiye (-5 PP -> pays 3 PP -> 17 PP remaining), card moves to discardPile
    const defended = dispatchGameAction(confirmed.state, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: 'semsiye-1',
    });
    expect(defended.ok).toBe(true);
    if (!defended.ok) return;
    expect(defended.state.phase).toBe('SHOPPING');
    expect(defended.state.players.mones.cash).toBe(17);
    expect(defended.state.pendingCard).toBeNull();
    expect(defended.state.decks.chanceDiscardPile).toContain('S19');
  });

  it('grants free item directly (usable same turn, zero shop quota cost) and keeps identity secret in opponent logs', () => {
    const state = setupCardState('R09', 45, [null, null, null, null]);

    const granted = dispatchGameAction(state, {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-R09',
    });
    expect(granted.ok).toBe(true);
    if (!granted.ok) return;

    const rewardSlot = granted.state.players.mones.inventory[0]!;
    expect(rewardSlot.itemId).toBe('kurabiye-kutusu');
    expect(rewardSlot.acquiredSource).toBe('REWARD');
    expect(granted.state.shop.purchasesUsedThisTurn).toBe(0);

    // Passive player's visible log hides specific item name ("kurabiye-kutusu")
    const prilLogs = getVisibleHistory(granted.state.history, 'pril');
    expect(prilLogs.some((e) => e.message.includes('Kurabiye Kutusu'))).toBe(false);

    // Same-turn use of card-granted REWARD item succeeds!
    const usedSameTurn = dispatchGameAction(granted.state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: rewardSlot.instanceId,
    });
    expect(usedSameTurn.ok).toBe(true);
    if (usedSameTurn.ok) {
      expect(usedSameTurn.state.players.mones.reputation).toBe(1);
    }
  });

  it('handles full 4/4 inventory replacement, 0 PP rejection, and reload stability for S39/R07', () => {
    const fullState = setupCardState('S39', 45, [
      makeItem('i1', 'sans-tilsimi'),
      makeItem('i2', 'semsiye'),
      makeItem('i3', 'tamir-cantasi'),
      makeItem('i4', 'reklam-brosuru'),
    ]);

    const choseRandomItem = dispatchGameAction(
      fullState,
      {
        type: 'SUBMIT_CARD_CHOICE',
        actorId: 'mones',
        turnNumber: 1,
        resolutionId: 'card-t1-S39',
        optionId: 'random_item',
      },
      createSequenceRng([2]),
    );
    expect(choseRandomItem.ok).toBe(true);
    if (!choseRandomItem.ok) return;
    expect(choseRandomItem.state.phase).toBe('AWAITING_REWARD_INVENTORY');
    const predeterminedItem = choseRandomItem.state.pendingCard?.pendingReward?.itemId;
    expect(predeterminedItem).toBe('indirim-kuponu');

    // Rehydrate (page refresh) preserves exact reward & phase
    const reloaded = rehydrateGameState(choseRandomItem.state);
    expect(reloaded.phase).toBe('AWAITING_REWARD_INVENTORY');
    expect(reloaded.pendingCard?.pendingReward?.itemId).toBe('indirim-kuponu');

    // Reject option grants 0 PP and discards S39 cleanly
    const rejected = dispatchGameAction(reloaded, {
      type: 'RESOLVE_REWARD_INVENTORY',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S39',
      replaceInstanceId: null,
    });
    expect(rejected.ok).toBe(true);
    if (rejected.ok) {
      expect(rejected.state.players.mones.cash).toBe(45);
      expect(rejected.state.phase).toBe('SHOPPING');
      expect(rejected.state.decks.chanceDiscardPile).toContain('S39');
    }

    // Replace slot 3 replaces item cleanly with 0 PP payment
    const replaced = dispatchGameAction(reloaded, {
      type: 'RESOLVE_REWARD_INVENTORY',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S39',
      replaceInstanceId: 'i4',
    });
    expect(replaced.ok).toBe(true);
    if (replaced.ok) {
      expect(replaced.state.players.mones.cash).toBe(45);
      expect(replaced.state.players.mones.inventory[3]?.itemId).toBe('indirim-kuponu');
    }
  });
});
