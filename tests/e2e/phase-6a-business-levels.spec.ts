import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { BUSINESS_LEVEL_THRESHOLDS } from '@/game-data/economy';
import { UPGRADE_IDS, UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  createInitialGameState,
  createSequenceRng,
  ensureShopOffersForTurn,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type {
  BusinessId,
  GameSetupConfig,
  GameState,
  PurchasedUpgradeRecord,
  UpgradeId,
} from '@/types';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-6a');
const SAVE_KEY = 'pati_carsisi_save_v1';

const NEW_BUSINESS_IDS: readonly BusinessId[] = [
  'miyav-pastanesi',
  'cicekli-pati',
  'minik-kitapci',
  'balikci-tezgahi',
  'pati-butik',
];

function ensureShotDir() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
}

function attachErrorCollectors(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
  notFoundUrls: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const notFoundUrls: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() === 404) {
      notFoundUrls.push(res.url());
    }
  });

  return { consoleErrors, pageErrors, notFoundUrls };
}

function buildUpgradeRecords(ids: readonly UpgradeId[]): PurchasedUpgradeRecord[] {
  return ids.map((id, idx) => ({
    upgradeId: id,
    paidPrice: UPGRADES_BY_ID[id].basePrice,
    acquiredTurnNumber: 1,
    acquiredPersonalTurn: 1,
    lastTriggeredPersonalTurn: 1,
    // Keep order deterministic
    ...(idx < 0 ? {} : {}),
  }));
}

function buildV5ShoppingState(
  monesBiz: BusinessId,
  prilBiz: BusinessId,
  monesUpgradeCount: number,
): GameState {
  const config: GameSetupConfig = {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: prilBiz },
    },
  };
  let state = createInitialGameState(config, createSequenceRng([1, 2, 3, 4, 5, 6]), {
    gameId: `e2e-p6a-${monesBiz}-${monesUpgradeCount}`,
  });

  const ownedIds = UPGRADE_IDS.slice(0, monesUpgradeCount);
  const unownedIds = UPGRADE_IDS.slice(monesUpgradeCount, monesUpgradeCount + 3);

  state = {
    ...state,
    phase: 'SHOPPING',
    round: 6,
    turnIndexInRound: 0,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    players: {
      ...state.players,
      mones: {
        ...state.players.mones,
        cash: 180,
        reputation: 6,
        position: 6,
        turnsCompleted: 5,
        business: syncBusinessFromUpgrades(
          state.players.mones.business,
          buildUpgradeRecords(ownedIds),
        ),
      },
      pril: {
        ...state.players.pril,
        cash: 85,
        reputation: 4,
        position: 14,
        turnsCompleted: 5,
      },
    },
    turnFlags: {
      ...state.turnFlags,
      turnNumber: 11,
      startIncomeApplied: true,
      tileResolved: true,
    },
    history: [
      ...state.history,
      {
        id: 'p6a-r6-event',
        round: 6,
        turnNumber: 11,
        actorId: 'mones',
        message: 'Mönes Yatırım karesine geldi: geliştirmelerde -4 PP indirim!',
        visibility: 'PUBLIC',
      },
    ],
  };

  state = ensureShopOffersForTurn(state, createSequenceRng([1, 2, 3, 4, 5, 6]));
  state = {
    ...state,
    shop: {
      ...state.shop,
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: 'mones',
      upgradeOffers: unownedIds.map((upgradeId, i) => ({
        offerId: `p6a-upg-${i + 1}-${upgradeId}`,
        upgradeId,
        purchased: false,
      })),
    },
  };
  return state;
}

