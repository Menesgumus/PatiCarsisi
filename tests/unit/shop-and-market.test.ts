import { describe, expect, it } from 'vitest';
import { ITEMS_BY_ID } from '@/game-data/items';
import {
  calculateShopItemPrice,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  doesCouponProvideExtraBenefit,
  generateShopOffers,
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

describe('Phase 2 Shop, Market Discount & Pazar Kuponu Mechanics', () => {
  it('generates 3 unique ACTIVE shop offers across all 20 active items', () => {
    const offers = generateShopOffers(1, createSequenceRng([1, 1, 1]));
    expect(offers).toHaveLength(3);
    const ids = offers.map((o) => o.itemId);
    expect(new Set(ids).size).toBe(3);
    for (const id of ids) {
      expect(ITEMS_BY_ID[id].availability).toBe('ACTIVE');
    }
  });

  it('caps combined Market + Pazar Kuponu discount at ceil(basePrice / 2) and blocks non-beneficial coupon use', () => {
    // 4 PP Takas Fişi with no market discount -> ceil(4/2) = 2 PP -> coupon gives 2 PP -> finalPrice 2 PP
    const cheapNoMarket = calculateShopItemPrice(4, 0, true);
    expect(cheapNoMarket.totalDiscount).toBe(2);
    expect(cheapNoMarket.finalPrice).toBe(2);
    expect(cheapNoMarket.couponProvidesExtraBenefit).toBe(true);

    // 6 PP item WITH -3 PP Market discount -> max discount ceil(6/2) = 3 PP already reached!
    expect(doesCouponProvideExtraBenefit(6, 3)).toBe(false);
    const cappedWithMarket = calculateShopItemPrice(6, 3, true);
    expect(cappedWithMarket.totalDiscount).toBe(3);
    expect(cappedWithMarket.finalPrice).toBe(3);
    expect(cappedWithMarket.couponProvidesExtraBenefit).toBe(false);

    // 7 PP item WITH -3 PP Market discount -> max discount ceil(7/2) = 4 PP -> coupon gives +1 PP -> finalPrice 3 PP
    expect(doesCouponProvideExtraBenefit(7, 3)).toBe(true);
    const extraWithMarket = calculateShopItemPrice(7, 3, true);
    expect(extraWithMarket.marketDiscount).toBe(3);
    expect(extraWithMarket.couponDiscount).toBe(1);
    expect(extraWithMarket.finalPrice).toBe(3);
  });

  it('grants -3 PP market discount when landing on MARKET tiles (3, 11, 20)', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const preRoll: GameState = {
      ...base,
      phase: 'PRE_ROLL',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true },
      players: {
        ...base.players,
        mones: { ...base.players.mones, position: 2 },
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
    const landed = dispatchGameAction(m.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: m.state.activeActionId!,
    });
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;
    expect(landed.state.turnModifiers.marketItemDiscount).toBe(3);

    const shopping = dispatchGameAction(landed.state, {
      type: 'CONFIRM_TILE_OUTCOME',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(shopping.ok).toBe(true);
    if (!shopping.ok) return;
    expect(shopping.state.phase).toBe('SHOPPING');
    expect(shopping.state.shop.offers).toHaveLength(3);
  });

  it('allows buying with Pazar Kuponu on full 4/4 inventory without replacement and preserves atomic limits on failure', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const shoppingState: GameState = {
      ...base,
      phase: 'SHOPPING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: {
        ...base.turnFlags,
        turnNumber: 1,
        startIncomeApplied: true,
        tileResolved: true,
        optionalItemUsedThisTurn: false,
      },
      shop: {
        generatedForTurn: 1,
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
        upgradeOffers: [],
        upgradeOffersInitialized: false,
        upgradeOffersOwnerId: null,
        offers: [
          { offerId: 'o1', itemId: 'sans-tilsimi', purchased: false }, // price 8
          { offerId: 'o2', itemId: 'semsiye', purchased: false }, // price 6
          { offerId: 'o3', itemId: 'altin-kurdele', purchased: false }, // price 13
        ],
      },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          cash: 3, // Insufficient for 8 - 4 = 4 PP
          inventory: [
            makeItem('c1', 'pazar-kuponu'),
            makeItem('s2', 'tamir-cantasi'),
            makeItem('s3', 'semsiye'),
            makeItem('s4', 'kurabiye-kutusu'),
          ],
        },
      },
    };

    // 1. Insufficient funds -> atomic rejection, coupon NOT consumed, optional flag NOT touched
    const tooPoor = dispatchGameAction(shoppingState, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o1',
      couponInstanceId: 'c1',
    });
    expect(tooPoor.ok).toBe(false);
    if (!tooPoor.ok) expect(tooPoor.errorCode).toBe('INSUFFICIENT_FUNDS');

    // 2. With 10 PP and 4/4 inventory + Pazar Kuponu -> succeeds WITHOUT replaceInstanceId!
    const wealthy: GameState = {
      ...shoppingState,
      players: {
        ...shoppingState.players,
        mones: { ...shoppingState.players.mones, cash: 10 },
      },
    };
    const bought = dispatchGameAction(wealthy, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o1',
      couponInstanceId: 'c1',
    });
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.players.mones.cash).toBe(6); // 10 - (8 - 4) = 6
    expect(bought.state.players.mones.inventory[0]?.itemId).toBe('sans-tilsimi');
    expect(bought.state.turnFlags.optionalItemUsedThisTurn).toBe(true);
    expect(bought.state.shop.purchasesUsedThisTurn).toBe(1);

    // 3. Second purchase in same turn rejected
    const secondBuy = dispatchGameAction(bought.state, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o2',
      replaceInstanceId: 's2',
    });
    expect(secondBuy.ok).toBe(false);
    if (!secondBuy.ok) expect(secondBuy.errorCode).toBe('QUOTA_EXHAUSTED');
  });

  it('blocks Pazar Kuponu when optionalItemUsedThisTurn is already true and handles explicit slot replacement', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const state: GameState = {
      ...base,
      phase: 'SHOPPING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: {
        ...base.turnFlags,
        turnNumber: 1,
        startIncomeApplied: true,
        tileResolved: true,
        optionalItemUsedThisTurn: true,
      },
      shop: {
        generatedForTurn: 1,
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
        upgradeOffers: [],
        upgradeOffersInitialized: false,
        upgradeOffersOwnerId: null,
        offers: [
          { offerId: 'o1', itemId: 'sans-tilsimi', purchased: false },
          { offerId: 'o2', itemId: 'semsiye', purchased: false },
          { offerId: 'o3', itemId: 'altin-kurdele', purchased: false },
        ],
      },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          cash: 30,
          inventory: [
            makeItem('c1', 'pazar-kuponu'),
            makeItem('s2', 'tamir-cantasi'),
            makeItem('s3', 'semsiye'),
            makeItem('s4', 'kurabiye-kutusu'),
          ],
        },
      },
    };

    const blockedCoupon = dispatchGameAction(state, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o1',
      couponInstanceId: 'c1',
    });
    expect(blockedCoupon.ok).toBe(false);
    if (!blockedCoupon.ok) expect(blockedCoupon.errorCode).toBe('ITEM_UNUSABLE');

    const missingReplace = dispatchGameAction(state, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o1',
    });
    expect(missingReplace.ok).toBe(false);
    if (!missingReplace.ok) expect(missingReplace.errorCode).toBe('INVENTORY_FULL');

    const replaced = dispatchGameAction(state, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o2',
      replaceInstanceId: 's2',
    });
    expect(replaced.ok).toBe(true);
    if (!replaced.ok) return;
    expect(replaced.state.players.mones.cash).toBe(24);
    expect(replaced.state.players.mones.inventory[1]?.itemId).toBe('semsiye');
  });
});
