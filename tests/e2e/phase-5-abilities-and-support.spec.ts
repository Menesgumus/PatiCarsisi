import { expect, test, type Page } from '@playwright/test';
import {
  createInitialGameState,
  createSequenceRng,
  ensureShopOffersForTurn,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type { BusinessId, GameSetupConfig, GameState } from '@/types';

const SAVE_KEY = 'pati_carsisi_save_v1';

function buildV5State(
  monesBiz: BusinessId,
  prilBiz: BusinessId,
  mutator?: (state: GameState) => GameState,
): GameState {
  const config: GameSetupConfig = {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: prilBiz },
    },
  };
  let state = createInitialGameState(config, createSequenceRng([1, 2, 3, 4, 5, 6]), {
    gameId: `e2e-p5-${monesBiz}-${prilBiz}`,
  });
  state = {
    ...state,
    phase: 'SHOPPING',
    round: 3,
    turnIndexInRound: 0,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...state.turnFlags,
      turnNumber: 5,
      startIncomeApplied: true,
      tileResolved: true,
    },
  };
  state = ensureShopOffersForTurn(state, createSequenceRng([1, 2, 3, 4, 5, 6]));
  if (mutator) {
    state = mutator(state);
  }
  return state;
}

async function seedAndResume(page: Page, state: GameState) {
  const envelope = {
    schemaVersion: 5,
    revision: 12,
    tabId: 'e2e-p5-tab',
    savedAt: '2026-11-27T10:00:00.000Z',
    state,
  };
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

test.describe('Phase 5 Business Abilities, Discount Order, Çarşı Desteği & UI Polish', () => {
  test('shows real signature abilities and removes Sonraki Faz placeholder in SetupWizard & HowToPlayModal', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Main Menu HowToPlayModal
    await page.getByTestId('menu-how-to-play').click();
    const guide = page.getByTestId('how-to-play-modal');
    await expect(guide).toBeVisible();
    await expect(guide).toContainText('Hızlı Başlangıç (7 Adım)');
    await expect(guide).not.toContainText('Sonraki Faz');
    await guide.getByTestId('how-to-play-section-modes-and-scoring').locator('button').click();
    await expect(guide).toContainText('50 + 24 + 15 = 89 puan');
    await page.getByRole('button', { name: 'Anladım, Kapat' }).click();

    // SetupWizard real business signature abilities (select 2 characters first as Phase 6.0 requires)
    await page.getByTestId('menu-new-game').click();
    await expect(page.getByTestId('setup-wizard')).toBeVisible();
    await expect(page.getByTestId('setup-wizard')).not.toContainText('Sonraki Faz');
    await page.getByTestId('setup-next-to-characters').click();
    await page.getByTestId('character-card-tarcin').click();
    await page.getByTestId('character-card-pamuk').click();
    await page.getByTestId('setup-next-to-businesses').click();
    await expect(page.getByTestId('setup-wizard')).toContainText('Sıcak İkram');
    await expect(page.getByTestId('setup-wizard')).toContainText('Okuma Kulübü');
    await expect(page.getByTestId('setup-wizard')).toContainText('Özel Tasarım');
    await expect(page.getByTestId('setup-wizard')).toContainText('Maçta 1 kez');
  });

  test('executes resource ability Sıcak İkram in SHOPPING, supports cancel without spending, and buys immediately in same turn', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const state = buildV5State('pati-kafe', 'minik-kitapci', (s) => ({
      ...s,
      players: {
        ...s.players,
        mones: { ...s.players.mones, cash: 50 },
      },
    }));
    await seedAndResume(page, state);

    // Open ability modal and cancel -> must keep ability ready & cash unchanged
    await page.getByTestId('open-business-ability-btn').click();
    const modal = page.getByTestId('business-ability-modal');
    await expect(modal).toBeVisible();
    await expect(page.getByText('Sıcak İkram — İşletme Yeteneği')).toBeVisible();
    await page.getByTestId('cancel-business-ability-btn').click();
    await expect(modal).toBeHidden();
    await expect(page.getByTestId('active-player-cash').filter({ visible: true }).first()).toContainText('50');

    // Confirm ability -> +7 PP (57 PP), badge marks Kullanıldı
    await page.getByTestId('open-business-ability-btn').click();
    await page.getByTestId('confirm-use-business-ability-btn').click();
    await expect(page.getByTestId('active-player-cash').filter({ visible: true }).first()).toContainText('57');
    await expect(page.getByTestId('business-ability-status-badge').filter({ visible: true }).first()).toContainText('Kullanıldı');
    await expect(page.getByTestId('open-business-ability-btn')).toHaveCount(0);

    // Purchase still available in same turn after using resource ability
    await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
    const upgradeOfferId = state.shop.upgradeOffers[0]!.upgradeId;
    await page.getByTestId(`upgrade-buy-btn-${upgradeOfferId}`).click();
    await expect(page.getByTestId(`upgrade-paid-price-${upgradeOfferId}`)).toBeVisible();
  });

  test('applies opt-in Okuma Kulübü in Upgrade Shop and preserves ability on full-inventory replace cancel for Özel Tasarım', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Minik Kitapçı - Okuma Kulübü opt-in
    const upgradeState = buildV5State('minik-kitapci', 'pati-kafe', (s) => ({
      ...s,
      players: {
        ...s.players,
        mones: { ...s.players.mones, cash: 60 },
      },
    }));
    await seedAndResume(page, upgradeState);
    await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
    const toggle = page.getByTestId('upgrade-ability-toggle');
    await expect(toggle).toBeVisible();
    await expect(toggle).not.toBeChecked(); // Strictly opt-in
    await toggle.check();
    const targetUpgradeId = upgradeState.shop.upgradeOffers[0]!.upgradeId;
    await page.getByTestId(`upgrade-buy-btn-${targetUpgradeId}`).click();
    await expect(page.getByTestId(`upgrade-paid-price-${targetUpgradeId}`)).toBeVisible();
    await expect(page.getByTestId('upgrade-ability-toggle')).toHaveCount(0);

    // 2. Pati Butik - Özel Tasarım with full 4/4 inventory: cancel replacement keeps ability unused
    const shopState = buildV5State('pati-butik', 'pati-kafe', (s) => ({
      ...s,
      players: {
        ...s.players,
        mones: {
          ...s.players.mones,
          cash: 60,
          inventory: [
            { instanceId: 'e1', itemId: 'semsiye', acquiredAtRound: 1, acquiredAtTurnNumber: 1, acquiredSource: 'STARTER' },
            { instanceId: 'e2', itemId: 'sans-tilsimi', acquiredAtRound: 1, acquiredAtTurnNumber: 1, acquiredSource: 'STARTER' },
            { instanceId: 'e3', itemId: 'tamir-cantasi', acquiredAtRound: 1, acquiredAtTurnNumber: 1, acquiredSource: 'STARTER' },
            { instanceId: 'e4', itemId: 'pazar-kuponu', acquiredAtRound: 1, acquiredAtTurnNumber: 1, acquiredSource: 'STARTER' },
          ],
        },
      },
      shop: {
        ...s.shop,
        offers: [
          { offerId: 'butik-o1', itemId: 'vitrin-cilasi', purchased: false },
          { offerId: 'butik-o2', itemId: 'sigorta-policesi', purchased: false },
          { offerId: 'butik-o3', itemId: 'reklam-brosuru', purchased: false },
        ],
      },
    }));
    await seedAndResume(page, shopState);
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    const shopToggle = page.getByTestId('shop-ability-toggle');
    await expect(shopToggle).not.toBeChecked();
    await shopToggle.check();

    // Buying without Pazar Kuponu opens replacement modal even with Özel Tasarım
    await page.getByTestId('shop-buy-btn-vitrin-cilasi').click();
    await expect(page.getByTestId('full-inventory-replace-modal')).toBeVisible();
    await page.getByTestId('cancel-replace-btn').click();
    await expect(page.getByTestId('shop-ability-toggle')).toBeVisible();

    // Confirm replacement -> buys item with discount and records Ödenen price
    await page.getByTestId('shop-buy-btn-vitrin-cilasi').click();
    await page.getByTestId('replace-slot-0').click();
    await expect(page.getByTestId('shop-paid-price-vitrin-cilasi')).toContainText('4 PP');
    await expect(page.getByTestId('shop-ability-toggle')).toHaveCount(0);
  });

  test('displays Çarşı Desteği round support banner on handover & board, and passes 6-viewport layout integrity', async ({
    page,
  }) => {
    const viewports = [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 360, height: 640 },
    ];

    const handoverSupportState = buildV5State('pati-kafe', 'pati-butik', (s) => ({
      ...s,
      phase: 'TURN_HANDOVER',
      round: 4,
      roundSupport: {
        lastSupportEvaluatedRound: 4,
        supportedPlayerId: 'mones',
        supportAmount: 4,
        scoreDifferenceBeforeSupport: 28,
      },
      players: {
        ...s.players,
        mones: {
          ...s.players.mones,
          business: syncBusinessFromUpgrades(s.players.mones.business, []),
        },
      },
    }));

    // Check Handover Çarşı Desteği banner & accept handover
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(
      ([key, payload]) => {
        window.localStorage.setItem(key, payload);
      },
      [
        SAVE_KEY,
        JSON.stringify({
          schemaVersion: 5,
          revision: 15,
          tabId: 'e2e-support',
          savedAt: '2026-11-27T10:00:00.000Z',
          state: handoverSupportState,
        }),
      ] as const,
    );
    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    const banner = page.getByTestId('round-support-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Çarşı Desteği');
    await expect(banner).toContainText('+4 PP');
    await page.getByRole('button', { name: 'Hazırım' }).click();
    await expect(page.getByTestId('game-screen')).toBeVisible();
    await expect(page.getByTestId('round-support-banner')).toBeVisible();

    // Verify all 6 viewports have no horizontal overflow and crisp investment tile badges
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const metrics = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollW).toBeLessThanOrEqual(metrics.clientW + 2);
      await expect(page.getByTestId('board-tile-6')).toBeVisible();
    }
  });
});
