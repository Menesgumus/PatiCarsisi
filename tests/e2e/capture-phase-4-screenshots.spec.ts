import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { REWARD_CARD_IDS } from '@/game-data/reward-cards';
import { createInitialBusinessAbilityState } from '@/game-data/business-abilities';
import { UPGRADE_IDS, UPGRADES_BY_ID } from '@/game-data/upgrades';
import { syncBusinessFromUpgrades } from '@/game-engine/business-progression';
import type { PurchasedUpgradeRecord, UpgradeId } from '@/types';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-4');
const SAVE_KEY = 'pati_carsisi_save_v1';

function buildRecords(ids: readonly UpgradeId[]): PurchasedUpgradeRecord[] {
  return ids.map((id) => ({
    upgradeId: id,
    paidPrice: UPGRADES_BY_ID[id].basePrice,
    acquiredTurnNumber: 1,
    acquiredPersonalTurn: 1,
    lastTriggeredPersonalTurn: 1,
  }));
}

function makeEnvelope(overrides: Record<string, unknown> = {}) {
  const monesUpgrades = (overrides.monesUpgrades as UpgradeId[] | undefined) ?? [];
  const monesBusiness = syncBusinessFromUpgrades(
    {
      id: 'pati-kafe',
      level: 1,
      purchasedUpgrades: [],
      purchasedUpgradeIds: [],
      totalUpgradeInvestment: 0,
      activePassiveIds: [],
      signatureAbility: createInitialBusinessAbilityState(),
    },
    buildRecords(monesUpgrades),
  );

  const prilUpgrades = (overrides.prilUpgrades as UpgradeId[] | undefined) ?? [];
  const prilBusiness = syncBusinessFromUpgrades(
    {
      id: 'miyav-pastanesi',
      level: 1,
      purchasedUpgrades: [],
      purchasedUpgradeIds: [],
      totalUpgradeInvestment: 0,
      activePassiveIds: [],
      signatureAbility: createInitialBusinessAbilityState(),
    },
    buildRecords(prilUpgrades),
  );

  const ownedMonesSet = new Set(monesUpgrades);
  const dynamicOffers = UPGRADE_IDS.filter((id) => !ownedMonesSet.has(id))
    .slice(0, 3)
    .map((id, idx) => ({
      offerId: `shot-u-${idx + 1}-${id}`,
      upgradeId: id,
      purchased: false,
    }));

  const state: Record<string, unknown> = {
    version: 4,
    gameId: 'shot-p4-game',
    mode: 'classic',
    maxRounds: 24,
    phase: 'SHOPPING',
    round: 5,
    turnIndexInRound: 0,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    players: {
      mones: {
        id: 'mones',
        name: 'Mönes',
        characterId: 'tarcin',
        business: monesBusiness,
        cash: (overrides.monesCash as number | undefined) ?? 64,
        reputation: (overrides.monesRep as number | undefined) ?? 3,
        position: 6,
        inventory: [
          {
            instanceId: 'm-1',
            itemId: 'indirim-kuponu',
            acquiredAtRound: 1,
            acquiredAtTurnNumber: 0,
            acquiredSource: 'STARTER',
          },
          {
            instanceId: 'm-2',
            itemId: 'vitrin-cilasi',
            acquiredAtRound: 1,
            acquiredAtTurnNumber: 0,
            acquiredSource: 'STARTER',
          },
          {
            instanceId: 'm-3',
            itemId: 'sans-tilsimi',
            acquiredAtRound: 1,
            acquiredAtTurnNumber: 0,
            acquiredSource: 'STARTER',
          },
          null,
        ],
        turnsCompleted: 4,
      },
      pril: {
        id: 'pril',
        name: 'Pril',
        characterId: 'pamuk',
        business: prilBusiness,
        cash: 48,
        reputation: 2,
        position: 14,
        inventory: [null, null, null, null],
        turnsCompleted: 4,
      },
    },
    startingRoll: {
      attempt: 1,
      rolls: { mones: 6, pril: 3 },
      activeRoller: 'pril',
      pendingRoll: null,
      isAnimatingRoll: false,
      isTie: false,
      winnerId: 'mones',
    },
    activeActionId: null,
    lastDiceRoll: 4,
    diceState: {
      originalRoll: 4,
      effectiveRoll: 4,
      doubleDiceOptions: null,
      modifiedByItemId: null,
    },
    lastLandedTileIndex: 6,
    pendingMovement: null,
    pendingCard: null,
    pendingChoice: null,
    pendingExpense: null,
    lastTileOutcome: null,
    turnFlags: {
      turnNumber: 9,
      startIncomeApplied: true,
      startPassBonusApplied: false,
      tileResolved: true,
      cardResolved: true,
      legacyTurnCompatMode: false,
      optionalItemUsedThisTurn: false,
      defenseItemUsedThisTurn: false,
      diceModifierUsedThisTurn: false,
    },
    turnModifiers: {
      doubleDiceActive: false,
      incomeTileCashBonus: 0,
      incomeTileReputationBonus: 0,
      startPassBonus: 0,
      marketItemDiscount: 0,
      cardItemDiscount: 0,
      upgradeDiscount: (overrides.cardUpgradeDiscount as number | undefined) ?? 0,
      investmentUpgradeDiscount:
        (overrides.investmentDiscount as number | undefined) ?? 0,
    },
    shop: {
      generatedForTurn: 9,
      offers: [
        { offerId: 's-1', itemId: 'sans-tilsimi', purchased: false },
        { offerId: 's-2', itemId: 'semsiye', purchased: false },
        { offerId: 's-3', itemId: 'kurabiye-kutusu', purchased: false },
      ],
      upgradeOffers: dynamicOffers,
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: 'mones',
      purchasesUsedThisTurn: 0,
      maxPurchasesPerTurn: 1,
    },
    nextInstanceSeq: 15,
    decks: {
      chanceInitialized: true,
      rewardInitialized: true,
      chanceDrawPile: [...CHANCE_CARD_IDS],
      chanceDiscardPile: [],
      rewardDrawPile: [...REWARD_CARD_IDS],
      rewardDiscardPile: [],
    },
    endlessFinishRequestedBy: null,
    winnerId: null,
    history: [
      {
        id: 'log-1',
        round: 5,
        turnNumber: 9,
        actorId: 'mones',
        message: 'Mönes Yatırım karesine geldi: Geliştirmelerde -4 PP indirim!',
        visibility: 'PUBLIC',
      },
    ],
  };

  for (const [k, v] of Object.entries(overrides)) {
    if (
      [
        'monesUpgrades',
        'prilUpgrades',
        'monesCash',
        'monesRep',
        'cardUpgradeDiscount',
        'investmentDiscount',
      ].includes(k)
    ) {
      continue;
    }
    state[k] = v;
  }

  return {
    schemaVersion: 4,
    revision: 12,
    tabId: 'shot-p4',
    savedAt: '2026-11-27T09:30:00.000Z',
    state,
  };
}

