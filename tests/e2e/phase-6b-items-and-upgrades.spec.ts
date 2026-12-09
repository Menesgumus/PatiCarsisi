import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ITEM_CATALOG } from '@/game-data/items';
import { UPGRADE_CATALOG, UPGRADE_IDS, UPGRADES_BY_ID } from '@/game-data/upgrades';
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
  InventoryItemInstance,
  ItemId,
  PurchasedUpgradeRecord,
  UpgradeId,
} from '@/types';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-6b');
const SAVE_KEY = 'pati_carsisi_save_v1';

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

function makeItemInstance(id: ItemId, slotIndex: number): InventoryItemInstance {
  return {
    instanceId: `p6b-item-${slotIndex}-${id}`,
    itemId: id,
    acquiredAtRound: 2,
    acquiredAtTurnNumber: 3,
    acquiredSource: 'SHOP',
  };
}

function buildUpgradeRecords(ids: readonly UpgradeId[]): PurchasedUpgradeRecord[] {
  return ids.map((id) => ({
    upgradeId: id,
    paidPrice: UPGRADES_BY_ID[id].basePrice,
    acquiredTurnNumber: 4,
    acquiredPersonalTurn: 2,
    lastTriggeredPersonalTurn: 2,
  }));
}

function buildBaseV5State(
  options: {
    monesBiz?: BusinessId;
    prilBiz?: BusinessId;
    items?: readonly (ItemId | null)[];
    ownedUpgrades?: readonly UpgradeId[];
    shopOffers?: readonly ItemId[];
    upgradeOffers?: readonly UpgradeId[];
    mutator?: (state: GameState) => Partial<GameState>;
  } = {},
): GameState {
  const monesBiz = options.monesBiz ?? 'pati-butik';
  const prilBiz = options.prilBiz ?? 'miyav-pastanesi';
  const config: GameSetupConfig = {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: prilBiz },
    },
  };
  let state = createInitialGameState(config, createSequenceRng([1, 2, 3, 4, 5, 6]), {
    gameId: 'e2e-p6b-game',
  });

  const invList: (InventoryItemInstance | null)[] = [0, 1, 2, 3].map((idx) => {
    const id = options.items?.[idx] ?? null;
    return id ? makeItemInstance(id, idx) : null;
  });

  const owned = options.ownedUpgrades ?? [];
  const defaultOffers: readonly UpgradeId[] =
    options.upgradeOffers ??
    UPGRADE_IDS.filter((id) => !owned.includes(id)).slice(0, 3);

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
        cash: 185,
        reputation: 6,
        position: 6,
        turnsCompleted: 5,
        inventory: invList,
        business: syncBusinessFromUpgrades(
          state.players.mones.business,
          buildUpgradeRecords(owned),
        ),
      },
      pril: {
        ...state.players.pril,
        cash: 90,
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
        id: 'p6b-r6-history',
        round: 6,
        turnNumber: 11,
        actorId: 'mones',
        message: 'Mönes Çarşı Meydanı turunda yeni eşya ve geliştirmeleri inceledi.',
        visibility: 'PUBLIC',
      },
    ],
  };

  state = ensureShopOffersForTurn(state, createSequenceRng([1, 2, 3, 4, 5, 6]));
  state = {
    ...state,
    shop: {
      ...state.shop,
      offers: (
        options.shopOffers ?? ['reklam-brosuru', 'musteri-cani', 'hediye-paketi']
      ).map((itemId, i) => ({
        offerId: `p6b-s-${i + 1}-${itemId}`,
        itemId,
        purchased: false,
      })),
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: 'mones',
      upgradeOffers: defaultOffers.map((upgradeId, i) => ({
        offerId: `p6b-u-${i + 1}-${upgradeId}`,
        upgradeId,
        purchased: false,
      })),
    },
  };

  if (options.mutator) {
    state = { ...state, ...options.mutator(state) };
  }
  return state;
}

