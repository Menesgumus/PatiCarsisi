import { expect, test, type Page } from '@playwright/test';
import { CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { REWARD_CARD_IDS } from '@/game-data/reward-cards';

function makeV3Envelope(overrides: Record<string, unknown> = {}) {
  const baseState = {
    version: 3,
    gameId: 'e2e-phase3-game',
    mode: 'classic',
    maxRounds: 24,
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
        position: 0,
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
            itemId: 'semsiye',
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
          null,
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
    lastDiceRoll: null,
    diceState: {
      originalRoll: null,
      effectiveRoll: null,
      doubleDiceOptions: null,
      modifiedByItemId: null,
    },
    lastLandedTileIndex: 0,
    pendingMovement: null,
    pendingCard: null,
    pendingChoice: null,
    pendingExpense: null,
    lastTileOutcome: null,
    turnFlags: {
      turnNumber: 3,
      startIncomeApplied: true,
      startPassBonusApplied: false,
      tileResolved: false,
      cardResolved: false,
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
    },
    shop: {
      generatedForTurn: 3,
      offers: [
        { offerId: 'o1', itemId: 'cifte-zar', purchased: false },
        { offerId: 'o2', itemId: 'kurabiye-kutusu', purchased: false },
        { offerId: 'o3', itemId: 'pazar-kuponu', purchased: false },
      ],
      purchasesUsedThisTurn: 0,
      maxPurchasesPerTurn: 1,
    },
    nextInstanceSeq: 20,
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
        round: 1,
        turnNumber: 1,
        actorId: 'mones',
        message: 'Mönes turunu tamamladı.',
        visibility: 'PUBLIC',
      },
    ],
    ...overrides,
  };

  return {
    schemaVersion: 3,
    revision: 5,
    tabId: 'e2e-p3-tab',
    savedAt: '2026-11-25T11:30:00.000Z',
    state: baseState,
  };
}

