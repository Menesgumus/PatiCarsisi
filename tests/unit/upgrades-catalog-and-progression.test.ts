import { describe, expect, it } from 'vitest';
import { UPGRADE_ASSETS } from '@/game-data/assets';
import { BUSINESS_LEVEL_THRESHOLDS } from '@/game-data/economy';
import {
  UPGRADE_CATALOG,
  UPGRADE_IDS,
  UPGRADES_BY_ID,
} from '@/game-data/upgrades';
import {
  calculateBusinessValue,
  calculatePlayerScore,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  ensureShopOffersForTurn,
  getBusinessLevelInfo,
  syncBusinessFromUpgrades,
  validateBusinessUpgradeIntegrity,
} from '@/game-engine';
import type { GameSetupConfig, GameState, UpgradeId } from '@/types';

const CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function setupShoppingWithOffers(upgradeIds: UpgradeId[], cash = 100): GameState {
  const base = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'prog-test',
  });
  return {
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
    shop: {
      generatedForTurn: 1,
      offers: [],
      upgradeOffers: upgradeIds.map((id, idx) => ({
        offerId: `uo-${idx + 1}-${id}`,
        upgradeId: id,
        purchased: false,
      })),
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: 'mones',
      purchasesUsedThisTurn: 0,
      maxPurchasesPerTurn: 1,
    },
    players: {
      ...base.players,
      mones: {
        ...base.players.mones,
        cash,
      },
    },
  };
}

