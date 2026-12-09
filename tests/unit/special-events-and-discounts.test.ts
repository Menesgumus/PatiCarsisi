import { describe, expect, it } from 'vitest';
import {
  calculateShopItemPrice,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  doesCouponProvideExtraBenefit,
} from '@/game-engine';
import type { GameSetupConfig, GameState } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function setupMovementToTile(
  position: number,
  diceValue: number,
  options?: { cardItemDiscount?: number },
): GameState {
  const base = createInitialGameState(TEST_CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'event-test-game',
  });
  return {
    ...base,
    phase: 'MOVING',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    activeActionId: 'move-t1',
    lastDiceRoll: diceValue,
    pendingMovement: {
      diceValue,
      fromPosition: position,
      toPosition: (position + diceValue) % 28,
      steps: Array.from({ length: diceValue }, (_, idx) => (position + idx + 1) % 28),
      passedOrLandedStart: false,
    },
    turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true },
    turnModifiers: {
      ...base.turnModifiers,
      cardItemDiscount: options?.cardItemDiscount ?? 0,
    },
  };
}

describe('Phase 3 Special Events & Card Discounts', () => {
  it('resolves Tile 9 Çiçek Festivali atomically (+6 PP active, +3 PP opponent) without consuming decks', () => {
    const moving = setupMovementToTile(7, 2); // lands on Tile 9
    const initialChanceLen = moving.decks.chanceDrawPile.length;
    const initialRewardLen = moving.decks.rewardDrawPile.length;

    const landed = dispatchGameAction(moving, {
      type: 'COMPLETE_MOVEMENT',
      gameId: 'event-test-game',
      actorId: 'mones',
      turnNumber: 1,
      actionId: 'move-t1',
    });
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;

    expect(landed.state.phase).toBe('RESOLVING_TILE');
    expect(landed.state.players.mones.cash).toBe(51); // 45 + 6
    expect(landed.state.players.pril.cash).toBe(48); // 45 + 3
    expect(landed.state.decks.chanceDrawPile).toHaveLength(initialChanceLen);
    expect(landed.state.decks.rewardDrawPile).toHaveLength(initialRewardLen);
  });

  it('resolves Tile 23 Gece Pazarı choice (+8 PP or +1 Reputation) without consuming decks or allowing premature END_TURN', () => {
    const moving = setupMovementToTile(21, 2); // lands on Tile 23
    const landed = dispatchGameAction(moving, {
      type: 'COMPLETE_MOVEMENT',
      gameId: 'event-test-game',
      actorId: 'mones',
      turnNumber: 1,
      actionId: 'move-t1',
    });
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;

    expect(landed.state.phase).toBe('AWAITING_CHOICE');
    expect(landed.state.pendingChoice?.type).toBe('EVENT_CHOICE');

    const earlyEnd = dispatchGameAction(landed.state, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(earlyEnd.ok).toBe(false);

    const choseRep = dispatchGameAction(landed.state, {
      type: 'SUBMIT_CHOICE',
      actorId: 'mones',
      turnNumber: 1,
      optionId: 'reputation',
    });
    expect(choseRep.ok).toBe(true);
    if (choseRep.ok) {
      expect(choseRep.state.players.mones.reputation).toBe(1);
      expect(choseRep.state.phase).toBe('SHOPPING');
    }
  });

  it('prioritizes free card + market discounts before Pazar Kuponu within ceil(basePrice / 2) and clears at turn end', () => {
    // Item 8 PP (ceil(8/2) = 4 PP max): Card 4 PP already hits max -> coupon gives 0 extra benefit
    const cardMax = calculateShopItemPrice(8, 0, true, 4);
    expect(cardMax.cardDiscount).toBe(4);
    expect(cardMax.couponDiscount).toBe(0);
    expect(cardMax.finalPrice).toBe(4);
    expect(doesCouponProvideExtraBenefit(8, 0, 4)).toBe(false);

    // Item 12 PP (ceil(12/2) = 6 PP max): Market 3 PP + Card 4 PP -> capped at 6 PP free!
    const combinedFree = calculateShopItemPrice(12, 3, true, 4);
    expect(combinedFree.totalDiscount).toBe(6);
    expect(combinedFree.finalPrice).toBe(6);
    expect(combinedFree.couponProvidesExtraBenefit).toBe(false);

    // Item 11 PP (ceil(11/2) = 6 PP max): Card 4 PP -> remaining max 2 PP -> Coupon adds 2 PP -> finalPrice 5 PP
    const couponPartial = calculateShopItemPrice(11, 0, true, 4);
    expect(couponPartial.cardDiscount).toBe(4);
    expect(couponPartial.couponDiscount).toBe(2);
    expect(couponPartial.finalPrice).toBe(5);
    expect(couponPartial.couponProvidesExtraBenefit).toBe(true);

    // Clear turnModifiers on END_TURN
    const base = createInitialGameState(TEST_CONFIG);
    const shopping: GameState = {
      ...base,
      phase: 'SHOPPING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true, tileResolved: true },
      turnModifiers: {
        ...base.turnModifiers,
        marketItemDiscount: 3,
        cardItemDiscount: 4,
      },
    };
    const ended = dispatchGameAction(shopping, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(ended.ok).toBe(true);
    if (ended.ok) {
      expect(ended.state.turnModifiers.marketItemDiscount).toBe(0);
      expect(ended.state.turnModifiers.cardItemDiscount).toBe(0);
      expect(ended.state.lastDiceRoll).toBeNull();
    }
  });
});
