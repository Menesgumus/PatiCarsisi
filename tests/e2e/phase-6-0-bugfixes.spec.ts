import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  createInitialGameState,
  createSequenceRng,
  ensureShopOffersForTurn,
} from '@/game-engine';
import type { BusinessId, GameSetupConfig, GameState } from '@/types';

const SAVE_KEY = 'pati_carsisi_save_v1';
const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-6-0');

function buildShopState(
  monesBiz: BusinessId,
  prilBiz: BusinessId,
  mutator?: (s: GameState) => GameState,
): GameState {
  const config: GameSetupConfig = {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: prilBiz },
    },
  };
  let state = createInitialGameState(config, createSequenceRng([1, 2, 3, 4, 5, 6]), {
    gameId: `e2e-p6-0-${monesBiz}`,
  });
  state = {
    ...state,
    phase: 'SHOPPING',
    round: 4,
    turnIndexInRound: 0,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...state.turnFlags,
      turnNumber: 7,
      startIncomeApplied: true,
      tileResolved: true,
    },
    history: [
      {
        id: 'p6-log-1',
        round: 4,
        turnNumber: 7,
        actorId: 'mones',
        message: 'Raund 4 · Mönes 4 attı ve Yatırım karesinde -4 PP indirim kazandı.',
        visibility: 'PUBLIC',
      },
    ],
  };
  state = ensureShopOffersForTurn(state, createSequenceRng([1, 2, 3, 4, 5, 6]));
  return mutator ? mutator(state) : state;
}

