import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { REWARD_CARD_IDS } from '@/game-data/reward-cards';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-3');

function makeShotEnvelope(overrides: Record<string, unknown> = {}) {
  const pending = overrides.pendingCard as
    | { cardId: string; deckType: 'CHANCE' | 'REWARD' }
    | null
    | undefined;
  const activeChanceId = pending?.deckType === 'CHANCE' ? pending.cardId : null;
  const activeRewardId = pending?.deckType === 'REWARD' ? pending.cardId : null;

  return {
    schemaVersion: 3,
    revision: 8,
    tabId: 'shot-p3',
    savedAt: '2026-11-25T11:30:00.000Z',
    state: {
      version: 3,
      gameId: 'shot-p3-game',
      mode: 'classic',
      maxRounds: 24,
      phase: 'PRE_ROLL',
      round: 3,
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
          cash: 56,
          reputation: 2,
          position: 9,
          inventory: [
            { instanceId: 'm-1', itemId: 'sans-tilsimi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'm-2', itemId: 'semsiye', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'm-3', itemId: 'pazar-kuponu', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'm-4', itemId: 'indirim-kuponu', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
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
            purchasedUpgradeIds: [],
            totalUpgradeInvestment: 0,
            activePassiveIds: [],
          },
          cash: 53,
          reputation: 1,
          position: 14,
          inventory: [null, null, null, null],
          turnsCompleted: 2,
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
      lastLandedTileIndex: 9,
      pendingMovement: null,
      pendingCard: null,
      pendingChoice: null,
      pendingExpense: null,
      lastTileOutcome: null,
      turnFlags: {
        turnNumber: 5,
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
        incomeTileCashBonus: 8,
        incomeTileReputationBonus: 0,
        startPassBonus: 0,
        marketItemDiscount: 0,
        cardItemDiscount: 4,
        upgradeDiscount: 0,
      },
      shop: {
        generatedForTurn: 5,
        offers: [
          { offerId: 'o1', itemId: 'cifte-zar', purchased: false },
          { offerId: 'o2', itemId: 'kurabiye-kutusu', purchased: false },
          { offerId: 'o3', itemId: 'sigorta-policesi', purchased: false },
        ],
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
      },
      nextInstanceSeq: 25,
      decks: {
        chanceInitialized: true,
        rewardInitialized: true,
        chanceDrawPile: activeChanceId
          ? CHANCE_CARD_IDS.filter((id) => id !== activeChanceId)
          : [...CHANCE_CARD_IDS],
        chanceDiscardPile: [],
        rewardDrawPile: activeRewardId
          ? REWARD_CARD_IDS.filter((id) => id !== activeRewardId)
          : [...REWARD_CARD_IDS],
        rewardDiscardPile: [],
      },
      endlessFinishRequestedBy: null,
      winnerId: null,
      history: [
        {
          id: 'h1',
          round: 3,
          turnNumber: 5,
          actorId: 'mones',
          message: 'Çiçek Festivali: Mönes +6 PP, Pril +3 PP kazandı.',
          visibility: 'PUBLIC',
        },
      ],
      ...overrides,
    },
  };
}

async function seedAndEnter(page: Page, overrides: Record<string, unknown> = {}) {
  const env = makeShotEnvelope(overrides);
  await page.goto('/');
  await page.evaluate((e) => {
    window.localStorage.setItem('pati_carsisi_save_v1', JSON.stringify(e));
  }, env);
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test('captures all 14 required Phase 3 screenshots into docs/screenshots/phase-3/', async ({
  page,
}) => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Tablet main screen
  await seedAndEnter(page, { phase: 'PRE_ROLL' });
  await page.screenshot({ path: path.join(SHOT_DIR, '01-tablet-game-screen.png') });

  // 2. Mobile main screen (390x844) with improved spacing, buffs, & last-event banner
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('last-event-banner')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '02-mobile-game-screen.png') });

  // Back to 1280x800 for cards & modals
  await page.setViewportSize({ width: 1280, height: 800 });

  // 3. Face-down Chance card
  await seedAndEnter(page, {
    phase: 'CARD_REVEAL',
    pendingCard: {
      cardId: 'S02',
      deckType: 'CHANCE',
      gameId: 'shot-p3-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'shot-s02',
      revealState: 'FACE_DOWN',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await expect(page.getByTestId('card-face-down')).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, '03-chance-card-face-down.png') });

  // 4. Positive Chance card
  await page.getByTestId('reveal-card-btn').click();
  await expect(page.getByTestId('card-revealed-S02')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOT_DIR, '04-chance-card-positive.png') });

  // 5. Negative Chance card (S19 Su Kaçağı)
  await seedAndEnter(page, {
    phase: 'CARD_REVEAL',
    pendingCard: {
      cardId: 'S19',
      deckType: 'CHANCE',
      gameId: 'shot-p3-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'shot-s19',
      revealState: 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await expect(page.getByTestId('card-revealed-S19')).toBeVisible();
  await page.waitForTimeout(480);
  await page.screenshot({ path: path.join(SHOT_DIR, '05-chance-card-negative.png') });

  // 6. Card expense defense (confirm S19 -> Şemsiye defense modal)
  await page.getByTestId('confirm-card-btn').click();
  await expect(page.getByTestId('expense-defense-modal')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '07-card-expense-defense.png') });

  // 7. Choice Chance card (S25 Hızlı Karar)
  await seedAndEnter(page, {
    phase: 'CARD_REVEAL',
    pendingCard: {
      cardId: 'S25',
      deckType: 'CHANCE',
      gameId: 'shot-p3-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'shot-s25',
      revealState: 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await expect(page.getByTestId('card-revealed-S25')).toBeVisible();
  await page.waitForTimeout(480);
  await page.screenshot({ path: path.join(SHOT_DIR, '06-chance-card-choice.png') });

  // 8. Shared event Chance card (S30 Çarşı Dayanışması)
  await seedAndEnter(page, {
    phase: 'CARD_REVEAL',
    pendingCard: {
      cardId: 'S30',
      deckType: 'CHANCE',
      gameId: 'shot-p3-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'shot-s30',
      revealState: 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await expect(page.getByTestId('card-revealed-S30')).toBeVisible();
  await page.waitForTimeout(480);
  await page.screenshot({ path: path.join(SHOT_DIR, '08-chance-card-shared.png') });

  // 9. Reward Card (R01 Altın Kese)
  await seedAndEnter(page, {
    phase: 'CARD_REVEAL',
    pendingCard: {
      cardId: 'R01',
      deckType: 'REWARD',
      gameId: 'shot-p3-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'shot-r01',
      revealState: 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await expect(page.getByTestId('card-revealed-R01')).toBeVisible();
  await page.waitForTimeout(480);
  await page.screenshot({ path: path.join(SHOT_DIR, '09-reward-card.png') });

  // 10. Free Item Reward Card (R07 Kupon Zarfı)
  await seedAndEnter(page, {
    phase: 'CARD_REVEAL',
    pendingCard: {
      cardId: 'R07',
      deckType: 'REWARD',
      gameId: 'shot-p3-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'shot-r07',
      revealState: 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await expect(page.getByTestId('card-revealed-R07')).toBeVisible();
  await page.waitForTimeout(480);
  await page.screenshot({ path: path.join(SHOT_DIR, '10-free-item-reward.png') });

  // 11. Full Inventory Reward Choice
  await page.getByTestId('confirm-card-btn').click();
  await expect(page.getByTestId('reward-inventory-modal')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '11-full-inventory-reward.png') });

  // 12. Special Event: Çiçek Festivali (Tile 9)
  await seedAndEnter(page, {
    phase: 'RESOLVING_TILE',
    lastTileOutcome: {
      tileIndex: 9,
      tileName: 'Çiçek Festivali',
      tileType: 'EVENT',
      cashDelta: 6,
      reputationDelta: 0,
      startPassBonusAwarded: 0,
      summary: 'Çiçek Festivali: Mönes +6 PP, Pril +3 PP kazandı.',
      isPhase2Placeholder: false,
    },
  });
  await expect(page.getByTestId('special-event-flower-festival')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '12-special-event-flower-festival.png') });

  // 13. Special Event: Gece Pazarı (Tile 23)
  await seedAndEnter(page, {
    phase: 'AWAITING_CHOICE',
    lastLandedTileIndex: 23,
    pendingChoice: {
      id: 'event-night-market-t5',
      type: 'EVENT_CHOICE',
      eventId: 'night-market',
      tileIndex: 23,
      title: 'Gece Pazarı',
      description:
        'Fenerlerle aydınlanan gece pazarında özel bir stant açtın. Kazancını nakit veya itibar olarak seç!',
      options: [
        { id: 'cash', label: '+8 Pati Parası', effectSummary: 'Kasana +8 PP eklenir.' },
        { id: 'reputation', label: '+1 İtibar', effectSummary: 'İtibar puanına +1 eklenir (+5 oyun sonu skoru).' },
      ],
    },
  });
  await expect(page.getByTestId('special-event-modal-night-market')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '13-special-event-night-market.png') });

  // 14. Shop with Card Discount (-4 PP)
  await seedAndEnter(page, { phase: 'SHOPPING' });
  await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
  await expect(page.getByTestId('shop-card-discount-badge')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '14-shop-card-discount.png') });
});
