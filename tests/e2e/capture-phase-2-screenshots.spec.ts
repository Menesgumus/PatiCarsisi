import { expect, test, type Page } from '@playwright/test';

function makeScreenshotEnvelope(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    revision: 5,
    tabId: 'shot-tab',
    savedAt: '2026-11-25T10:00:00.000Z',
    state: {
      version: 2,
      mode: 'quick',
      maxRounds: 12,
      phase: 'PRE_ROLL',
      round: 2,
      turnIndexInRound: 0,
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      players: {
        mones: {
          id: 'mones',
          name: 'Mönes',
          characterId: 'tarcin',
          business: {
            id: 'pati-kafe',
            level: 1,
            purchasedUpgradeIds: [],
            totalUpgradeInvestment: 0,
            activePassiveIds: [],
          },
          cash: 52,
          reputation: 2,
          position: 3,
          inventory: [
            {
              instanceId: 'm-1',
              itemId: 'sans-tilsimi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'm-2',
              itemId: 'pazar-kuponu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'm-3',
              itemId: 'tamir-cantasi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'm-4',
              itemId: 'indirim-kuponu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
          ],
          turnsCompleted: 1,
        },
        pril: {
          id: 'pril',
          name: 'Pril',
          characterId: 'pamuk',
          business: {
            id: 'miyav-pastanesi',
            level: 1,
            purchasedUpgradeIds: [],
            totalUpgradeInvestment: 0,
            activePassiveIds: [],
          },
          cash: 49,
          reputation: 1,
          position: 3,
          inventory: [null, null, null, null],
          turnsCompleted: 1,
        },
      },
      startingRoll: {
        attempt: 1,
        rolls: { mones: 6, pril: 2 },
        activeRoller: 'pril',
        pendingRoll: null,
        isAnimatingRoll: false,
        isTie: false,
        winnerId: 'mones',
      },
      activeActionId: null,
      lastDiceRoll: 3,
      diceState: {
        originalRoll: 3,
        effectiveRoll: 3,
        doubleDiceOptions: null,
        modifiedByItemId: null,
      },
      lastLandedTileIndex: 3,
      pendingMovement: null,
      pendingChoice: null,
      pendingExpense: null,
      lastTileOutcome: null,
      turnFlags: {
        turnNumber: 3,
        startIncomeApplied: true,
        startPassBonusApplied: false,
        tileResolved: false,
        optionalItemUsedThisTurn: false,
        defenseItemUsedThisTurn: false,
        diceModifierUsedThisTurn: false,
      },
      turnModifiers: {
        doubleDiceActive: false,
        incomeTileCashBonus: 8,
        incomeTileReputationBonus: 0,
        startPassBonus: 0,
        marketItemDiscount: 3,
      },
      shop: {
        generatedForTurn: 3,
        offers: [
          { offerId: 'o1', itemId: 'cifte-zar', purchased: false },
          { offerId: 'o2', itemId: 'kurabiye-kutusu', purchased: false },
          { offerId: 'o3', itemId: 'sigorta-policesi', purchased: false },
        ],
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
      },
      nextInstanceSeq: 20,
      decks: {
        chanceDrawPile: [],
        chanceDiscardPile: [],
        rewardDrawPile: [],
        rewardDiscardPile: [],
      },
      endlessFinishRequestedBy: null,
      winnerId: null,
      history: [
        {
          id: 'h1',
          round: 1,
          turnNumber: 1,
          actorId: 'mones',
          message: 'Mönes Pati Pazarı karesine geldi (-3 PP mağaza indirimi).',
          visibility: 'PUBLIC',
        },
        {
          id: 'h2',
          round: 2,
          turnNumber: 3,
          actorId: 'mones',
          message: 'Mönes Reklam Broşürü kullandı (+8 PP gelir bonusu).',
          visibility: 'PUBLIC',
        },
      ],
      ...overrides,
    },
  };
}

async function seedAndEnter(page: Page, overrides: Record<string, unknown> = {}) {
  const env = makeScreenshotEnvelope(overrides);
  await page.goto('/');
  await page.evaluate((e) => {
    window.localStorage.setItem('pati_carsisi_save_v1', JSON.stringify(e));
  }, env);
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test('captures Phase 2 screenshots into docs/screenshots/phase-2/', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Main Tablet Screen (both pawns on shared tile 3, full inventory)
  await seedAndEnter(page, { phase: 'PRE_ROLL' });
  await page.screenshot({ path: 'docs/screenshots/phase-2/01-tablet-game-screen.png' });

  // 2. Item Detail Modal
  await page
    .getByTestId('inventory-bar')
    .filter({ visible: true })
    .first()
    .getByTestId('inventory-slot-0')
    .click();
  await expect(page.getByTestId('item-detail-modal')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/03-item-detail-modal.png' });
  await page.getByRole('button', { name: 'Kapat' }).first().click();

  // 3. History Drawer
  await page.getByTestId('open-history-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('game-history-list')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/09-history-drawer.png' });
  await page.getByRole('button', { name: 'Kapat' }).first().click();

  // 4. DiceModifierModal
  await seedAndEnter(page, {
    phase: 'POST_ROLL',
    lastDiceRoll: 4,
    diceState: {
      originalRoll: 4,
      effectiveRoll: 4,
      doubleDiceOptions: null,
      modifiedByItemId: null,
    },
    pendingMovement: {
      fromPosition: 3,
      toPosition: 7,
      steps: [4, 5, 6, 7],
      passedOrLandedStart: false,
    },
  });
  await expect(page.getByTestId('dice-modifier-modal')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/04-dice-modifier-modal.png' });

  // 5. DoubleDiceModal
  await seedAndEnter(page, {
    phase: 'AWAITING_DICE_CHOICE',
    diceState: {
      originalRoll: null,
      effectiveRoll: null,
      doubleDiceOptions: [2, 6],
      modifiedByItemId: null,
    },
  });
  await expect(page.getByTestId('double-dice-modal')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/05-double-dice-modal.png' });

  // 6. ExpenseDefenseModal
  await seedAndEnter(page, {
    phase: 'AWAITING_EXPENSE_RESPONSE',
    pendingExpense: {
      id: 'e-shot',
      source: 'TILE',
      tileIndex: 19,
      tileName: 'Beklenmedik Masraf',
      baseAmount: 10,
      startPassBonusAwarded: 0,
    },
  });
  await expect(page.getByTestId('expense-defense-modal')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/06-expense-defense-modal.png' });

  // 7. ShopModal (Market Discount + Pazar Kuponu) & 8. FullInventoryReplaceModal
  await seedAndEnter(page, {
    phase: 'SHOPPING',
    turnFlags: {
      turnNumber: 3,
      startIncomeApplied: true,
      startPassBonusApplied: false,
      tileResolved: true,
      optionalItemUsedThisTurn: false,
      defenseItemUsedThisTurn: false,
      diceModifierUsedThisTurn: false,
    },
  });
  await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('shop-modal')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/07-shop-modal-market-discount.png' });

  await page.getByTestId('shop-buy-btn-cifte-zar').click();
  await expect(page.getByTestId('full-inventory-replace-modal')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/08-full-inventory-replace-modal.png' });

  // 9. Mobile Game Screen (390x844) with active turn buffs visible
  await page.setViewportSize({ width: 390, height: 844 });
  await seedAndEnter(page, { phase: 'PRE_ROLL' });
  await expect(page.getByTestId('active-turn-buffs')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/phase-2/02-mobile-game-screen.png' });
});