async function seedAndEnter(page: Page, overrides: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate(
    ([k, v]) => window.localStorage.setItem(k, v),
    [SAVE_KEY, JSON.stringify(makeEnvelope(overrides))] as const,
  );
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
}

test('captures all 12 Phase 4 screenshots cleanly', async ({ page }) => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  // 1. Tablet main game screen (1280x800) with upgraded Pati Kafe Level 2
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedAndEnter(page, {
    monesUpgrades: ['U01', 'U03'],
    investmentDiscount: 4,
  });
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '01-tablet-main-game.png') });

  // 2. Phone main game screen (390x844) showing compact mobile business summary
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('mobile-business-summary')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '02-phone-main-game.png') });

  // Back to 1280x800 tablet for shop & details screenshots
  await page.setViewportSize({ width: 1280, height: 800 });

  // 3. Upgrade Shop Modal (normal prices)
  await seedAndEnter(page, { monesUpgrades: ['U03', 'U05', 'U18'] }); // +6 income cap reached to also show cap note on U06/U19 if drawn
  await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('upgrade-shop-modal')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '03-upgrade-shop.png') });

  // 4. Discounted Upgrade Offers (Yatırım -4 PP + Kart -5 PP)
  await seedAndEnter(page, {
    investmentDiscount: 4,
    cardUpgradeDiscount: 5,
  });
  await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('upgrade-investment-discount-badge')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '04-discounted-upgrade-offers.png') });

  // 6. İndirim Kuponu usage preview
  await seedAndEnter(page, { investmentDiscount: 4 });
  await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
  await page.getByTestId('upgrade-coupon-radio').click();
  await page.screenshot({ path: path.join(SHOT_DIR, '06-discount-coupon-usage.png') });

  // 7. Vitrin Cilası usage preview
  await page.getByTestId('upgrade-polish-radio').click();
  await page.screenshot({ path: path.join(SHOT_DIR, '07-showcase-polish-usage.png') });

  // 5. Upgrade purchase result (stay Level 1 so shop modal stays clear)
  await seedAndEnter(page, { monesUpgrades: [], investmentDiscount: 4 });
  await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
  await page.getByTestId('upgrade-buy-btn-U02').click();
  await expect(page.getByTestId('shared-purchase-quota')).toContainText('0/1');
  await page.screenshot({ path: path.join(SHOT_DIR, '05-upgrade-purchase-result.png') });
  await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

  // 8. Business Level Up (Pati Kafe L1 -> L2!)
  await seedAndEnter(page, { monesUpgrades: ['U01'], investmentDiscount: 4 });
  await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
  await page.getByTestId('upgrade-buy-btn-U02').click();
  await expect(page.getByTestId('level-up-celebration-modal')).toBeVisible();
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(SHOT_DIR, '08-business-level-up.png') });
  await page.getByTestId('level-up-close-btn').click();
  await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

  // 9. Business Details Modal & 10. Permanent Bonuses view
  await seedAndEnter(page, {
    monesUpgrades: ['U01', 'U03', 'U07', 'U10', 'U15', 'U16', 'U17'],
  });
  await page.getByTestId('inspect-business-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('business-details-modal')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '09-business-details.png') });

  await page.getByTestId('purchased-upgrades-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SHOT_DIR, '10-permanent-bonuses.png') });

  // 11. Investment Tile Outcome
  await seedAndEnter(page, {
    phase: 'RESOLVING_TILE',
    investmentDiscount: 4,
    lastTileOutcome: {
      tileIndex: 6,
      tileName: 'Yatırım',
      tileType: 'INVESTMENT',
      cashDelta: 0,
      reputationDelta: 0,
      startPassBonusAwarded: 0,
      summary: 'Yatırım Fırsatı: Bu tur işletme geliştirmelerinde 4 PP indirim kazandınız!',
      isPhase2Placeholder: false,
    },
  });
  await expect(page.getByTestId('confirm-tile-outcome')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '11-investment-tile-result.png') });

  // 12. Game Over Screen with Business Upgrades (trigger organically via Round 24 END_TURN)
  await seedAndEnter(page, {
    phase: 'SHOPPING',
    round: 24,
    turnIndexInRound: 1,
    activePlayerId: 'pril',
    monesUpgrades: ['U01', 'U03', 'U07', 'U15', 'U16'],
    prilUpgrades: ['U02', 'U04'],
    monesCash: 58,
    monesRep: 7,
    shop: {
      generatedForTurn: 9,
      offers: [{ offerId: 's-final', itemId: 'sans-tilsimi', purchased: false }],
      upgradeOffers: [{ offerId: 'u-final', upgradeId: 'U05', purchased: false }],
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: 'pril',
      purchasesUsedThisTurn: 0,
      maxPurchasesPerTurn: 1,
    },
  });
  await page.getByTestId('end-turn-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('game-over-screen')).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, '12-game-over-with-upgrades.png') });
});
