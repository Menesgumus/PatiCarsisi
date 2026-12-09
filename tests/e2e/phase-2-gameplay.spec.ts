import { expect, test, type Page } from '@playwright/test';

function makeV2Envelope(overrides: Record<string, unknown> = {}) {
  const baseState = {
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
        cash: 48,
        reputation: 1,
        position: 2,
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
            itemId: 'indirim-kuponu',
            acquiredAtRound: 1,
            acquiredAtTurnNumber: 0,
            acquiredSource: 'STARTER',
          },
          null,
          null,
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
        cash: 50,
        reputation: 0,
        position: 4,
        inventory: [
          {
            instanceId: 'p-1',
            itemId: 'sans-tilsimi',
            acquiredAtRound: 1,
            acquiredAtTurnNumber: 0,
            acquiredSource: 'STARTER',
          },
          {
            instanceId: 'p-2',
            itemId: 'indirim-kuponu',
            acquiredAtRound: 1,
            acquiredAtTurnNumber: 0,
            acquiredSource: 'STARTER',
          },
          null,
          null,
        ],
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
    lastLandedTileIndex: 2,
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
      incomeTileCashBonus: 0,
      incomeTileReputationBonus: 0,
      startPassBonus: 0,
      marketItemDiscount: 0,
    },
    shop: {
      generatedForTurn: 3,
      offers: [
        { offerId: 'o1', itemId: 'pazar-kuponu', purchased: false },
        { offerId: 'o2', itemId: 'kurabiye-kutusu', purchased: false },
        { offerId: 'o3', itemId: 'tamir-cantasi', purchased: false },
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
        id: 'log-pub',
        round: 1,
        turnNumber: 1,
        actorId: 'mones',
        message: 'Mönes turunu tamamladı.',
        visibility: 'PUBLIC',
      },
      {
        id: 'log-priv-pril',
        round: 1,
        turnNumber: 2,
        actorId: 'pril',
        message: 'Pril gizli mağaza işlemi yaptı.',
        visibility: 'PRIVATE',
        privateOwnerId: 'pril',
      },
      {
        id: 'log-priv-mones',
        round: 2,
        turnNumber: 3,
        actorId: 'mones',
        message: 'Mönes gizli eşya inceledi.',
        visibility: 'PRIVATE',
        privateOwnerId: 'mones',
      },
    ],
    ...overrides,
  };

  return {
    schemaVersion: 2,
    revision: 5,
    tabId: 'e2e-tab',
    savedAt: '2026-11-25T10:00:00.000Z',
    state: baseState,
  };
}