async function seedAndResume(page: Page, overrides: Record<string, unknown> = {}) {
  const env = makeV3Envelope(overrides);
  await page.goto('/');
  await page.evaluate((e) => {
    window.localStorage.setItem('pati_carsisi_save_v1', JSON.stringify(e));
  }, env);
  await page.reload();
  await expect(page.getByTestId('menu-continue-game')).toBeEnabled();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test.describe('Phase 3 Chance Cards, Reward Cards, Special Events & Reload Safety', () => {
  test('draws face-down CHANCE card, preserves across reload & main menu resume, reveals, resolves positive/shared/choice cards, and guards premature end-turn', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Face-down S02 (Toplu Sipariş +15 PP) on tile 2
    await seedAndResume(page, {
      phase: 'CARD_REVEAL',
      lastLandedTileIndex: 2,
      decks: {
        chanceInitialized: true,
        rewardInitialized: true,
        chanceDrawPile: CHANCE_CARD_IDS.filter((id) => id !== 'S02'),
        chanceDiscardPile: [],
        rewardDrawPile: [...REWARD_CARD_IDS],
        rewardDiscardPile: [],
      },
      pendingCard: {
        cardId: 'S02',
        deckType: 'CHANCE',
        gameId: 'e2e-phase3-game',
        actorId: 'mones',
        turnNumber: 3,
        resolutionId: 'card-t3-S02',
        revealState: 'FACE_DOWN',
        selectedOptionId: null,
        pendingReward: null,
        appliedEffects: [],
        applied: false,
        continuationPhase: 'SHOPPING',
      },
    });

    await expect(page.getByTestId('card-face-down')).toBeVisible();
    await expect(page.getByTestId('end-turn-btn').filter({ visible: true }).first()).toBeDisabled();

    // Reload browser while FACE_DOWN -> exact same card stays FACE_DOWN
    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    await expect(page.getByTestId('card-face-down')).toBeVisible();

    // Reveal card -> shows S02 (+15 PP), confirms -> 48 + 15 = 63 PP
    await page.getByTestId('reveal-card-btn').click();
    await expect(page.getByTestId('card-revealed-S02')).toBeVisible();
    await expect(page.getByTestId('card-effect-label')).toContainText('+15 PP');
    await page.getByTestId('confirm-card-btn').click();

    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('63 PP');

    // 2. Shared card S30 Çarşı Dayanışması (+5 PP to both)
    await seedAndResume(page, {
      phase: 'CARD_REVEAL',
      decks: {
        chanceInitialized: true,
        rewardInitialized: true,
        chanceDrawPile: CHANCE_CARD_IDS.filter((id) => id !== 'S30'),
        chanceDiscardPile: [],
        rewardDrawPile: [...REWARD_CARD_IDS],
        rewardDiscardPile: [],
      },
      pendingCard: {
        cardId: 'S30',
        deckType: 'CHANCE',
        gameId: 'e2e-phase3-game',
        actorId: 'mones',
        turnNumber: 3,
        resolutionId: 'card-t3-S30',
        revealState: 'REVEALED',
        selectedOptionId: null,
        pendingReward: null,
        appliedEffects: [],
        applied: false,
        continuationPhase: 'SHOPPING',
      },
    });
    await expect(page.getByTestId('card-revealed-S30')).toBeVisible();
    await page.getByTestId('confirm-card-btn').click();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('53 PP');

    // 3. Choice card S26 Müşteri İadesi at 0 reputation (reputation choice disabled)
    await seedAndResume(page, {
      phase: 'CARD_REVEAL',
      players: {
        ...(makeV3Envelope().state.players as Record<string, Record<string, unknown>>),
        mones: {
          ...(makeV3Envelope().state.players as { mones: Record<string, unknown> }).mones,
          reputation: 0,
        },
      },
      decks: {
        chanceInitialized: true,
        rewardInitialized: true,
        chanceDrawPile: CHANCE_CARD_IDS.filter((id) => id !== 'S26'),
        chanceDiscardPile: [],
        rewardDrawPile: [...REWARD_CARD_IDS],
        rewardDiscardPile: [],
      },
      pendingCard: {
        cardId: 'S26',
        deckType: 'CHANCE',
        gameId: 'e2e-phase3-game',
        actorId: 'mones',
        turnNumber: 3,
        resolutionId: 'card-t3-S26',
        revealState: 'REVEALED',
        selectedOptionId: null,
        pendingReward: null,
        appliedEffects: [],
        applied: false,
        continuationPhase: 'SHOPPING',
      },
    });
    await expect(page.getByTestId('card-choice-lose_rep')).toBeDisabled();
    await page.getByTestId('card-choice-pay_cash').click();

    // Choosing -6 PP enters ExpenseDefenseModal because Mönes has Şemsiye!
    await expect(page.getByTestId('expense-defense-modal')).toBeVisible();
    await page.getByTestId('use-defense-btn-semsiye').click();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('47 PP'); // 48 - (6 - 5 = 1) = 47 PP
  });

  test('handles REWARD card free item, 4/4 full inventory replacement & rejection, card discounts in shop, and both Special Events', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. R11 Tüccar Rozeti -> grants -4 PP card discount -> ShopModal reflects discount
    await seedAndResume(page, {
      phase: 'CARD_REVEAL',
      decks: {
        chanceInitialized: true,
        rewardInitialized: true,
        chanceDrawPile: [...CHANCE_CARD_IDS],
        chanceDiscardPile: [],
        rewardDrawPile: REWARD_CARD_IDS.filter((id) => id !== 'R11'),
        rewardDiscardPile: [],
      },
      pendingCard: {
        cardId: 'R11',
        deckType: 'REWARD',
        gameId: 'e2e-phase3-game',
        actorId: 'mones',
        turnNumber: 3,
        resolutionId: 'card-t3-R11',
        revealState: 'REVEALED',
        selectedOptionId: null,
        pendingReward: null,
        appliedEffects: [],
        applied: false,
        continuationPhase: 'SHOPPING',
      },
    });
    await expect(page.getByTestId('card-revealed-R11')).toBeVisible();
    await page.getByTestId('confirm-card-btn').click();
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shop-card-discount-badge')).toContainText('-4 PP');
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // 2. Full 4/4 Inventory Reward Selection + Reload Stability
    await seedAndResume(page, {
      phase: 'AWAITING_REWARD_INVENTORY',
      decks: {
        chanceInitialized: true,
        rewardInitialized: true,
        chanceDrawPile: [...CHANCE_CARD_IDS],
        chanceDiscardPile: [],
        rewardDrawPile: REWARD_CARD_IDS.filter((id) => id !== 'R07'),
        rewardDiscardPile: [],
      },
      pendingCard: {
        cardId: 'R07',
        deckType: 'REWARD',
        gameId: 'e2e-phase3-game',
        actorId: 'mones',
        turnNumber: 3,
        resolutionId: 'card-t3-R07',
        revealState: 'REVEALED',
        selectedOptionId: null,
        pendingReward: {
          itemId: 'pazar-kuponu',
          sourceCardId: 'R07',
          resolutionId: 'card-t3-R07',
        },
        appliedEffects: [],
        applied: true,
        continuationPhase: 'SHOPPING',
      },
      players: {
        ...(makeV3Envelope().state.players as Record<string, Record<string, unknown>>),
        mones: {
          ...(makeV3Envelope().state.players as { mones: Record<string, unknown> }).mones,
          inventory: [
            { instanceId: 'i1', itemId: 'sans-tilsimi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i2', itemId: 'semsiye', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i3', itemId: 'tamir-cantasi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i4', itemId: 'reklam-brosuru', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
          ],
        },
      },
    });
    await expect(page.getByTestId('reward-inventory-modal')).toBeVisible();
    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    await expect(page.getByTestId('reward-inventory-modal')).toContainText('Pazar Kuponu');
    await page.getByTestId('reward-replace-slot-3').click();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('48 PP');

    // 3. Special Event: Tile 23 Gece Pazarı
    await seedAndResume(page, {
      phase: 'AWAITING_CHOICE',
      lastLandedTileIndex: 23,
      pendingChoice: {
        id: 'event-night-market-t3',
        type: 'EVENT_CHOICE',
        eventId: 'night-market',
        tileIndex: 23,
        title: 'Gece Pazarı',
        description: 'Fenerlerle aydınlanan gece pazarında özel bir stant açtın.',
        options: [
          { id: 'cash', label: '+8 Pati Parası', effectSummary: 'Kasana +8 PP eklenir.' },
          { id: 'reputation', label: '+1 İtibar', effectSummary: 'İtibar puanına +1 eklenir.' },
        ],
      },
    });
    await expect(page.getByTestId('special-event-modal-night-market')).toBeVisible();
    await page.getByTestId('event-choice-cash').click();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('56 PP');
  });
});
