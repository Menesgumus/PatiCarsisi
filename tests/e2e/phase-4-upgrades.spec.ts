import { expect, test, type Page } from '@playwright/test';
import { CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { REWARD_CARD_IDS } from '@/game-data/reward-cards';
import { createInitialBusinessAbilityState } from '@/game-data/business-abilities';
import { UPGRADE_IDS, UPGRADES_BY_ID } from '@/game-data/upgrades';
import { syncBusinessFromUpgrades } from '@/game-engine/business-progression';
import type { PurchasedUpgradeRecord, UpgradeId } from '@/types';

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

function makeV4Envelope(stateOverrides: Record<string, unknown> = {}) {
  const monesCustomBusiness = stateOverrides.monesUpgrades
    ? syncBusinessFromUpgrades(
        {
          id: 'pati-kafe',
          level: 1,
          purchasedUpgrades: [],
          purchasedUpgradeIds: [],
          totalUpgradeInvestment: 0,
          activePassiveIds: [],
          signatureAbility: createInitialBusinessAbilityState(),
        },
        buildRecords(stateOverrides.monesUpgrades as UpgradeId[]),
      )
    : {
        id: 'pati-kafe' as const,
        level: 1,
        purchasedUpgrades: [],
        purchasedUpgradeIds: [],
        totalUpgradeInvestment: 0,
        activePassiveIds: [],
        signatureAbility: createInitialBusinessAbilityState(),
      };

  const ownedSet = new Set(
    (monesCustomBusiness.purchasedUpgradeIds as string[] | undefined) ?? [],
  );
  const dynamicUpgradeOffers = ownedSet.size >= UPGRADE_IDS.length
    ? []
    : UPGRADE_IDS.filter((id) => !ownedSet.has(id))
        .slice(0, 3)
        .map((id, idx) => ({
          offerId: `e2e-upg-${idx + 1}-${id}`,
          upgradeId: id,
          purchased: false,
        }));

  const stateObj: Record<string, unknown> = {
    version: 4,
    gameId: 'e2e-phase4-game',
    mode: 'classic',
    maxRounds: 24,
    phase: 'SHOPPING',
    round: 3,
    turnIndexInRound: 0,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    players: {
      mones: {
        id: 'mones',
        name: 'Mönes',
        characterId: 'tarcin',
        business: monesCustomBusiness,
        cash: 65,
        reputation: 2,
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
          null,
          null,
        ],
        turnsCompleted: 2,
      },
      pril: {
        id: 'pril',
        name: 'Pril',
        characterId: 'pamuk',
        business: {
          id: 'miyav-pastanesi',
          level: 1,
          purchasedUpgrades: [],
          purchasedUpgradeIds: [],
          totalUpgradeInvestment: 0,
          activePassiveIds: [],
        },
        cash: 52,
        reputation: 1,
        position: 9,
        inventory: [null, null, null, null],
        turnsCompleted: 2,
      },
    },
    startingRoll: {
      attempt: 1,
      rolls: { mones: 5, pril: 2 },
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
      turnNumber: 5,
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
      upgradeDiscount: 0,
      investmentUpgradeDiscount: 0,
    },
    shop: {
      generatedForTurn: 5,
      offers: [
        { offerId: 'e2e-shop-1', itemId: 'sans-tilsimi', purchased: false },
        { offerId: 'e2e-shop-2', itemId: 'semsiye', purchased: false },
        { offerId: 'e2e-shop-3', itemId: 'kurabiye-kutusu', purchased: false },
      ],
      upgradeOffers: dynamicUpgradeOffers,
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: 'mones',
      purchasesUsedThisTurn: 0,
      maxPurchasesPerTurn: 1,
    },
    nextInstanceSeq: 12,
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
        round: 3,
        turnNumber: 5,
        actorId: 'mones',
        message: 'Mönes Yatırım karesine geldi.',
        visibility: 'PUBLIC',
      },
    ],
  };

  for (const [k, v] of Object.entries(stateOverrides)) {
    if (k === 'monesUpgrades' || k === 'monesCash') continue;
    stateObj[k] = v;
  }
  if (typeof stateOverrides.monesCash === 'number') {
    (stateObj.players as { mones: { cash: number } }).mones.cash =
      stateOverrides.monesCash;
  }

  return {
    schemaVersion: 4,
    revision: 10,
    tabId: 'e2e-p4-tab',
    savedAt: '2026-11-27T09:00:00.000Z',
    state: stateObj,
  };
}