async function seedAndResume(page: Page, state: GameState) {
  const envelope = {
    schemaVersion: 5,
    revision: 18,
    tabId: 'e2e-p6b-tab',
    savedAt: '2026-11-27T13:30:00.000Z',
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

async function waitForLoadedImgsInside(
  page: Page,
  selector: string,
  expectedMinCount = 1,
) {
  await expect
    .poll(() =>
      page.evaluate(
        ({ sel, min }) => {
          const imgs = Array.from(document.querySelectorAll(sel)).filter(
            (el): el is HTMLImageElement =>
              el instanceof HTMLImageElement &&
              el.offsetParent !== null,
          );
          return (
            imgs.length >= min &&
            imgs.every((img) => img.complete && img.naturalWidth > 0)
          );
        },
        { sel: selector, min: expectedMinCount },
      ),
    )
    .toBe(true);
}

test.describe('Phase 6B Item & Business Upgrade Artwork Integration', () => {
  test('renders comparison galleries for all 20 items and 24 upgrades with zero errors', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto('/');

    // 1. All 20 items comparison gallery
    const itemEntries = ITEM_CATALOG.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      usageWindowLabel: item.usageWindowLabel,
    }));

    await page.evaluate((items) => {
      const existing = document.getElementById('phase6b-gallery');
      if (existing) existing.remove();

      const root = document.createElement('div');
      root.id = 'phase6b-gallery';
      root.style.cssText =
        'position:fixed;inset:0;z-index:9999;background:#F7EFE0;padding:20px 24px;display:flex;flex-direction:column;justify-content:center;gap:12px;font-family:system-ui,sans-serif;color:#3E3025;';

      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #D4BEA0;padding-bottom:8px;';
      header.innerHTML =
        '<h2 style="margin:0;font-size:21px;font-weight:800;">Pati Çarşısı — 20 Eşya Görsel Galerisi (Phase 6B)</h2><span style="font-size:13px;font-weight:700;color:#7C5920;">2 Özgün + 18 Yeni (512×512 WebP)</span>';
      root.appendChild(header);

      const grid = document.createElement('div');
      grid.style.cssText =
        'display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;';

      for (const item of items) {
        const card = document.createElement('div');
        card.style.cssText =
          'background:#FFFBF2;border:2px solid #B88D49;border-radius:14px;padding:8px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;';

        const frame = document.createElement('div');
        frame.style.cssText =
          'width:104px;height:104px;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:10px;background:#F7F0E3;';

        const img = document.createElement('img');
        img.src = `/assets/items/${item.id}.webp`;
        img.alt = item.name;
        img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
        frame.appendChild(img);

        const title = document.createElement('div');
        title.style.cssText = 'font-size:12px;font-weight:800;line-height:1.2;';
        title.textContent = item.name;

        const meta = document.createElement('div');
        meta.style.cssText = 'font-size:10px;font-weight:600;color:#7C5920;';
        meta.textContent = `${item.usageWindowLabel} · ${item.price} PP`;

        card.appendChild(frame);
        card.appendChild(title);
        card.appendChild(meta);
        grid.appendChild(card);
      }

      root.appendChild(grid);
      document.body.appendChild(root);
    }, itemEntries);

    await waitForLoadedImgsInside(page, '#phase6b-gallery img', 20);
    await page.screenshot({
      path: path.join(SHOT_DIR, '01-gallery-all-20-items.png'),
    });

    // 2–5. 4 upgrade gallery pages (U01-U06, U07-U12, U13-U18, U19-U24)
    await page.setViewportSize({ width: 1280, height: 640 });
    const upgradeBatches = [
      { slice: UPGRADE_CATALOG.slice(0, 6), label: 'U01–U06', shot: '02-gallery-upgrades-u01-u06.png' },
      { slice: UPGRADE_CATALOG.slice(6, 12), label: 'U07–U12', shot: '03-gallery-upgrades-u07-u12.png' },
      { slice: UPGRADE_CATALOG.slice(12, 18), label: 'U13–U18', shot: '04-gallery-upgrades-u13-u18.png' },
      { slice: UPGRADE_CATALOG.slice(18, 24), label: 'U19–U24', shot: '05-gallery-upgrades-u19-u24.png' },
    ];

    for (const batch of upgradeBatches) {
      const entries = batch.slice.map((u) => ({
        id: u.id,
        name: u.name,
        basePrice: u.basePrice,
        effectSummary: u.effectSummary,
      }));
      await page.evaluate(
        ({ list, label }) => {
          const existing = document.getElementById('phase6b-gallery');
          if (existing) existing.remove();

          const root = document.createElement('div');
          root.id = 'phase6b-gallery';
          root.style.cssText =
            'position:fixed;inset:0;z-index:9999;background:#F7EFE0;padding:24px;display:flex;flex-direction:column;justify-content:center;gap:14px;font-family:system-ui,sans-serif;color:#3E3025;';

          const header = document.createElement('div');
          header.style.cssText =
            'display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #D4BEA0;padding-bottom:8px;';
          header.innerHTML = `<h2 style="margin:0;font-size:22px;font-weight:800;">İşletme Geliştirmeleri — ${label} (Phase 6B)</h2><span style="font-size:13px;font-weight:700;color:#7C5920;">512×512 Özgün WebP Serisi</span>`;
          root.appendChild(header);

          const grid = document.createElement('div');
          grid.style.cssText =
            'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;';

          for (const upg of list) {
            const card = document.createElement('div');
            card.style.cssText =
              'background:#FFFBF2;border:2px solid #B88D49;border-radius:16px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;';

            const frame = document.createElement('div');
            frame.style.cssText =
              'width:152px;height:152px;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:12px;background:#F7F0E3;';

            const img = document.createElement('img');
            img.src = `/assets/upgrades/${upg.id.toLowerCase()}.webp`;
            img.alt = `${upg.id} ${upg.name}`;
            img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
            frame.appendChild(img);

            const title = document.createElement('div');
            title.style.cssText = 'font-size:14px;font-weight:800;';
            title.textContent = `${upg.id} · ${upg.name} (${upg.basePrice} PP)`;

            const summary = document.createElement('div');
            summary.style.cssText = 'font-size:11px;font-weight:600;color:#245234;';
            summary.textContent = upg.effectSummary;

            card.appendChild(frame);
            card.appendChild(title);
            card.appendChild(summary);
            grid.appendChild(card);
          }

          root.appendChild(grid);
          document.body.appendChild(root);
        },
        { list: entries, label: batch.label },
      );

      await waitForLoadedImgsInside(page, '#phase6b-gallery img', 6);
      await page.screenshot({ path: path.join(SHOT_DIR, batch.shot) });
    }

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('renders real item artworks in full inventory (desktop & mobile), survives reload, and migrates legacy v4 saves', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);
    const invItems: readonly ItemId[] = [
      'cifte-zar',
      'pati-haritasi',
      'sigorta-policesi',
      'kurabiye-kutusu',
    ];

    const state = buildBaseV5State({
      items: invItems,
      ownedUpgrades: ['U01', 'U07', 'U15', 'U24'],
    });

    // Desktop 1280x800
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedAndResume(page, state);

    for (let i = 0; i < 4; i++) {
      const img = page
        .getByTestId(`inventory-slot-${i}`)
        .filter({ visible: true })
        .first()
        .locator('img');
      await expect(img).toHaveAttribute('src', `/assets/items/${invItems[i]}.webp`);
      await expect
        .poll(() =>
          img.evaluate((el) => {
            const image = el as HTMLImageElement;
            return image.complete && image.naturalWidth === 512;
          }),
        )
        .toBe(true);
    }
    await page.screenshot({ path: path.join(SHOT_DIR, '06-desktop-full-inventory.png') });

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await waitForLoadedImgsInside(page, '[data-testid^="inventory-slot-"] img', 4);
    await page.screenshot({ path: path.join(SHOT_DIR, '07-mobile-full-inventory.png') });

    // Reload persistence check
    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    await expect(
      page
        .getByTestId('inventory-slot-0')
        .filter({ visible: true })
        .first()
        .locator('img'),
    ).toHaveAttribute('src', '/assets/items/cifte-zar.webp');

    // Legacy v4 save compatibility check
    await page.setViewportSize({ width: 1280, height: 800 });
    const v5Ref = buildBaseV5State({
      items: ['tamir-cantasi', 'semsiye', 'takas-fisi', 'vitrin-cilasi'],
      ownedUpgrades: ['U02', 'U09', 'U18'],
    });
    const { signatureAbility: _dropM, ...legacyMonesBiz } = v5Ref.players.mones.business;
    const { signatureAbility: _dropP, ...legacyPrilBiz } = v5Ref.players.pril.business;
    const { roundSupport: _dropRs, ...legacyStateFields } = v5Ref;
    void _dropM;
    void _dropP;
    void _dropRs;

    const v4Envelope = {
      schemaVersion: 4,
      revision: 9,
      tabId: 'e2e-p6b-v4',
      savedAt: '2026-11-26T10:00:00.000Z',
      state: {
        ...legacyStateFields,
        version: 4,
        players: {
          mones: { ...v5Ref.players.mones, business: legacyMonesBiz },
          pril: { ...v5Ref.players.pril, business: legacyPrilBiz },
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

    await expect(
      page
        .getByTestId('inventory-slot-0')
        .filter({ visible: true })
        .first()
        .locator('img'),
    ).toHaveAttribute('src', '/assets/items/tamir-cantasi.webp');

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('renders real artwork across Item Shop, Upgrade Shop, Purchased Upgrades, Level-Up, and 360x640 Mobile Shop', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    const state = buildBaseV5State({
      monesBiz: 'minik-kitapci',
      items: ['pazar-kuponu', 'indirim-kuponu', 'vitrin-cilasi', null],
      ownedUpgrades: ['U01', 'U02', 'U05', 'U07', 'U10', 'U15', 'U17', 'U22'],
      shopOffers: ['reklam-brosuru', 'musteri-cani', 'hediye-paketi'],
      upgradeOffers: ['U08', 'U12', 'U24'],
    });
    await seedAndResume(page, state);

    // 8. Item Shop
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="shop-modal"] img', 4);
    await page.screenshot({ path: path.join(SHOT_DIR, '08-item-shop.png') });
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // 9. Upgrade Shop (also verify all 3 buy buttons fit in viewport)
    await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('upgrade-shop-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="upgrade-shop-modal"] img', 5);
    for (const id of ['U08', 'U12', 'U24']) {
      await expect(page.getByTestId(`upgrade-buy-btn-${id}`)).toBeInViewport();
    }
    await page.screenshot({ path: path.join(SHOT_DIR, '09-upgrade-shop.png') });
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // 15. Purchased Upgrades List inside BusinessDetailsModal
    await page.getByTestId('inspect-business-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('business-details-modal')).toBeVisible();
    const purchasedList = page.getByTestId('purchased-upgrades-list');
    await purchasedList.scrollIntoViewIfNeeded();
    await waitForLoadedImgsInside(page, '[data-testid="purchased-upgrades-list"] img', 8);
    await page.screenshot({ path: path.join(SHOT_DIR, '15-purchased-upgrades-list.png') });
    await page.getByRole('button', { name: 'Kapat' }).last().click();

    // Level-Up Celebration upgrade artwork check (from 1 upgrade -> 2 upgrades)
    await seedAndResume(
      page,
      buildBaseV5State({
        monesBiz: 'miyav-pastanesi',
        ownedUpgrades: ['U01'],
        upgradeOffers: ['U24', 'U02', 'U03'],
      }),
    );
    await page.getByTestId('panel-open-upgrade-shop-btn').filter({ visible: true }).first().click();
    await page.getByTestId('upgrade-buy-btn-U24').click();
    await expect(page.getByTestId('level-up-celebration-modal')).toBeVisible();
    await expect(page.getByTestId('level-up-upgrade-artwork')).toHaveAttribute(
      'src',
      '/assets/upgrades/u24.webp',
    );
    await page.getByTestId('level-up-close-btn').click();
    await page.getByRole('button', { name: 'Mağazadan Çık' }).click();

    // 16. 360x640 Mobile Item Shop + 6-viewport overflow audit
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    await page.setViewportSize({ width: 360, height: 640 });
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="shop-modal"] img', 3);
    await page.screenshot({ path: path.join(SHOT_DIR, '16-mobile-360x640-shop.png') });

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });

  test('renders real artworks in Item Detail, Post-Roll Dice, Double Dice, Expense Defense, Replace, and Free Reward modals', async ({
    page,
  }) => {
    ensureShotDir();
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // 10. Item Detail modal with Takas Fişi + swap targets
    await seedAndResume(
      page,
      buildBaseV5State({
        items: ['takas-fisi', 'ortak-ikram', 'kestirme-bilet', 'altin-kurdele'],
      }),
    );
    await page.getByTestId('inventory-slot-0').filter({ visible: true }).first().click();
    await expect(page.getByTestId('item-detail-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="item-detail-modal"] img', 4);
    await page.screenshot({ path: path.join(SHOT_DIR, '10-item-detail-modal.png') });
    await page.getByRole('button', { name: 'Kapat' }).last().click();

    // 13. Full Inventory Replace modal
    await page.getByTestId('open-shop-btn').filter({ visible: true }).first().click();
    await page.getByTestId('shop-buy-btn-reklam-brosuru').click();
    await expect(page.getByTestId('full-inventory-replace-modal')).toBeVisible();
    await expect(page.getByTestId('replace-incoming-item-artwork')).toHaveAttribute(
      'src',
      '/assets/items/reklam-brosuru.webp',
    );
    await waitForLoadedImgsInside(page, '[data-testid="full-inventory-replace-modal"] img', 5);
    await page.screenshot({ path: path.join(SHOT_DIR, '13-full-inventory-replace.png') });

    // 11. Post-Roll Dice Modifier modal
    await seedAndResume(
      page,
      buildBaseV5State({
        items: ['tekrar-sansi', 'pati-haritasi', 'hizli-teslimat', null],
        mutator: () => ({
          phase: 'POST_ROLL',
          lastDiceRoll: 3,
          diceState: {
            originalRoll: 3,
            effectiveRoll: 3,
            doubleDiceOptions: null,
            modifiedByItemId: null,
          },
          turnFlags: {
            turnNumber: 11,
            startIncomeApplied: true,
            startPassBonusApplied: false,
            tileResolved: false,
            cardResolved: false,
            legacyTurnCompatMode: false,
            optionalItemUsedThisTurn: false,
            defenseItemUsedThisTurn: false,
            diceModifierUsedThisTurn: false,
          },
        }),
      }),
    );
    await expect(page.getByTestId('dice-modifier-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="dice-modifier-modal"] img', 2);
    await page.screenshot({ path: path.join(SHOT_DIR, '11-post-roll-dice-item.png') });

    // Double Dice modal item presentation check
    await seedAndResume(
      page,
      buildBaseV5State({
        items: ['cifte-zar', null, null, null],
        mutator: () => ({
          phase: 'AWAITING_DICE_CHOICE',
          diceState: {
            originalRoll: null,
            effectiveRoll: null,
            doubleDiceOptions: [2, 5],
            modifiedByItemId: null,
          },
        }),
      }),
    );
    await expect(page.getByTestId('double-dice-modal')).toBeVisible();
    await expect(page.getByTestId('double-dice-item-artwork')).toHaveAttribute(
      'src',
      '/assets/items/cifte-zar.webp',
    );

    // 12. Expense Defense modal with Sigorta Poliçesi, Tamir Çantası & Şemsiye
    await seedAndResume(
      page,
      buildBaseV5State({
        items: ['sigorta-policesi', 'tamir-cantasi', 'semsiye', null],
        mutator: () => ({
          phase: 'AWAITING_EXPENSE_RESPONSE',
          pendingExpense: {
            id: 'p6b-exp-1',
            source: 'TILE',
            tileIndex: 18,
            tileName: 'Fatura',
            baseAmount: 10,
            startPassBonusAwarded: 0,
          },
        }),
      }),
    );
    await expect(page.getByTestId('expense-defense-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="expense-defense-modal"] img', 3);
    await page.screenshot({ path: path.join(SHOT_DIR, '12-expense-defense-modal.png') });

    // 14. Reward Free Item Replacement modal
    await seedAndResume(
      page,
      buildBaseV5State({
        items: ['cifte-zar', 'kurabiye-kutusu', 'altin-kurdele', 'vitrin-cilasi'],
        mutator: (s) => ({
          phase: 'AWAITING_REWARD_INVENTORY',
          decks: {
            ...s.decks,
            rewardDrawPile: s.decks.rewardDrawPile.filter((id) => id !== 'R01'),
          },
          pendingCard: {
            cardId: 'R01',
            deckType: 'REWARD',
            gameId: 'e2e-p6b-game',
            actorId: 'mones',
            turnNumber: 11,
            resolutionId: 'p6b-rew-res',
            revealState: 'REVEALED',
            selectedOptionId: null,
            pendingReward: {
              itemId: 'carsi-pasaportu',
              sourceCardId: 'R01',
              resolutionId: 'p6b-rew-res',
            },
            appliedEffects: [],
            applied: false,
            continuationPhase: 'SHOPPING',
          },
        }),
      }),
    );
    await expect(page.getByTestId('reward-inventory-modal')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="reward-inventory-modal"] img', 5);
    await page.screenshot({ path: path.join(SHOT_DIR, '14-reward-free-item.png') });

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.notFoundUrls).toEqual([]);
  });
});