async function seedAndResume(page: Page, state: GameState) {
  await page.goto('/');
  await page.evaluate(
    ([key, payload]) => {
      window.localStorage.setItem(key, payload);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        schemaVersion: 5,
        revision: 10,
        tabId: 'p6-0-tab',
        savedAt: '2026-11-27T11:35:00.000Z',
        state,
      }),
    ] as const,
  );
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test.describe('Phase 6.0 Bug Fixes, Mobile Polish & Shop Consistency', () => {
  test('enforces SetupWizard character/business step guards, step-aware footer, and preserves back-navigation selections', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByTestId('menu-new-game').click();

    // Step 1: mode step shows mode guidance
    await expect(page.getByTestId('setup-footer-guidance')).toContainText('Oyun uzunluğunu');
    await expect(page.getByTestId('setup-tab-businesses')).toBeDisabled();
    await page.getByTestId('setup-next-to-characters').click();

    // Step 2: cannot proceed until both players select characters
    await expect(page.getByTestId('setup-next-to-businesses')).toBeDisabled();
    await expect(page.getByTestId('setup-tab-businesses')).toBeDisabled();
    await expect(page.getByTestId('setup-footer-guidance')).toContainText('karakter seçin');

    await page.getByTestId('character-card-tarcin').click();
    await expect(page.getByTestId('setup-next-to-businesses')).toBeDisabled();
    await page.getByTestId('character-card-pamuk').click();

    await expect(page.getByTestId('setup-next-to-businesses')).toBeEnabled();
    await expect(page.getByTestId('setup-footer-guidance')).toContainText('Karakter seçimi tamam');
    await page.screenshot({ path: path.join(SHOT_DIR, '01-setup-characters-step.png') });

    // Step 3: businesses step shows ONLY business guidance (never stale character warning)
    await page.getByTestId('setup-next-to-businesses').click();
    await expect(page.getByTestId('setup-footer-guidance')).not.toContainText('karakter');
    await expect(page.getByTestId('setup-footer-guidance')).toContainText('işletme seçin');
    await expect(page.getByTestId('setup-start-game')).toBeDisabled();

    await page.getByTestId('business-card-pati-kafe').click();
    await page.getByTestId('business-card-minik-kitapci').click();
    await expect(page.getByTestId('setup-start-game')).toBeEnabled();
    await page.screenshot({ path: path.join(SHOT_DIR, '02-setup-businesses-step.png') });

    // Going back preserves character picks cleanly
    await page.getByRole('button', { name: 'Geri' }).click();
    await expect(page.getByTestId('character-card-tarcin')).toBeVisible();
    await expect(page.getByTestId('setup-next-to-businesses')).toBeEnabled();
  });

  test('renders full player names & 1-tap ability trigger on 360x640, shows all UpgradeShop buy buttons above fold on 1280x800, and syncs shop quota', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });

    // 1. Desktop 1280x800 UpgradeShopModal ergonomics (all 3 buy buttons visible inside modal scroll viewport without clipping)
    const upgradeState = buildShopState('minik-kitapci', 'pati-kafe', (s) => ({
      ...s,
      turnModifiers: { ...s.turnModifiers, investmentUpgradeDiscount: 4 },
      players: {
        ...s.players,
        mones: {
          ...s.players.mones,
          cash: 75,
          inventory: [
            { instanceId: 'i1', itemId: 'indirim-kuponu', acquiredAtRound: 1, acquiredAtTurnNumber: 1, acquiredSource: 'STARTER' },
            { instanceId: 'i2', itemId: 'vitrin-cilasi', acquiredAtRound: 1, acquiredAtTurnNumber: 1, acquiredSource: 'STARTER' },
            null,
            null,
          ],
        },
      },
    }));
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedAndResume(page, upgradeState);
    await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('upgrade-shop-modal')).toBeVisible();

    // Check all 3 Geriştir buttons sit comfortably above footer fold
    for (const u of upgradeState.shop.upgradeOffers) {
      const btn = page.getByTestId(`upgrade-buy-btn-${u.upgradeId}`);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThan(760);
    }
    await page.screenshot({ path: path.join(SHOT_DIR, '05-upgrade-shop-1280x800.png') });
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // 2. Post-purchase Item Shop consistency (0/1 quota + remaining items disabled + current Round-4 history)
    const itemShopState = buildShopState('pati-butik', 'pati-kafe', (s) => ({
      ...s,
      players: { ...s.players, mones: { ...s.players.mones, cash: 60 } },
    }));
    await seedAndResume(page, itemShopState);
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await page.getByTestId('shop-ability-toggle').check();
    const firstOfferId = itemShopState.shop.offers[0]!.itemId;
    const secondOfferId = itemShopState.shop.offers[1]!.itemId;
    await page.getByTestId(`shop-buy-btn-${firstOfferId}`).click();
    await expect(page.getByTestId(`shop-paid-price-${firstOfferId}`)).toBeVisible();
    await expect(page.getByTestId('shop-modal')).toContainText('Satın Alma Hakkı: 0/1');
    await expect(page.getByTestId(`shop-buy-btn-${secondOfferId}`)).toBeDisabled();
    await expect(page.getByTestId(`shop-buy-btn-${secondOfferId}`)).toContainText('Tur Hakkı Doldu');
    await page.screenshot({ path: path.join(SHOT_DIR, '06-item-shop-post-purchase.png') });
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // Verify shared quota blocks Upgrade Shop too
    await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shared-purchase-quota')).toContainText('0/1');
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // 3. Mobile 360x640 check for Mönes & Pril full names, Round-4 history banner, and 1-tap ability modal
    const mones360 = buildShopState('pati-kafe', 'minik-kitapci', (s) => ({
      ...s,
      players: { ...s.players, mones: { ...s.players.mones, cash: 55 } },
    }));
    await page.setViewportSize({ width: 360, height: 640 });
    await seedAndResume(page, mones360);

    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      pillText: document.querySelector('[data-testid="topbar-active-player-pill"]')?.textContent ?? '',
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW + 2);
    expect(overflow.pillText.trim()).toBe('Mönes');
    await expect(page.getByTestId('last-event-banner')).toContainText('Raund 4');
    await expect(page.getByTestId('last-event-banner')).not.toContainText('Başlangıç zarı bekleniyor');

    await expect(page.getByTestId('mobile-ability-trigger-btn')).toBeVisible();
    await expect(page.getByTestId('mobile-ability-status-pill')).toContainText('Hazır');
    await page.screenshot({ path: path.join(SHOT_DIR, '03-mobile-360x640-game.png') });

    // Tap mobile ability trigger -> opens BusinessAbilityModal & confirms Sıcak İkram
    await page.getByTestId('mobile-ability-trigger-btn').click();
    await expect(page.getByTestId('business-ability-modal')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '04-mobile-360x640-ability-modal.png') });
    await page.getByTestId('confirm-use-business-ability-btn').click();
    await expect(page.getByTestId('mobile-ability-status-pill')).toContainText('Kullanıldı');

    // Pril name also unclipped on 360x640 across all 6 viewports check
    const pril360 = buildShopState('pati-kafe', 'miyav-pastanesi', (s) =>
      ensureShopOffersForTurn(
        {
          ...s,
          activePlayerId: 'pril',
          turnIndexInRound: 1,
          shop: {
            ...s.shop,
            upgradeOffers: [],
            upgradeOffersInitialized: false,
            upgradeOffersOwnerId: null,
          },
        },
        createSequenceRng([2, 4, 6]),
      ),
    );
    await seedAndResume(page, pril360);
    await expect(page.getByTestId('topbar-active-player-pill').filter({ visible: true }).first()).toHaveText('Pril');

    for (const vp of [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(vp);
      const m = await page.evaluate(() => ({
        s: document.documentElement.scrollWidth,
        c: document.documentElement.clientWidth,
      }));
      expect(m.s).toBeLessThanOrEqual(m.c + 2);
    }
  });
});
