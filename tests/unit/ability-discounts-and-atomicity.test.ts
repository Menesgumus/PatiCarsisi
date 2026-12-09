import { describe, expect, it } from 'vitest';
import { ITEMS_BY_ID } from '@/game-data/items';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  calculateShopItemPrice,
  calculateUpgradePrice,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  ensureShopOffersForTurn,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type { BusinessId, GameSetupConfig, GameState } from '@/types';

function makeShopping(monesBiz: BusinessId): GameState {
  const config: GameSetupConfig = {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: 'pati-kafe' },
    },
  };
  const base = createInitialGameState(config, createSequenceRng([1, 2, 3]), {
    gameId: 'discount-atomicity-game',
  });
  return ensureShopOffersForTurn(
    {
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
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          cash: 80,
        },
      },
    },
    createSequenceRng([1, 2, 3]),
  );
}

describe('Phase 5 Ability Discounts, Order, 50% Cap & Transactional Atomicity', () => {
  it('enforces exact 4-step discount order and Math.ceil(basePrice/2) cap on both stores', () => {
    // Base price 15 -> maxAllowedDiscount = ceil(15 * 0.5) = 8 -> minFinal = 7
    const upgradeCalc = calculateUpgradePrice(15, 4, 0, true, true);
    expect(upgradeCalc.maxAllowedDiscount).toBe(8);
    expect(upgradeCalc.investmentDiscount).toBe(4);
    expect(upgradeCalc.abilityDiscount).toBe(4); // remaining headroom 4 -> hits cap 8!
    expect(upgradeCalc.abilityProvidesExtraBenefit).toBe(true);
    expect(upgradeCalc.couponDiscount).toBe(0);
    expect(upgradeCalc.couponProvidesExtraBenefit).toBe(false);
    expect(upgradeCalc.finalPrice).toBe(7);

    // Base price 24 -> maxAllowedDiscount = 12: invest 2 -> ability 7 -> coupon 3
    const stackedUpgrade = calculateUpgradePrice(24, 2, 0, true, true);
    expect(stackedUpgrade.maxAllowedDiscount).toBe(12);
    expect(stackedUpgrade.investmentDiscount).toBe(2);
    expect(stackedUpgrade.abilityDiscount).toBe(7);
    expect(stackedUpgrade.couponDiscount).toBe(3);
    expect(stackedUpgrade.couponProvidesExtraBenefit).toBe(true);
    expect(stackedUpgrade.finalPrice).toBe(12);

    // Item Shop: Base price 9 -> maxAllowedDiscount = ceil(9 * 0.5) = 5 -> minFinal = 4
    // Permanent U10 (-2) -> ability (-3) -> coupon (0)
    const itemCalc = calculateShopItemPrice(9, 0, true, 0, 2, true);
    expect(itemCalc.maxAllowedDiscount).toBe(5);
    expect(itemCalc.permanentItemDiscount).toBe(2);
    expect(itemCalc.abilityDiscount).toBe(3);
    expect(itemCalc.abilityProvidesExtraBenefit).toBe(true);
    expect(itemCalc.couponDiscount).toBe(0);
    expect(itemCalc.couponProvidesExtraBenefit).toBe(false);
    expect(itemCalc.finalPrice).toBe(4);
  });

  it('allows Okuma Kulübü in Upgrade Shop, records paidPrice, pairs with Vitrin Cilası, and preserves atomicity on errors', () => {
    const base = makeShopping('minik-kitapci');
    const offer = base.shop.upgradeOffers[0]!;
    const basePrice = UPGRADES_BY_ID[offer.upgradeId].basePrice;
    const expectedPrice = Math.max(Math.ceil(basePrice / 2), basePrice - 7);

    // 1. Insufficient cash must NOT consume signatureAbility
    const lowCash: GameState = {
      ...base,
      players: {
        ...base.players,
        mones: { ...base.players.mones, cash: 1 },
      },
    };
    const failedCash = dispatchGameAction(lowCash, {
      type: 'BUY_UPGRADE',
      gameId: lowCash.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: offer.offerId,
      useBusinessAbility: true,
    });
    expect(failedCash.ok).toBe(false);
    if (!failedCash.ok) expect(failedCash.errorCode).toBe('INSUFFICIENT_FUNDS');
    expect(lowCash.players.mones.business.signatureAbility.abilityUsed).toBe(false);

    // 2. Pair Okuma Kulübü + Vitrin Cilası cleanly
    const withPolish: GameState = {
      ...base,
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          inventory: [
            {
              instanceId: 'polish-1',
              itemId: 'vitrin-cilasi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'REWARD',
            },
            null,
            null,
            null,
          ],
        },
      },
    };
    const res = dispatchGameAction(withPolish, {
      type: 'BUY_UPGRADE',
      gameId: withPolish.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: offer.offerId,
      polishItemInstanceId: 'polish-1',
      useBusinessAbility: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const p = res.state.players.mones;
    expect(p.cash).toBe(80 - expectedPrice);
    expect(p.reputation).toBe(withPolish.players.mones.reputation + 1); // +1 from Vitrin Cilası
    expect(p.business.signatureAbility.abilityUsed).toBe(true);
    expect(p.business.totalUpgradeInvestment).toBe(expectedPrice);
    const updatedOffer = res.state.shop.upgradeOffers.find((o) => o.offerId === offer.offerId);
    expect(updatedOffer?.purchased).toBe(true);
    expect(updatedOffer?.paidPrice).toBe(expectedPrice);
  });

  it('rejects zero-benefit ability usage (ABILITY_NO_BENEFIT) without consuming ability or coupon', () => {
    const base = makeShopping('minik-kitapci');
    const offer = base.shop.upgradeOffers[0]!;
    const basePrice = UPGRADES_BY_ID[offer.upgradeId].basePrice;
    const saturatedState: GameState = {
      ...base,
      turnModifiers: {
        ...base.turnModifiers,
        upgradeDiscount: basePrice,
      },
    };

    const res = dispatchGameAction(saturatedState, {
      type: 'BUY_UPGRADE',
      gameId: saturatedState.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: offer.offerId,
      useBusinessAbility: true,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errorCode).toBe('ABILITY_NO_BENEFIT');
    expect(saturatedState.players.mones.business.signatureAbility.abilityUsed).toBe(false);

    // Also test Item Shop: Pati Butik with U10 + market discount saturating cheap item (pazar-kuponu price = 6 -> U10 (-2) + market (-1) reaches 50% cap 3)
    const butikBase = makeShopping('pati-butik');
    const withU10 = syncBusinessFromUpgrades(butikBase.players.mones.business, [
      {
        upgradeId: 'U10',
        paidPrice: 12,
        acquiredTurnNumber: 0,
        acquiredPersonalTurn: 0,
        lastTriggeredPersonalTurn: 0,
      },
    ]);
    const itemSaturated: GameState = {
      ...butikBase,
      players: {
        ...butikBase.players,
        mones: { ...butikBase.players.mones, business: withU10 },
      },
      turnModifiers: {
        ...butikBase.turnModifiers,
        marketItemDiscount: 1,
      },
      shop: {
        ...butikBase.shop,
        offers: [{ offerId: 'cheap-offer', itemId: 'pazar-kuponu', purchased: false }],
      },
    };
    const itemNoBen = dispatchGameAction(itemSaturated, {
      type: 'BUY_SHOP_ITEM',
      gameId: itemSaturated.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'cheap-offer',
      useBusinessAbility: true,
    });
    expect(itemNoBen.ok).toBe(false);
    if (!itemNoBen.ok) expect(itemNoBen.errorCode).toBe('ABILITY_NO_BENEFIT');
  });

  it('requires inventory replacement when buying with Özel Tasarım on 4/4 inventory, keeps public log item-private, and rejects wrong-store abilities', () => {
    const base = makeShopping('pati-butik');
    const fullInvState: GameState = {
      ...base,
      shop: {
        ...base.shop,
        offers: [{ offerId: 'o-full', itemId: 'vitrin-cilasi', purchased: false }],
      },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          inventory: [
            { instanceId: 'i1', itemId: 'semsiye', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i2', itemId: 'pazar-kuponu', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i3', itemId: 'sigorta-policesi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i4', itemId: 'tamir-cantasi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
          ],
        },
      },
    };

    const missingReplace = dispatchGameAction(fullInvState, {
      type: 'BUY_SHOP_ITEM',
      gameId: fullInvState.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o-full',
      useBusinessAbility: true,
    });
    expect(missingReplace.ok).toBe(false);
    if (!missingReplace.ok) expect(missingReplace.errorCode).toBe('INVENTORY_FULL');
    expect(fullInvState.players.mones.business.signatureAbility.abilityUsed).toBe(false);

    // Wrong store: trying Özel Tasarım in Upgrade Shop fails
    const wrongStore = dispatchGameAction(fullInvState, {
      type: 'BUY_UPGRADE',
      gameId: fullInvState.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: fullInvState.shop.upgradeOffers[0]!.offerId,
      useBusinessAbility: true,
    });
    expect(wrongStore.ok).toBe(false);
    if (!wrongStore.ok) expect(wrongStore.errorCode).toBe('ABILITY_UNAVAILABLE');

    const expectedItemPrice = calculateShopItemPrice(
      ITEMS_BY_ID['vitrin-cilasi'].price,
      0,
      false,
      0,
      0,
      true,
    ).finalPrice;

    const bought = dispatchGameAction(fullInvState, {
      type: 'BUY_SHOP_ITEM',
      gameId: fullInvState.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'o-full',
      replaceInstanceId: 'i2',
      useBusinessAbility: true,
    });
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;

    expect(bought.state.players.mones.cash).toBe(80 - expectedItemPrice);
    expect(bought.state.players.mones.business.signatureAbility.abilityUsed).toBe(true);
    const updatedShopOffer = bought.state.shop.offers.find((o) => o.offerId === 'o-full');
    expect(updatedShopOffer?.paidPrice).toBe(expectedItemPrice);

    const recentLogs = bought.state.history.slice(-2);
    const publicLog = recentLogs.find((h) => h.visibility === 'PUBLIC');
    const privateLog = recentLogs.find((h) => h.visibility === 'PRIVATE');
    expect(publicLog?.message).toContain('Özel Tasarım');
    expect(publicLog?.message).not.toContain('Vitrin Cilası');
    expect(privateLog?.message).toContain('Vitrin Cilası');
  });
});
