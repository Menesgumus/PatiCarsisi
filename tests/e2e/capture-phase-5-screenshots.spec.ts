import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  createInitialGameState,
  createSequenceRng,
  ensureShopOffersForTurn,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type { BusinessId, GameSetupConfig, GameState } from '@/types';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-5');
const SAVE_KEY = 'pati_carsisi_save_v1';

function makeSeededState(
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
    gameId: `shot-p5-${monesBiz}`,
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
  };
  state = ensureShopOffersForTurn(state, createSequenceRng([1, 2, 3, 4, 5, 6]));
  state = {
    ...state,
    history: [
      {
        id: 'shot-h-1',
        round: 4,
        turnNumber: 7,
        actorId: 'mones',
        message: 'Raund 4 · Mönes 4 attı ve Küçük Sipariş karesinde +8 PP kazandı.',
        visibility: 'PUBLIC',
      },
    ],
  };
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
        revision: 18,
        tabId: 'shot-tab',
        savedAt: '2026-11-27T10:30:00.000Z',
        state,
      }),
    ] as const,
  );
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

test('captures all 10 Phase 5 visual & responsive verification screenshots', async ({
  page,
}) => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  // 1. SetupWizard real business signature abilities (Real Flow with 2 selected characters)
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByTestId('menu-new-game').click();
  await page.getByTestId('setup-next-to-characters').click();
  await page.getByTestId('character-card-tarcin').click();
  await page.getByTestId('character-card-pamuk').click();
  await page.getByTestId('setup-next-to-businesses').click();
  await expect(page.getByTestId('setup-wizard')).toContainText('Sıcak İkram');
  await page.screenshot({
    path: path.join(SHOT_DIR, '01-setup-business-abilities.png'),
    fullPage: true,
  });

  // 2. Desktop 1280x800 active game with BusinessAbilityButton ready
  const desktopReady = makeSeededState('pati-kafe', 'minik-kitapci', (s) => ({
    ...s,
    players: {
      ...s.players,
      mones: { ...s.players.mones, cash: 55, reputation: 4 },
    },
  }));
  await seedAndResume(page, desktopReady);
  await expect(page.getByTestId('open-business-ability-btn')).toBeVisible();
  await page.screenshot({
    path: path.join(SHOT_DIR, '02-game-desktop-ability-ready.png'),
  });

  // 3. BusinessAbilityModal open (resource ability confirmation preview)
  await page.getByTestId('open-business-ability-btn').click();
  await expect(page.getByTestId('business-ability-modal')).toBeVisible();
  await page.screenshot({
    path: path.join(SHOT_DIR, '03-ability-confirm-modal.png'),
  });
  await page.getByTestId('confirm-use-business-ability-btn').click();
  await expect(page.getByTestId('active-player-cash').filter({ visible: true }).first()).toContainText('62');

  // 4. BusinessDetailsModal showing ability status ("Kullanıldı") & passives
  await page.getByTestId('inspect-business-btn').click();
  await expect(page.getByTestId('business-details-modal')).toBeVisible();
  await page.screenshot({
    path: path.join(SHOT_DIR, '06-business-details-ability-used.png'),
  });
  await page.getByRole('button', { name: 'Kapat' }).first().click();

  // 5. UpgradeShopModal with Okuma Kulübü opt-in checked
  const kitapciState = makeSeededState('minik-kitapci', 'pati-kafe', (s) => ({
    ...s,
    turnModifiers: {
      ...s.turnModifiers,
      investmentUpgradeDiscount: 4,
    },
    players: {
      ...s.players,
      mones: { ...s.players.mones, cash: 64 },
    },
  }));
  await seedAndResume(page, kitapciState);
  await page.getByTestId('open-upgrades-btn').filter({ visible: true }).first().click();
  await page.getByTestId('upgrade-ability-toggle').check();
  await page.screenshot({
    path: path.join(SHOT_DIR, '04-upgrade-shop-okuma-kulubu.png'),
  });
  await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

  // 6. ShopModal with Özel Tasarım opt-in checked -> purchase via real UI so quota hits 0/1 and Ödenen appears consistently
  const butikState = makeSeededState('pati-butik', 'pati-kafe', (s) => ({
    ...s,
    players: {
      ...s.players,
      mones: { ...s.players.mones, cash: 60 },
    },
    shop: {
      ...s.shop,
      purchasesUsedThisTurn: 0,
      offers: [
        { offerId: 'b1', itemId: 'vitrin-cilasi', purchased: false },
        { offerId: 'b2', itemId: 'sans-tilsimi', purchased: false },
        { offerId: 'b3', itemId: 'semsiye', purchased: false },
      ],
    },
  }));
  await seedAndResume(page, butikState);
  await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
  await page.getByTestId('shop-ability-toggle').check();
  await page.getByTestId('shop-buy-btn-semsiye').click();
  await expect(page.getByTestId('shop-paid-price-semsiye')).toBeVisible();
  await page.screenshot({
    path: path.join(SHOT_DIR, '05-item-shop-ozel-tasarim.png'),
  });
  await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

  // 7. TurnHandoverOverlay with friendly Çarşı Desteği banner
  const handoverSupport = makeSeededState('pati-kafe', 'pati-butik', (s) => ({
    ...s,
    phase: 'TURN_HANDOVER',
    round: 4,
    roundSupport: {
      lastSupportEvaluatedRound: 4,
      supportedPlayerId: 'mones',
      supportAmount: 4,
      scoreDifferenceBeforeSupport: 27,
    },
    players: {
      ...s.players,
      mones: {
        ...s.players.mones,
        cash: 34,
        business: syncBusinessFromUpgrades(s.players.mones.business, []),
      },
      pril: {
        ...s.players.pril,
        cash: 57,
      },
    },
  }));
  await page.goto('/');
  await page.evaluate(
    ([key, payload]) => {
      window.localStorage.setItem(key, payload);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        schemaVersion: 5,
        revision: 22,
        tabId: 'shot-handover',
        savedAt: '2026-11-27T10:35:00.000Z',
        state: handoverSupport,
      }),
    ] as const,
  );
  await page.reload();
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('round-support-banner')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(SHOT_DIR, '07-round-support-handover.png'),
  });

  // 8. HowToPlayModal overhauled Phase 5 rulebook
  await page.goto('/');
  await page.getByTestId('menu-how-to-play').click();
  await expect(page.getByTestId('how-to-play-modal')).toBeVisible();
  await page.screenshot({
    path: path.join(SHOT_DIR, '08-how-to-play-guide.png'),
  });
  await page.getByRole('button', { name: 'Anladım, Kapat' }).click();

  // 9. Mobile portrait 390x844
  await page.setViewportSize({ width: 390, height: 844 });
  await seedAndResume(page, desktopReady);
  await page.screenshot({
    path: path.join(SHOT_DIR, '09-mobile-portrait-390x844.png'),
  });

  // 10. Mobile compact 360x640
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(page.getByTestId('board-tile-6')).toBeVisible();
  await page.screenshot({
    path: path.join(SHOT_DIR, '10-mobile-compact-360x640.png'),
  });
});