describe('Phase 4 Upgrade Catalog, Progression & Integrity', () => {
  it('defines 24 unique upgrades with exact asset manifest specs and prices', () => {
    expect(UPGRADE_CATALOG).toHaveLength(24);
    expect(new Set(UPGRADE_IDS).size).toBe(24);
    expect(UPGRADES_BY_ID.U01.basePrice).toBe(10);
    expect(UPGRADES_BY_ID.U15.basePrice).toBe(24);
    expect(UPGRADES_BY_ID.U24.basePrice).toBe(32);

    for (const upgrade of UPGRADE_CATALOG) {
      expect(UPGRADE_ASSETS[upgrade.id]?.path).toBe(
        `/assets/upgrades/${upgrade.id.toLowerCase()}.webp`,
      );
      expect(upgrade.basePrice).toBeGreaterThanOrEqual(10);
    }
  });

  it('enforces exact 5-level thresholds and separates Level 5 from 24/24 completion', () => {
    expect(BUSINESS_LEVEL_THRESHOLDS).toHaveLength(5);

    const cases: Array<[number, number, string, boolean, boolean]> = [
      [0, 1, 'Minik Dükkân', false, false],
      [1, 1, 'Minik Dükkân', false, false],
      [2, 2, 'Mahalle Dükkânı', false, false],
      [3, 2, 'Mahalle Dükkânı', false, false],
      [4, 3, 'Popüler İşletme', false, false],
      [6, 3, 'Popüler İşletme', false, false],
      [7, 4, 'Çarşının Gözdesi', false, false],
      [9, 4, 'Çarşının Gözdesi', false, false],
      [10, 5, 'Çarşının Yıldızı', true, false],
      [23, 5, 'Çarşının Yıldızı', true, false],
      [24, 5, 'Çarşının Yıldızı', true, true],
    ];

    for (const [count, level, levelName, isMaxLevel, isAll] of cases) {
      const info = getBusinessLevelInfo(count);
      expect(info.level).toBe(level);
      expect(info.levelName).toBe(levelName);
      expect(info.isMaxLevel).toBe(isMaxLevel);
      expect(info.isAllUpgradesCompleted).toBe(isAll);
    }
  });

  it('derives all business fields atomically from purchasedUpgrades and rejects tampered records', () => {
    const base = createInitialGameState(CONFIG);
    const biz = syncBusinessFromUpgrades(base.players.mones.business, [
      {
        upgradeId: 'U01',
        paidPrice: 7,
        acquiredTurnNumber: 1,
        acquiredPersonalTurn: 1,
        lastTriggeredPersonalTurn: 1,
      },
      {
        upgradeId: 'U02',
        paidPrice: 9,
        acquiredTurnNumber: 3,
        acquiredPersonalTurn: 2,
        lastTriggeredPersonalTurn: 2,
      },
    ]);

    expect(biz.level).toBe(2);
    expect(biz.purchasedUpgradeIds).toEqual(['U01', 'U02']);
    expect(biz.totalUpgradeInvestment).toBe(16);
    expect(biz.activePassiveIds).toEqual(['U01']); // U02 has instant rep only
    expect(validateBusinessUpgradeIntegrity(biz, 3, 2).valid).toBe(true);

    // Reject duplicate upgradeId
    const dupRes = validateBusinessUpgradeIntegrity(
      {
        ...biz,
        purchasedUpgrades: [...biz.purchasedUpgrades, biz.purchasedUpgrades[0]!],
      },
      3,
      2,
    );
    expect(dupRes.valid).toBe(false);

    // Reject negative or above-catalog paidPrice
    const negRes = validateBusinessUpgradeIntegrity(
      {
        ...biz,
        purchasedUpgrades: [
          { ...biz.purchasedUpgrades[0]!, paidPrice: -1 },
          biz.purchasedUpgrades[1]!,
        ],
      },
      3,
      2,
    );
    expect(negRes.valid).toBe(false);

    const overPriceRes = validateBusinessUpgradeIntegrity(
      {
        ...biz,
        purchasedUpgrades: [
          { ...biz.purchasedUpgrades[0]!, paidPrice: 99 },
          biz.purchasedUpgrades[1]!,
        ],
      },
      3,
      2,
    );
    expect(overPriceRes.valid).toBe(false);

    // Reject future turn or future personal turn
    expect(validateBusinessUpgradeIntegrity(biz, 2, 2).valid).toBe(false);
    expect(validateBusinessUpgradeIntegrity(biz, 3, 1).valid).toBe(false);

    // Reject inconsistent totalUpgradeInvestment, level, or unowned passive
    expect(
      validateBusinessUpgradeIntegrity(
        { ...biz, totalUpgradeInvestment: 99 },
        3,
        2,
      ).valid,
    ).toBe(false);
    expect(
      validateBusinessUpgradeIntegrity({ ...biz, level: 5 }, 3, 2).valid,
    ).toBe(false);
    expect(
      validateBusinessUpgradeIntegrity(
        { ...biz, activePassiveIds: ['U01', 'U15'] },
        3,
        2,
      ).valid,
    ).toBe(false);
  });

  it('computes business value by summing actual paidPrices first and flooring once (7 + 9 = 16 -> 9)', () => {
    const base = createInitialGameState(CONFIG);
    const biz = syncBusinessFromUpgrades(base.players.mones.business, [
      {
        upgradeId: 'U01',
        paidPrice: 7,
        acquiredTurnNumber: 1,
        acquiredPersonalTurn: 1,
        lastTriggeredPersonalTurn: 1,
      },
      {
        upgradeId: 'U02',
        paidPrice: 9,
        acquiredTurnNumber: 2,
        acquiredPersonalTurn: 2,
        lastTriggeredPersonalTurn: 2,
      },
    ]);
    expect(biz.totalUpgradeInvestment).toBe(16);
    expect(calculateBusinessValue(biz.totalUpgradeInvestment)).toBe(9);

    const player = {
      ...base.players.mones,
      cash: 40,
      reputation: 2,
      business: biz,
    };
    // Score = 40 + 9 + (2 * 5) = 59 (no extra level bonus)
    expect(calculatePlayerScore(player)).toBe(59);
  });

  it('rejects duplicate ownership, insufficient funds, and unauthorized actors on BUY_UPGRADE atomically', () => {
    const state = setupShoppingWithOffers(['U01', 'U02', 'U03'], 15);
    const bought = dispatchGameAction(state, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: 'uo-1-U01',
    });
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.players.mones.cash).toBe(5);
    expect(bought.state.players.mones.business.purchasedUpgradeIds).toEqual(['U01']);

    // Force quota reset on a new turn trying to buy already-owned U01
    const nextTurnWithOwnedOffer = ensureShopOffersForTurn(
      {
        ...bought.state,
        turnFlags: { ...bought.state.turnFlags, turnNumber: 3 },
        shop: {
          ...bought.state.shop,
          generatedForTurn: 3,
          purchasesUsedThisTurn: 0,
          upgradeOffers: [
            { offerId: 'fake-owned', upgradeId: 'U01', purchased: false },
            { offerId: 'expensive-u24', upgradeId: 'U24', purchased: false },
          ],
          upgradeOffersInitialized: true,
          upgradeOffersOwnerId: 'mones',
        },
      },
      createSequenceRng([1, 2, 3]),
    );

    const dupBuy = dispatchGameAction(nextTurnWithOwnedOffer, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 3,
      offerId: 'fake-owned',
    });
    expect(dupBuy.ok).toBe(false);
    if (!dupBuy.ok) expect(dupBuy.errorCode).toBe('UPGRADE_ALREADY_OWNED');

    const poorBuy = dispatchGameAction(nextTurnWithOwnedOffer, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'mones',
      turnNumber: 3,
      offerId: 'expensive-u24',
    });
    expect(poorBuy.ok).toBe(false);
    if (!poorBuy.ok) expect(poorBuy.errorCode).toBe('INSUFFICIENT_FUNDS');
    expect(nextTurnWithOwnedOffer.players.mones.cash).toBe(5);

    const wrongActor = dispatchGameAction(state, {
      type: 'BUY_UPGRADE',
      gameId: state.gameId,
      actorId: 'pril',
      turnNumber: 1,
      offerId: 'uo-1-U01',
    });
    expect(wrongActor.ok).toBe(false);
    if (!wrongActor.ok) expect(wrongActor.errorCode).toBe('UNAUTHORIZED_PLAYER');
  });
});
