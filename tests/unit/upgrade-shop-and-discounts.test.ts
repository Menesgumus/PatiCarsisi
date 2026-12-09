import { describe, expect, it } from 'vitest';
import { UPGRADE_IDS } from '@/game-data/upgrades';
import {
  calculateUpgradePrice,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  ensureShopOffersForTurn,
  rehydrateGameState,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type { GameSetupConfig, GameState, PurchasedUpgradeRecord } from '@/types';

const CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function makeShoppingState(overrides: Partial<GameState> = {}): GameState {
  const base = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'shop-upgrade-test',
  });
  const seeded: GameState = {
    ...base,
    phase: 'SHOPPING',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
      tileResolved: true,
    },
    ...overrides,
  };
  return ensureShopOffersForTurn(seeded, createSequenceRng([1, 2, 3]));
}

describe('Phase 4 Upgrade Shop, Shared Quota, Investment Tiles & Discount Math', () => {
  it('enforces shared 1-purchase quota across Item Shop and Upgrade Shop (blocking both directions)', () => {
    // 1. Buying an item blocks upgrade purchase in same turn
    const s1 = makeShoppingState({
      players: {
        ...createInitialGameState(CONFIG).players,
        mones: {
          ...createInitialGameState(CONFIG).players.mones,
          cash: 80,
        },
      },
    });
    const itemOffer = s1.shop.offers[0]!;
    const afterItem = dispatchGameAction(s1, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: itemOffer.offerId,
    });
    expect(afterItem.ok).toBe(true);
    if (!afterItem.ok) return;

    const blockedUpgrade = dispatchGameAction(afterItem.state, {
      type: 'BUY_UPGRADE',
      gameId: afterItem.state.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: afterItem.state.shop.upgradeOffers[0]!.offerId,
    });
    expect(blockedUpgrade.ok).toBe(false);
    if (!blockedUpgrade.ok) expect(blockedUpgrade.errorCode).toBe('QUOTA_EXHAUSTED');

    // 2. Buying an upgrade blocks item purchase in same turn
    const s2 = makeShoppingState({
      players: {
        ...s1.players,
        mones: { ...s1.players.mones, cash: 80 },
      },
    });
    const afterUpgrade = dispatchGameAction(s2, {
      type: 'BUY_UPGRADE',
      gameId: s2.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: s2.shop.upgradeOffers[0]!.offerId,
    });
    expect(afterUpgrade.ok).toBe(true);
    if (!afterUpgrade.ok) return;

    const blockedItem = dispatchGameAction(afterUpgrade.state, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: afterUpgrade.state.shop.offers[0]!.offerId,
    });
    expect(blockedItem.ok).toBe(false);
    if (!blockedItem.ok) expect(blockedItem.errorCode).toBe('QUOTA_EXHAUSTED');
  });

  it('keeps offers fixed during turn and handles 22, 23, and 24 owned upgrades without regenerating empty 24/24 offers', () => {
    const base = createInitialGameState(CONFIG);
    for (const ownedCount of [22, 23, 24]) {
      const ownedRecords: PurchasedUpgradeRecord[] = UPGRADE_IDS.slice(0, ownedCount).map(
        (id) => ({
          upgradeId: id,
          paidPrice: 10,
          acquiredTurnNumber: 1,
          acquiredPersonalTurn: 1,
          lastTriggeredPersonalTurn: 1,
        }),
      );
      const state: GameState = {
        ...base,
        phase: 'SHOPPING',
        firstPlayerId: 'mones',
        activePlayerId: 'mones',
        turnFlags: { ...base.turnFlags, turnNumber: 2, startIncomeApplied: true, tileResolved: true },
        players: {
          ...base.players,
          mones: {
            ...base.players.mones,
            business: syncBusinessFromUpgrades(base.players.mones.business, ownedRecords),
          },
        },
      };

      const ensured = ensureShopOffersForTurn(state, createSequenceRng([1, 2, 3]));
      expect(ensured.shop.upgradeOffersInitialized).toBe(true);
      expect(ensured.shop.upgradeOffers).toHaveLength(24 - ownedCount);

      // Re-calling ensureShopOffersForTurn or rehydrate must preserve identical array and NOT regenerate
      const reEnsured = rehydrateGameState(ensured, createSequenceRng([4, 5, 6]));
      expect(reEnsured.shop.upgradeOffers).toEqual(ensured.shop.upgradeOffers);
    }
  });

  it('grants -4 PP upgrade discount on INVESTMENT tiles 6, 15, and 24 for a single turn only', () => {
    for (const targetTile of [6, 15, 24] as const) {
      const base = createInitialGameState(CONFIG);
      const moving: GameState = {
        ...base,
        phase: 'MOVING',
        firstPlayerId: 'mones',
        activePlayerId: 'mones',
        activeActionId: `mv-${targetTile}`,
        pendingMovement: {
          diceValue: 2,
          fromPosition: targetTile - 2,
          toPosition: targetTile,
          steps: [targetTile - 1, targetTile],
          passedOrLandedStart: false,
        },
        turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true },
      };
      const landed = dispatchGameAction(moving, {
        type: 'COMPLETE_MOVEMENT',
        actorId: 'mones',
        turnNumber: 1,
        actionId: `mv-${targetTile}`,
      });
      expect(landed.ok).toBe(true);
      if (!landed.ok) continue;
      expect(landed.state.turnModifiers.investmentUpgradeDiscount).toBe(4);
      expect(landed.state.shop.maxPurchasesPerTurn).toBe(1);

      // Confirm outcome -> SHOPPING -> END_TURN clears discount
      const shopping = dispatchGameAction(landed.state, {
        type: 'CONFIRM_TILE_OUTCOME',
        actorId: 'mones',
        turnNumber: 1,
      });
      expect(shopping.ok).toBe(true);
      if (!shopping.ok) continue;
      const ended = dispatchGameAction(shopping.state, {
        type: 'END_TURN',
        actorId: 'mones',
        turnNumber: 1,
      });
      expect(ended.ok).toBe(true);
      if (!ended.ok) continue;
      expect(ended.state.turnModifiers.investmentUpgradeDiscount).toBe(0);
    }
  });

  it('applies free discounts before İndirim Kuponu, blocks useless coupon, enforces mutual exclusion with Vitrin Cilası, and blocks same-turn shop items', () => {
    // 10 PP upgrade + 4 PP investment -> ceiling is 5 PP -> coupon contributes +1 PP (final 5 PP)
    const calcPartial = calculateUpgradePrice(10, 4, 0, true);
    expect(calcPartial.couponProvidesExtraBenefit).toBe(true);
    expect(calcPartial.couponDiscount).toBe(1);
    expect(calcPartial.finalPrice).toBe(5);

    // 10 PP upgrade + 4 PP investment + 5 PP card -> free already hits 5 PP ceiling -> coupon useless!
    const calcUseless = calculateUpgradePrice(10, 4, 5, true);
    expect(calcUseless.couponProvidesExtraBenefit).toBe(false);
    expect(calcUseless.finalPrice).toBe(5);

    const base = createInitialGameState(CONFIG);
    const state: GameState = {
      ...base,
      phase: 'SHOPPING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 2, startIncomeApplied: true, tileResolved: true },
      turnModifiers: { ...base.turnModifiers, investmentUpgradeDiscount: 4, upgradeDiscount: 5 },
      shop: {
        generatedForTurn: 2,
        offers: [],
        upgradeOffers: [{ offerId: 'u1', upgradeId: 'U01', purchased: false }], // price 10
        upgradeOffersInitialized: true,
        upgradeOffersOwnerId: 'mones',
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
      },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          cash: 50,
          inventory: [
            {
              instanceId: 'coupon-1',
              itemId: 'indirim-kuponu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'polish-1',
              itemId: 'vitrin-cilasi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'fresh-shop-coupon',
              itemId: 'indirim-kuponu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 2,
              acquiredSource: 'SHOP',
            },
            null,
          ],
        },
      },
    };

    // Useless coupon rejected atomically
    const uselessRes = dispatchGameAction(state, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 2,
      offerId: 'u1',
      discountCouponInstanceId: 'coupon-1',
    });
    expect(uselessRes.ok).toBe(false);
    if (!uselessRes.ok) expect(uselessRes.errorCode).toBe('COUPON_NO_BENEFIT');

    // Both coupon and polish rejected atomically
    const conflictRes = dispatchGameAction(state, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 2,
      offerId: 'u1',
      discountCouponInstanceId: 'coupon-1',
      polishItemInstanceId: 'polish-1',
    });
    expect(conflictRes.ok).toBe(false);
    if (!conflictRes.ok) expect(conflictRes.errorCode).toBe('CONFLICTING_ITEMS');

    // Same-turn shop-bought item rejected
    const freshShopRes = dispatchGameAction(state, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 2,
      offerId: 'u1',
      discountCouponInstanceId: 'fresh-shop-coupon',
    });
    expect(freshShopRes.ok).toBe(false);
    if (!freshShopRes.ok) expect(freshShopRes.errorCode).toBe('ITEM_UNUSABLE');

    // Insufficient funds with Vitrin Cilası leaves polish intact and quota untouched
    const poorPolishState: GameState = {
      ...state,
      players: {
        ...state.players,
        mones: { ...state.players.mones, cash: 2 },
      },
    };
    const failedPolish = dispatchGameAction(poorPolishState, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 2,
      offerId: 'u1',
      polishItemInstanceId: 'polish-1',
    });
    expect(failedPolish.ok).toBe(false);
    expect(poorPolishState.players.mones.inventory[1]?.itemId).toBe('vitrin-cilasi');

    // Successful Vitrin Cilası purchase grants +1 İtibar and consumes item
    const successPolish = dispatchGameAction(state, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 2,
      offerId: 'u1',
      polishItemInstanceId: 'polish-1',
    });
    expect(successPolish.ok).toBe(true);
    if (!successPolish.ok) return;
    expect(successPolish.state.players.mones.cash).toBe(45); // 50 - 5
    expect(successPolish.state.players.mones.reputation).toBe(1);
    expect(successPolish.state.players.mones.inventory[1]).toBeNull();
    expect(successPolish.state.turnFlags.optionalItemUsedThisTurn).toBe(true);
    expect(successPolish.state.shop.purchasesUsedThisTurn).toBe(1);
  });
});