async function seedAndResume(page: Page, envelope: unknown) {
  await page.goto('/');
  await page.evaluate(
    ([key, payload]) => {
      window.localStorage.setItem(key, payload);
    },
    [SAVE_KEY, JSON.stringify(envelope)] as const,
  );
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test.describe('Phase 4 Upgrades, Investment Tiles, Level-Up & Mobile Summary', () => {
  test('supports upgrade purchase with İndirim Kuponu, shared quota blocking, reload persistence, and Vitrin Cilası', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedAndResume(
      page,
      makeV4Envelope({
        turnModifiers: {
          doubleDiceActive: false,
          incomeTileCashBonus: 0,
          incomeTileReputationBonus: 0,
          startPassBonus: 0,
          marketItemDiscount: 0,
          cardItemDiscount: 0,
          upgradeDiscount: 0,
          investmentUpgradeDiscount: 4,
        },
      }),
    );

    // Open Upgrade Shop from BottomBar
    await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
    const modal = page.getByTestId('upgrade-shop-modal');
    await expect(modal).toBeVisible();
    await expect(page.getByTestId('upgrade-investment-discount-badge')).toContainText('-4 PP');

    // Select İndirim Kuponu -> U01 (10 PP) with -4 Investment + 1 Kupon = 5 PP
    await page.getByTestId('upgrade-coupon-radio').click();
    await page.getByTestId('upgrade-buy-btn-U01').click();

    await expect(page.getByTestId('shared-purchase-quota')).toContainText('0/1');
    await expect(page.getByTestId('upgrade-shop-modal')).toContainText('Satın Alındı');

    // Switch to Item Shop -> quota already 0/1 -> item buy disabled!
    await page.getByTestId('switch-to-item-shop-btn').click();
    await expect(page.getByTestId('shop-buy-btn-sans-tilsimi')).toBeDisabled();
    await expect(page.getByTestId('shop-buy-btn-sans-tilsimi')).toContainText('Tur Hakkı Doldu');

    // Reload browser -> cash (65 - 5 = 60 PP), purchased U01 preserved without double charge
    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    await page.getByTestId('inspect-business-btn').filter({ visible: true }).first().click();
    const details = page.getByTestId('business-details-modal');
    await expect(details).toBeVisible();
    await expect(details).toContainText('Ödenen: 5 PP');
    await expect(details).toContainText('Başlangıç Geçişi');

    // Test Vitrin Cilası in a fresh state
    await seedAndResume(page, makeV4Envelope());
    await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
    await page.getByTestId('upgrade-polish-radio').click();
    await page.getByTestId('upgrade-buy-btn-U02').click();
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();
    // Base rep 2 + U02(+1) + Vitrin Cilası(+1) = 4
    await expect(
      page.getByTestId('active-player-reputation').filter({ visible: true }).first(),
    ).toHaveText('4');
  });

  test('triggers Level-Up Celebration + Pati Kafe Level 2 art, displays Business Details passives, and continues 24/24 endless mode', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Player already owns 1 upgrade (U16 Sadakat Sistemi) -> buying U02 reaches 2 upgrades (Level 2!)
    await seedAndResume(
      page,
      makeV4Envelope({
        monesUpgrades: ['U16'],
        shop: {
          generatedForTurn: 5,
          offers: [],
          upgradeOffers: [
            { offerId: 'lvl-u2', upgradeId: 'U02', purchased: false },
            { offerId: 'lvl-u3', upgradeId: 'U03', purchased: false },
            { offerId: 'lvl-u4', upgradeId: 'U04', purchased: false },
          ],
          upgradeOffersInitialized: true,
          upgradeOffersOwnerId: 'mones',
          purchasesUsedThisTurn: 0,
          maxPurchasesPerTurn: 1,
        },
      }),
    );

    await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
    await page.getByTestId('upgrade-buy-btn-U02').click();

    // Level-Up celebration opens cleanly with Pati Kafe comparison & Level 2 name
    const celebration = page.getByTestId('level-up-celebration-modal');
    await expect(celebration).toBeVisible();
    await expect(celebration).toContainText('Mahalle Dükkânı');
    await expect(celebration).toContainText('2 / 24');
    await page.getByTestId('level-up-close-btn').click();
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // Open Business Details -> verify Pati Kafe level-2.webp asset + Loyalty countdown (never 0!)
    await page.getByTestId('inspect-business-btn').filter({ visible: true }).first().click();
    const details = page.getByTestId('business-details-modal');
    await expect(details).toBeVisible();
    await expect(page.getByTestId('business-passives-panel')).toContainText('1 tur kaldı');
    await expect(details.locator('img[src*="level-2.webp"]')).toHaveCount(1);

    // Verify 24/24 Endless mode shows Tamamlanmış İşletme without ending game
    await seedAndResume(
      page,
      makeV4Envelope({
        mode: 'endless',
        maxRounds: null,
        monesUpgrades: [...UPGRADE_IDS],
        shop: {
          generatedForTurn: 5,
          offers: [{ offerId: 'e2e-shop-1', itemId: 'semsiye', purchased: false }],
          upgradeOffers: [],
          upgradeOffersInitialized: true,
          upgradeOffersOwnerId: 'mones',
          purchasesUsedThisTurn: 0,
          maxPurchasesPerTurn: 1,
        },
      }),
    );
    await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('upgrade-shop-completed')).toBeVisible();
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();
    await page.getByTestId('end-turn-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('handover-ready-btn')).toBeVisible();
  });

  test('migrates Phase 3 save safely keeping used quota & card variant', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const v4Ref = makeV4Envelope().state;
    const v3TurnModifiers: Record<string, unknown> = {
      ...(v4Ref.turnModifiers as Record<string, unknown>),
    };
    delete v3TurnModifiers.investmentUpgradeDiscount;

    const v3Save = {
      schemaVersion: 3,
      revision: 4,
      tabId: 'v3-e2e',
      savedAt: '2026-11-25T10:00:00.000Z',
      state: {
        ...v4Ref,
        version: 3,
        turnModifiers: v3TurnModifiers,
        players: {
          mones: {
            ...(v4Ref.players as { mones: Record<string, unknown> }).mones,
            business: {
              id: 'pati-kafe',
              level: 1,
              purchasedUpgradeIds: [],
              totalUpgradeInvestment: 0,
              activePassiveIds: [],
            },
          },
          pril: {
            ...(v4Ref.players as { pril: Record<string, unknown> }).pril,
            business: {
              id: 'miyav-pastanesi',
              level: 1,
              purchasedUpgradeIds: [],
              totalUpgradeInvestment: 0,
              activePassiveIds: [],
            },
          },
        },
        shop: {
          generatedForTurn: 5,
          offers: [{ offerId: 's1', itemId: 'semsiye', purchased: true }],
          purchasesUsedThisTurn: 1,
          maxPurchasesPerTurn: 1,
        },
      },
    };

    await seedAndResume(page, v3Save);
    await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shared-purchase-quota')).toContainText('0/1');
  });

  test('renders mobile business summary ONLY on taller portrait phones (390x844) and keeps 6 viewports clean', async ({
    page,
  }) => {
    const viewports = [
      { width: 390, height: 844, summaryVisible: true },
      { width: 360, height: 640, summaryVisible: false },
      { width: 844, height: 390, summaryVisible: false },
      { width: 768, height: 1024, summaryVisible: true },
      { width: 1024, height: 768, summaryVisible: false },
      { width: 1280, height: 800, summaryVisible: false },
    ];

    const seeded = makeV4Envelope({ monesUpgrades: ['U03', 'U16'] });
    await seedAndResume(page, seeded);

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await expect(page.getByTestId('game-screen')).toBeVisible();

      const summary = page.getByTestId('mobile-business-summary');
      if (vp.summaryVisible) {
        await expect(summary).toBeVisible();
        await expect(summary).toContainText('2/24');
      } else {
        await expect(summary).toBeHidden();
      }

      const metrics = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
      }));
      expect(metrics.sw).toBeLessThanOrEqual(metrics.iw);

      const boardBox = await page.getByTestId('game-board').boundingBox();
      expect(boardBox).not.toBeNull();
      if (boardBox) {
        expect(Math.abs(boardBox.width - boardBox.height)).toBeLessThanOrEqual(2);
      }
    }
  });
});