async function seedAndResume(page: Page, state: GameState) {
  const envelope = {
    schemaVersion: 5,
    revision: 15,
    tabId: 'e2e-p6a-tab',
    savedAt: '2026-11-27T12:00:00.000Z',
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

async function waitForLoadedImage(locator: ReturnType<Page['getByTestId']>) {
  await expect(locator).toBeVisible();
  await expect
    .poll(async () =>
      locator.evaluate((img) => {
        const el = img as HTMLImageElement;
        return el.complete && el.naturalWidth > 0;
      }),
    )
    .toBe(true);
}

test.describe('Phase 6A Business Level Artwork Integration', () => {
  test('preserves original 6 full business cards in Setup Wizard', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page.getByTestId('menu-new-game').click();
    await page.getByTestId('setup-next-to-characters').click();
    await page.getByTestId('character-card-tarcin').click();
    await page.getByTestId('character-card-pamuk').click();
    await page.getByTestId('setup-next-to-businesses').click();

    const allBizIds: BusinessId[] = ['pati-kafe', ...NEW_BUSINESS_IDS];
    for (const bizId of allBizIds) {
      const card = page.getByTestId(`business-card-${bizId}`);
      await expect(card).toBeVisible();
      const img = card.locator('img').first();
      await expect(img).toHaveAttribute('src', `/assets/businesses/${bizId}.webp`);
      await expect
        .poll(() =>
          img.evaluate((el) => {
            const image = el as HTMLImageElement;
            return image.complete && image.naturalWidth > 0;
          }),
        )
        .toBe(true);
    }

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('renders Level 1-5 comparison strips cleanly for all 5 new businesses', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 420 });
    await page.goto('/');

    const shotNames: Record<Exclude<BusinessId, 'pati-kafe'>, string> = {
      'miyav-pastanesi': '01-levels-miyav-pastanesi.png',
      'cicekli-pati': '02-levels-cicekli-pati.png',
      'minik-kitapci': '03-levels-minik-kitapci.png',
      'balikci-tezgahi': '04-levels-balikci-tezgahi.png',
      'pati-butik': '05-levels-pati-butik.png',
    };

    const levelTitles = BUSINESS_LEVEL_THRESHOLDS.map(
      (tier) => `Seviye ${tier.level} · ${tier.name}`,
    );

    for (const bizId of NEW_BUSINESS_IDS) {
      const bizDef = BUSINESSES_BY_ID[bizId];
      await page.evaluate(
        ({ id, name, titles }) => {
          const existing = document.getElementById('phase6a-level-compare');
          if (existing) existing.remove();

          const root = document.createElement('div');
          root.id = 'phase6a-level-compare';
          root.style.cssText =
            'position:fixed;inset:0;z-index:9999;background:#F7EFE0;padding:24px;display:flex;flex-direction:column;justify-content:center;gap:14px;font-family:system-ui,sans-serif;color:#3E3025;';

          const header = document.createElement('div');
          header.style.cssText =
            'display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #D4BEA0;padding-bottom:8px;';
          header.innerHTML = `<h2 style="margin:0;font-size:22px;font-weight:800;">${name} — Seviye 1 → Seviye 5 Gelişim Karşılaştırması</h2><span style="font-size:13px;font-weight:700;color:#7C5920;">768×768 Özgün WebP Serisi</span>`;
          root.appendChild(header);

          const grid = document.createElement('div');
          grid.style.cssText =
            'display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;';

          for (let lvl = 1; lvl <= 5; lvl++) {
            const card = document.createElement('div');
            card.style.cssText =
              'background:#FFFBF2;border:2px solid #B88D49;border-radius:16px;padding:10px;display:flex;flex-direction:column;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(62,48,37,0.08);';

            const frame = document.createElement('div');
            frame.style.cssText =
              'width:100%;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;';

            const img = document.createElement('img');
            img.src = `/assets/businesses/levels/${id}/level-${lvl}.webp`;
            img.alt = `${name} Seviye ${lvl}`;
            img.style.cssText =
              'width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply;';
            frame.appendChild(img);

            const caption = document.createElement('div');
            caption.style.cssText =
              'font-size:12px;font-weight:800;color:#5B493A;text-align:center;';
            caption.textContent = titles[lvl - 1] ?? '';

            card.appendChild(frame);
            card.appendChild(caption);
            grid.appendChild(card);
          }

          root.appendChild(grid);
          document.body.appendChild(root);
        },
        { id: bizId, name: bizDef.name, titles: levelTitles },
      );

      await expect
        .poll(() =>
          page.evaluate(() => {
            const imgs = Array.from(
              document.querySelectorAll('#phase6a-level-compare img'),
            ) as HTMLImageElement[];
            return (
              imgs.length === 5 &&
              imgs.every((img) => img.complete && img.naturalWidth === 768)
            );
          }),
        )
        .toBe(true);

      await page.screenshot({
        path: path.join(SHOT_DIR, shotNames[bizId as Exclude<BusinessId, 'pati-kafe'>]),
      });
    }

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('displays real previous and new level artwork in LevelUpCelebrationModal for all 5 new businesses', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    const cases: {
      bizId: Exclude<BusinessId, 'pati-kafe'>;
      startUpgrades: number;
      prevLevel: number;
      newLevel: number;
      shot: string;
    }[] = [
      {
        bizId: 'miyav-pastanesi',
        startUpgrades: 1,
        prevLevel: 1,
        newLevel: 2,
        shot: '08-levelup-miyav-pastanesi.png',
      },
      {
        bizId: 'cicekli-pati',
        startUpgrades: 3,
        prevLevel: 2,
        newLevel: 3,
        shot: '09-levelup-cicekli-pati.png',
      },
      {
        bizId: 'minik-kitapci',
        startUpgrades: 6,
        prevLevel: 3,
        newLevel: 4,
        shot: '10-levelup-minik-kitapci.png',
      },
      {
        bizId: 'balikci-tezgahi',
        startUpgrades: 9,
        prevLevel: 4,
        newLevel: 5,
        shot: '11-levelup-balikci-tezgahi.png',
      },
      {
        bizId: 'pati-butik',
        startUpgrades: 1,
        prevLevel: 1,
        newLevel: 2,
        shot: '12-levelup-pati-butik.png',
      },
    ];

    for (const c of cases) {
      const state = buildV5ShoppingState(c.bizId, 'pati-kafe', c.startUpgrades);
      await seedAndResume(page, state);

      await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
      await expect(page.getByTestId('upgrade-shop-modal')).toBeVisible();
      await page.locator('[data-testid^="upgrade-buy-btn-"]').first().click();

      await expect(page.getByTestId('level-up-celebration-modal')).toBeVisible();
      const prevImg = page.getByTestId('level-up-prev-artwork');
      const newImg = page.getByTestId('level-up-new-artwork');

      await expect(prevImg).toHaveAttribute(
        'src',
        `/assets/businesses/levels/${c.bizId}/level-${c.prevLevel}.webp`,
      );
      await expect(newImg).toHaveAttribute(
        'src',
        `/assets/businesses/levels/${c.bizId}/level-${c.newLevel}.webp`,
      );

      await waitForLoadedImage(prevImg);
      await waitForLoadedImage(newImg);
      await page.waitForTimeout(260);
      await page.screenshot({ path: path.join(SHOT_DIR, c.shot) });
    }

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('persists upgraded business level art across page reload and migrates legacy v4 save cleanly', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Level up miyav-pastanesi from L1 -> L2, reload page, resume & verify panel artwork
    const state = buildV5ShoppingState('miyav-pastanesi', 'pati-kafe', 1);
    await seedAndResume(page, state);

    await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
    await page.locator('[data-testid^="upgrade-buy-btn-"]').first().click();
    await page.getByTestId('level-up-close-btn').click();
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    const panelArtwork = page.getByTestId('business-panel-artwork').filter({ visible: true }).first();
    await expect(panelArtwork).toHaveAttribute(
      'src',
      '/assets/businesses/levels/miyav-pastanesi/level-2.webp',
    );
    await waitForLoadedImage(panelArtwork);

    // 2. Seed legacy schema v4 save with cicekli-pati (4 upgrades = Level 3) & resume
    const v5Base = buildV5ShoppingState('cicekli-pati', 'pati-butik', 4);
    const { signatureAbility: _dropM, ...legacyMonesBiz } = v5Base.players.mones.business;
    const { signatureAbility: _dropP, ...legacyPrilBiz } = v5Base.players.pril.business;
    const { roundSupport: _dropRs, ...legacyStateFields } = v5Base;
    void _dropM;
    void _dropP;
    void _dropRs;

    const v4Envelope = {
      schemaVersion: 4,
      revision: 8,
      tabId: 'e2e-v4-legacy',
      savedAt: '2026-11-26T10:00:00.000Z',
      state: {
        ...legacyStateFields,
        version: 4,
        players: {
          mones: { ...v5Base.players.mones, business: legacyMonesBiz },
          pril: { ...v5Base.players.pril, business: legacyPrilBiz },
        },
      },
    };

    await page.evaluate(
      ([key, payload]) => {
        window.localStorage.setItem(key, payload);
      },
      [SAVE_KEY, JSON.stringify(v4Envelope)] as const,
    );
    await page.reload();
    await page.getByTestId('menu-continue-game').click();

    const migratedPanelArtwork = page
      .getByTestId('business-panel-artwork')
      .filter({ visible: true })
      .first();
    await expect(migratedPanelArtwork).toHaveAttribute(
      'src',
      '/assets/businesses/levels/cicekli-pati/level-3.webp',
    );
    await waitForLoadedImage(migratedPanelArtwork);

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('displays new level artwork across tablet, phone, details modal, and 6 responsive viewports without overflow or errors', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);

    // 1280x800 tablet/desktop game screen with balikci-tezgahi Level 3
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedAndResume(page, buildV5ShoppingState('balikci-tezgahi', 'cicekli-pati', 4));

    const panelArtwork = page.getByTestId('business-panel-artwork').filter({ visible: true }).first();
    await expect(panelArtwork).toHaveAttribute(
      'src',
      '/assets/businesses/levels/balikci-tezgahi/level-3.webp',
    );
    await waitForLoadedImage(panelArtwork);
    await page.screenshot({ path: path.join(SHOT_DIR, '06-tablet-game-screen.png') });

    // BusinessDetailsModal with minik-kitapci Level 4
    await seedAndResume(page, buildV5ShoppingState('minik-kitapci', 'pati-butik', 7));
    await page.getByTestId('inspect-business-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('business-details-modal')).toBeVisible();
    const detailsArtwork = page.getByTestId('business-details-artwork');
    await expect(detailsArtwork).toHaveAttribute(
      'src',
      '/assets/businesses/levels/minik-kitapci/level-4.webp',
    );
    await waitForLoadedImage(detailsArtwork);
    await page.screenshot({ path: path.join(SHOT_DIR, '13-business-details-minik-kitapci.png') });
    await page.getByRole('button', { name: 'Kapat' }).last().click();

    // Check remaining landscape & tablet & small viewports for zero horizontal overflow
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 844, height: 390 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Unexpected horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    // 390x844 portrait phone game screen + mobile business summary strip (pati-butik Level 4)
    await page.setViewportSize({ width: 390, height: 844 });
    await seedAndResume(page, buildV5ShoppingState('pati-butik', 'miyav-pastanesi', 8));
    const mobileStrip = page.getByTestId('mobile-business-summary');
    await expect(mobileStrip).toBeVisible();
    const mobileArtwork = page.getByTestId('mobile-business-summary-artwork');
    await expect(mobileArtwork).toHaveAttribute(
      'src',
      '/assets/businesses/levels/pati-butik/level-4.webp',
    );
    await waitForLoadedImage(mobileArtwork);

    const phoneOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(phoneOverflow).toBe(false);

    await page.screenshot({ path: path.join(SHOT_DIR, '07-phone-game-screen.png') });
    await mobileStrip.screenshot({
      path: path.join(SHOT_DIR, '14-mobile-business-summary-strip.png'),
    });

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });
});