async function seedAndResumeGame(page: Page, stateOverrides: Record<string, unknown> = {}) {
  const envelope = makeV2Envelope(stateOverrides);
  await page.goto('/');
  await page.evaluate((env) => {
    window.localStorage.setItem('pati_carsisi_save_v1', JSON.stringify(env));
  }, envelope);
  await page.reload();
  await expect(page.getByTestId('menu-continue-game')).toBeEnabled();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test.describe('Phase 2 Gameplay: Items, Dice Modifiers, Defense, Shop, History & Migration', () => {
  test('inspects items cleanly, enforces deferred Indirim Kuponu notice, and checks history privacy', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedAndResumeGame(page, { phase: 'PRE_ROLL' });

    // Open active starter item (Şans Tılsımı)
    await page
      .getByTestId('inventory-bar')
      .filter({ visible: true })
      .first()
      .getByTestId('inventory-slot-0')
      .click();
    await expect(page.getByTestId('item-detail-modal')).toBeVisible();
    await expect(page.getByTestId('item-usability-status')).toContainText('Zar Sonrası');
    await page.getByRole('button', { name: 'Kapat' }).first().click();

    // Open activated İndirim Kuponu during PRE_ROLL -> usage window explains Geliştirme Alışverişi
    await page
      .getByTestId('inventory-bar')
      .filter({ visible: true })
      .first()
      .getByTestId('inventory-slot-1')
      .click();
    await expect(page.getByTestId('item-detail-modal')).toBeVisible();
    await expect(page.getByTestId('item-usability-status')).toContainText('Geliştirme Alışverişi');
    await expect(page.getByTestId('item-detail-use-btn')).toHaveCount(0);
    await page.getByRole('button', { name: 'Kapat' }).first().click();

    // History drawer hides Pril PRIVATE logs from Mönes while keeping PUBLIC + own PRIVATE
    await page.getByTestId('open-history-btn').filter({ visible: true }).first().click();
    const list = page.getByTestId('game-history-list');
    await expect(list).toBeVisible();
    await expect(list).toContainText('Mönes turunu tamamladı.');
    await expect(list).toContainText('Mönes gizli eşya inceledi.');
    await expect(list).not.toContainText('Pril gizli mağaza işlemi yaptı.');
  });

  test('supports POST_ROLL dice modification with Şans Tılsımı and DoubleDiceModal selection', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. POST_ROLL with Şans Tılsımı
    await seedAndResumeGame(page, {
      phase: 'POST_ROLL',
      lastDiceRoll: 2,
      diceState: {
        originalRoll: 2,
        effectiveRoll: 2,
        doubleDiceOptions: null,
        modifiedByItemId: null,
      },
      pendingMovement: {
        fromPosition: 2,
        toPosition: 4,
        steps: [3, 4],
        passedOrLandedStart: false,
      },
    });

    await expect(page.getByTestId('dice-modifier-modal')).toBeVisible();
    // Use Şans Tılsımı (-1 -> 1 Yap so usePawnMovement automatically moves 1 step to Tile 3 Market!)
    await page.getByTestId('dice-mod-option-sans-tilsimi-1').click();

    // Moves to Tile 3 (Pati Pazarı) automatically after dice modification
    await expect(page.getByTestId('confirm-tile-outcome')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('confirm-tile-outcome').click();

    // Market discount badge should appear in SHOPPING
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shop-market-discount-badge')).toContainText('-3 PP');

    // 2. AWAITING_DICE_CHOICE (Çifte Zar was already activated in PRE_ROLL -> optionalItemUsedThisTurn: true)
    await seedAndResumeGame(page, {
      phase: 'AWAITING_DICE_CHOICE',
      diceState: {
        originalRoll: null,
        effectiveRoll: null,
        doubleDiceOptions: [1, 5],
        modifiedByItemId: null,
      },
      turnFlags: {
        turnNumber: 3,
        startIncomeApplied: true,
        startPassBonusApplied: false,
        tileResolved: false,
        optionalItemUsedThisTurn: true,
        defenseItemUsedThisTurn: false,
        diceModifierUsedThisTurn: false,
      },
      turnModifiers: {
        doubleDiceActive: true,
        incomeTileCashBonus: 0,
        incomeTileReputationBonus: 0,
        startPassBonus: 0,
        marketItemDiscount: 0,
      },
    });

    await expect(page.getByTestId('double-dice-modal')).toBeVisible();
    await page.getByTestId('double-dice-option-1').click(); // Select 5 -> position 2 + 5 = 7 (INCOME +10 PP)
    await expect(page.getByTestId('confirm-tile-outcome')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('confirm-tile-outcome').click();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('58 PP');
  });

  test('supports ExpenseDefenseModal reduction, ShopModal + Market/Coupon + FullInventoryReplace, and Turkish handover grammar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Expense Defense Modal (Beklenmedik Masraf 10 PP with Tamir Çantası -8 PP -> pay 2 PP)
    await seedAndResumeGame(page, {
      phase: 'AWAITING_EXPENSE_RESPONSE',
      pendingExpense: {
        id: 'exp-1',
        source: 'TILE',
        tileIndex: 19,
        tileName: 'Beklenmedik Masraf',
        baseAmount: 10,
        startPassBonusAwarded: 0,
      },
      players: {
        ...makeV2Envelope().state.players,
        mones: {
          ...(makeV2Envelope().state.players as { mones: Record<string, unknown> }).mones,
          cash: 30,
          position: 19,
          inventory: [
            {
              instanceId: 'def-1',
              itemId: 'tamir-cantasi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'c-1',
              itemId: 'pazar-kuponu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 'k-1',
              itemId: 'kurabiye-kutusu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 's-1',
              itemId: 'sans-tilsimi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
          ],
        },
      },
    });

    await expect(page.getByTestId('expense-defense-modal')).toBeVisible();
    await page.getByTestId('use-defense-btn-tamir-cantasi').click();
    await expect(page.getByTestId('expense-defense-modal')).toHaveCount(0);
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('28 PP');

    // 2. ShopModal in Market + Full 4/4 inventory replacement (without using coupon)
    await seedAndResumeGame(page, {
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
      turnModifiers: {
        doubleDiceActive: false,
        incomeTileCashBonus: 0,
        incomeTileReputationBonus: 0,
        startPassBonus: 0,
        marketItemDiscount: 3,
      },
      shop: {
        generatedForTurn: 3,
        offers: [
          { offerId: 'o1', itemId: 'altin-kurdele', purchased: false }, // 13 - 3 = 10 PP
          { offerId: 'o2', itemId: 'semsiye', purchased: false }, // 6 - 3 = 3 PP (coupon gives 0 benefit)
          { offerId: 'o3', itemId: 'kurabiye-kutusu', purchased: false },
        ],
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
      },
      players: {
        ...makeV2Envelope().state.players,
        mones: {
          ...(makeV2Envelope().state.players as { mones: Record<string, unknown> }).mones,
          cash: 30,
          inventory: [
            {
              instanceId: 's-1',
              itemId: 'sans-tilsimi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 's-2',
              itemId: 'tamir-cantasi',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 's-3',
              itemId: 'reklam-brosuru',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            {
              instanceId: 's-4',
              itemId: 'pazar-kuponu',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
          ],
        },
      },
    });

    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    await page.getByTestId('shop-buy-btn-altin-kurdele').click();
    await expect(page.getByTestId('full-inventory-replace-modal')).toBeVisible();
    await page.getByTestId('replace-slot-0').click();

    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('20 PP');
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // End turn -> Turkish locative handover for Pril ("Sıra Pril’de!")
    await page.getByTestId('end-turn-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('turn-handover-overlay')).toBeVisible();
    await expect(page.getByTestId('handover-title')).toContainText('Sıra Pril’de!');
  });

  test('preserves raw localStorage entry if legacy v1 migration fails', async ({
    page,
  }) => {
    const brokenV1 = JSON.stringify({
      schemaVersion: 1,
      revision: 1,
      tabId: 'old',
      savedAt: '2026-10-01T10:00:00.000Z',
      state: { version: 1, broken: true },
    });

    await page.goto('/');
    await page.evaluate((raw) => {
      window.localStorage.setItem('pati_carsisi_save_v1', raw);
    }, brokenV1);
    await page.reload();

    await expect(page.getByTestId('main-menu')).toBeVisible();
    const preserved = await page.evaluate(() =>
      window.localStorage.getItem('pati_carsisi_save_v1'),
    );
    expect(preserved).toBe(brokenV1);
  });
});
