import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { BUSINESS_ABILITY_CATALOG } from '@/game-data/business-abilities';
import { BUSINESS_INTERIOR_ASSETS, BUSINESS_ABILITY_ASSETS } from '@/game-data/assets';
import { BUSINESSES } from '@/game-data/businesses';
import { createInitialGameState, createSequenceRng, ensureShopOffersForTurn } from '@/game-engine';
import { SAVE_SCHEMA_VERSION, SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import type { BusinessId, GameState, SaveEnvelope } from '@/types';

const SHOT_DIR = path.resolve('docs/screenshots/phase-6d');
const DESKTOP = { width: 1280, height: 800 };
const SMALL_PHONE = { width: 360, height: 640 };
const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const NEW_ART = /\/assets\/(abilities\/|businesses\/interiors\/)/;

test.use({ viewport: DESKTOP });
test.beforeAll(async () => {
  await fs.mkdir(SHOT_DIR, { recursive: true });
});

function shoppingState(businessId: BusinessId): GameState {
  const rng = createSequenceRng([1, 2, 3, 4, 5, 6]);
  const state = createInitialGameState({
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId },
      pril: { name: 'Pril', characterId: 'pamuk', businessId },
    },
  }, rng, { gameId: `phase-6d-${businessId}` });
  const shopping = ensureShopOffersForTurn({
    ...state,
    phase: 'SHOPPING',
    round: 3,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    players: {
      ...state.players,
      mones: { ...state.players.mones, cash: 185, inventory: [null, null, null, null] },
    },
    turnFlags: { ...state.turnFlags, turnNumber: 5, startIncomeApplied: true, tileResolved: true },
  }, rng);
  const items = ['reklam-brosuru', 'musteri-cani', 'hediye-paketi'] as const;
  const upgrades = ['U08', 'U12', 'U24'] as const;
  return {
    ...shopping,
    shop: {
      ...shopping.shop,
      offers: items.map((itemId) => ({ offerId: `item-${itemId}`, itemId, purchased: false })),
      upgradeOffers: upgrades.map((upgradeId) => ({
        offerId: `upgrade-${upgradeId}`, upgradeId, purchased: false,
      })),
    },
  };
}

async function resume(page: Page) {
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

async function seed(page: Page, state: GameState) {
  const envelope: SaveEnvelope = {
    schemaVersion: SAVE_SCHEMA_VERSION, revision: 1, tabId: 'phase-6d',
    savedAt: '2026-12-09T20:00:00.000Z', state,
  };
  await page.goto('/');
  await page.evaluate(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: SAVE_STORAGE_KEY, value: JSON.stringify(envelope) },
  );
  await page.reload();
  await resume(page);
}

async function saved(page: Page): Promise<GameState> {
  return page.evaluate((key) => {
    const value = localStorage.getItem(key);
    if (!value) throw new Error('Missing test save');
    return (JSON.parse(value) as SaveEnvelope).state;
  }, SAVE_STORAGE_KEY);
}

function watchErrors(page: Page, simulated404s: ReadonlySet<string> = new Set()) {
  const errors: string[] = [];
  const expectedResponses: string[] = [];
  page.on('response', (response) => {
    if (response.status() !== 404) return;
    const pathname = new URL(response.url()).pathname;
    if (simulated404s.has(pathname)) expectedResponses.push(pathname);
    else errors.push(`404 ${pathname}`);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    if (url && simulated404s.has(new URL(url).pathname) && message.text().includes('404')) return;
    errors.push(message.text());
  });
  return { errors, expectedResponses };
}

async function loaded(image: Locator, expectedSrc: string) {
  await expect(image).toHaveAttribute('src', expectedSrc);
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
}

async function openDetails(page: Page) {
  const direct = page.getByTestId('inspect-business-btn').filter({ visible: true });
  const summary = page.getByTestId('mobile-business-summary').filter({ visible: true });
  if (await direct.count()) {
    await direct.first().click();
  } else if (await summary.count()) {
    await summary.click();
  } else {
    await page.getByTestId('mobile-player-sheet-btn').or(
      page.getByRole('button', { name: 'Detay', exact: true }),
    ).filter({ visible: true }).click();
    await direct.click();
  }
  return page.getByTestId('business-details-modal');
}

async function noHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), animations: 'disabled' });
}

async function gallery(page: Page, title: string, cards: { name: string; src: string }[], square: boolean) {
  await page.goto('/');
  await page.evaluate(({ title, cards, square }) => {
    const main = document.createElement('main');
    main.style.cssText = 'padding:28px;background:#f7f0e3;color:#3e3025;min-height:100vh';
    const heading = document.createElement('h1');
    heading.textContent = title;
    heading.style.cssText = 'font: bold 28px Georgia,serif;margin-bottom:18px';
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:16px';
    for (const { name, src } of cards) {
      const tile = document.createElement('figure');
      tile.style.cssText = 'background:#fffbf2;border:1px solid #dec9a8;border-radius:16px;padding:12px;text-align:center';
      const image = document.createElement('img');
      image.style.cssText = `display:block;margin:auto;width:100%;height:${square ? 195 : 235}px;object-fit:contain`;
      image.src = src;
      image.alt = '';
      const caption = document.createElement('figcaption');
      caption.style.cssText = 'margin-top:8px;font: bold 17px Georgia,serif';
      caption.textContent = name;
      tile.append(image, caption);
      grid.append(tile);
    }
    main.append(heading, grid);
    document.body.replaceChildren(main);
  }, { title, cards, square });
  await expect(page.locator('main figure')).toHaveCount(6);
  for (const image of await page.locator('main figure img').all()) {
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  }
}

test('renders all six dedicated interiors and emblems without eager menu requests', async ({ page }) => {
  const { errors } = watchErrors(page);
  const artworkRequests: string[] = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (NEW_ART.test(pathname)) artworkRequests.push(pathname);
  });
  await page.goto('/');
  await expect(page.getByTestId('menu-new-game')).toBeVisible();
  expect(artworkRequests).toEqual([]);

  await gallery(page, 'İşletme İç Mekânları', BUSINESSES.map(({ id, name }) => ({
    name, src: BUSINESS_INTERIOR_ASSETS[id].path,
  })), false);
  await shot(page, '01-interior-gallery');
  await gallery(page, 'İmza Yeteneği Amblemleri', BUSINESS_ABILITY_CATALOG.map(({ id, name }) => ({
    name, src: BUSINESS_ABILITY_ASSETS[id].path,
  })), true);
  await shot(page, '02-ability-gallery');

  for (const [index, business] of BUSINESSES.entries()) {
    await seed(page, shoppingState(business.id));
    const details = await openDetails(page);
    const interior = details.getByTestId('business-interior-artwork');
    await loaded(interior, BUSINESS_INTERIOR_ASSETS[business.id].path);
    const dimensions = await interior.evaluate((node: HTMLImageElement) => {
      const box = node.getBoundingClientRect();
      return { natural: node.naturalWidth / node.naturalHeight, displayed: box.width / box.height };
    });
    expect(dimensions.displayed).toBeCloseTo(dimensions.natural, 2);
    const ability = BUSINESS_ABILITY_CATALOG.find(({ businessId }) => businessId === business.id)!;
    await loaded(details.getByTestId('business-ability-emblem'), BUSINESS_ABILITY_ASSETS[ability.id].path);
    await interior.scrollIntoViewIfNeeded();
    await shot(page, `0${index + 3}-${business.id}`);
  }
  expect(errors).toEqual([]);
});

test('uses generic interior and icon when dedicated art is absent from the available list', async ({ page }) => {
  const { errors } = watchErrors(page);
  const unavailable = [
    BUSINESS_INTERIOR_ASSETS['miyav-pastanesi'].path,
    BUSINESS_ABILITY_ASSETS['gunun-tatlisi'].path,
  ];
  const requested: string[] = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (unavailable.includes(pathname)) requested.push(pathname);
  });
  await page.route(/\/$/, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    expect(unavailable.every((src) => html.includes(src))).toBe(true);
    await route.fulfill({
      response, body: unavailable.reduce((body, src) => body.replaceAll(src, '/unavailable'), html),
    });
  });
  await seed(page, shoppingState('miyav-pastanesi'));
  const details = await openDetails(page);
  await loaded(details.getByTestId('business-interior-artwork'), BUSINESS_INTERIOR_ASSETS.generic.path);
  await expect(details.getByTestId('business-interior-artwork')).toHaveAttribute('alt', 'Genel çarşı iç mekânı');
  await expect(details.getByTestId('business-ability-emblem-fallback').locator('svg.lucide-sparkles')).toBeAttached();
  expect(requested).toEqual([]);
  expect(errors).toEqual([]);
});

test('uses generic and illustrated fallbacks after load errors', async ({ page }) => {
  const primary = BUSINESS_INTERIOR_ASSETS['minik-kitapci'].path;
  const generic = BUSINESS_INTERIOR_ASSETS.generic.path;
  const emblem = BUSINESS_ABILITY_ASSETS['okuma-kulubu'].path;
  const simulated404s = new Set([primary, generic, emblem]);
  const audit = watchErrors(page, simulated404s);
  await page.route((url) => simulated404s.has(url.pathname), async (route) => {
    if (new URL(route.request().url()).pathname === generic) return route.continue();
    return route.fulfill({ status: 404, body: '' });
  });
  await seed(page, shoppingState('minik-kitapci'));
  const details = await openDetails(page);
  await loaded(details.getByTestId('business-interior-artwork'), generic);
  await expect(details.getByTestId('business-ability-emblem-fallback').locator('svg.lucide-tag')).toBeAttached();
  await page.route((url) => url.pathname === generic, (route) => route.fulfill({ status: 404, body: '' }));
  await page.reload();
  await resume(page);
  await openDetails(page);
  await expect(details.getByTestId('business-interior-artwork-fallback').locator('svg')).toBeAttached();
  await expect(details.getByTestId('business-ability-emblem-fallback').locator('svg.lucide-tag')).toBeAttached();
  // The board panel and details modal each mount the emblem once per page load.
  expect(audit.expectedResponses.sort()).toEqual([
    primary, primary, generic, emblem, emblem, emblem, emblem,
  ].sort());
  expect(audit.errors).toEqual([]);
});

test('keeps the emblem through cancel, confirm, independent use and reload', async ({ page }) => {
  const { errors } = watchErrors(page);
  await seed(page, shoppingState('pati-kafe'));
  const widget = page.getByTestId('business-ability-widget').filter({ visible: true });
  await loaded(widget.getByTestId('business-ability-emblem'), BUSINESS_ABILITY_ASSETS['sicak-ikram'].path);
  await expect(widget.getByTestId('business-ability-status-badge')).toHaveText('Hazır');
  await shot(page, '09-ability-ready');
  await widget.getByTestId('open-business-ability-btn').click();
  await loaded(page.getByTestId('business-ability-confirm-emblem'), BUSINESS_ABILITY_ASSETS['sicak-ikram'].path);
  await shot(page, '10-ability-confirm');
  await page.getByTestId('cancel-business-ability-btn').click();
  expect((await saved(page)).players.mones).toMatchObject({
    cash: 185, business: { signatureAbility: { abilityUsed: false } },
  });
  await widget.getByTestId('open-business-ability-btn').click();
  await page.getByTestId('confirm-use-business-ability-btn').click();
  await expect(widget.getByTestId('business-ability-status-badge')).toHaveText('Kullanıldı');
  await loaded(widget.getByTestId('business-ability-emblem'), BUSINESS_ABILITY_ASSETS['sicak-ikram'].path);
  await shot(page, '11-ability-used');
  const state = await saved(page);
  expect(state.players.mones).toMatchObject({ cash: 192, business: { signatureAbility: { abilityUsed: true } } });
  expect(state.players.pril.business.signatureAbility.abilityUsed).toBe(false);
  await page.reload();
  await resume(page);
  await expect(widget.getByTestId('business-ability-status-badge')).toHaveText('Kullanıldı');
  expect((await saved(page)).players.mones.cash).toBe(192);
  expect(errors).toEqual([]);
});

test('shows both store emblems and applies the discounts only on purchase', async ({ page }) => {
  const { errors } = watchErrors(page);
  await seed(page, shoppingState('minik-kitapci'));
  await page.getByTestId('open-upgrades-btn').filter({ visible: true }).click();
  await loaded(page.getByTestId('upgrade-ability-emblem'), BUSINESS_ABILITY_ASSETS['okuma-kulubu'].path);
  await expect(page.getByTestId('upgrade-ability-toggle')).not.toBeChecked();
  await shot(page, '12-upgrade-ability');
  await page.getByTestId('upgrade-ability-toggle').check();
  await page.getByRole('button', { name: 'Mağazadan Çık' }).click();
  expect((await saved(page)).players.mones.business.signatureAbility.abilityUsed).toBe(false);
  await page.getByTestId('open-upgrades-btn').filter({ visible: true }).click();
  await page.getByTestId('upgrade-ability-toggle').check();
  await page.getByTestId('upgrade-buy-btn-U24').click();
  await expect(page.getByTestId('upgrade-paid-price-U24')).toContainText('25 PP');
  expect((await saved(page)).players.mones).toMatchObject({
    cash: 160, business: { signatureAbility: { abilityUsed: true } },
  });

  await seed(page, shoppingState('pati-butik'));
  await page.getByTestId('open-shop-btn').filter({ visible: true }).click();
  await loaded(page.getByTestId('shop-ability-emblem'), BUSINESS_ABILITY_ASSETS['ozel-tasarim'].path);
  await expect(page.getByTestId('shop-ability-toggle')).not.toBeChecked();
  await shot(page, '13-item-ability');
  await page.getByTestId('shop-ability-toggle').check();
  expect((await saved(page)).players.mones.business.signatureAbility.abilityUsed).toBe(false);
  await page.getByTestId('shop-buy-btn-hediye-paketi').click();
  await expect(page.getByTestId('shop-paid-price-hediye-paketi')).toContainText('5 PP');
  expect((await saved(page)).players.mones).toMatchObject({
    cash: 180, business: { signatureAbility: { abilityUsed: true } },
  });
  expect(errors).toEqual([]);
});

test('keeps both stores usable at 360×640 and details readable across all six viewports', async ({ page }) => {
  const { errors } = watchErrors(page);
  await seed(page, shoppingState('cicekli-pati'));
  await page.getByTestId('open-upgrades-btn').filter({ visible: true }).click();
  const desktopArtwork = page.getByTestId('upgrade-offer-artwork-U24');
  await expect.poll(() => desktopArtwork.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(512);
  const desktopPixels = (await desktopArtwork.boundingBox())!.width;
  expect(desktopPixels).toBeGreaterThanOrEqual(60);
  for (const id of ['U08', 'U12', 'U24']) await expect(page.getByTestId(`upgrade-buy-btn-${id}`)).toBeInViewport({ ratio: 1 });
  await shot(page, '14-larger-upgrade-art');

  await page.setViewportSize(SMALL_PHONE);
  await seed(page, shoppingState('pati-butik'));
  await page.getByTestId('open-shop-btn').filter({ visible: true }).click();
  const footer = page.getByTestId('item-shop-footer-actions');
  const footerBox = await footer.evaluate((actions) => actions.parentElement!.getBoundingClientRect().toJSON());
  expect(footerBox.height).toBeLessThan(80);
  expect(footerBox.bottom).toBeLessThanOrEqual(SMALL_PHONE.height);
  for (const button of await footer.getByRole('button').all()) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const item = page.getByTestId('shop-buy-btn-hediye-paketi');
  await item.scrollIntoViewIfNeeded();
  await expect(item).toBeInViewport({ ratio: 1 });
  const gameScroll = await page.evaluate(() => window.scrollY);
  await item.hover();
  await page.mouse.wheel(0, 900);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(gameScroll);
  await shot(page, '15-small-item-shop');
  await item.click();
  expect((await saved(page)).shop.purchasesUsedThisTurn).toBe(1);
  expect((await saved(page)).players.mones.cash).toBe(175);

  await seed(page, shoppingState('minik-kitapci'));
  await page.getByTestId('open-upgrades-btn').filter({ visible: true }).click();
  const upgrade = page.getByTestId('upgrade-buy-btn-U24');
  await upgrade.scrollIntoViewIfNeeded();
  const mobilePixels = (await page.getByTestId('upgrade-offer-artwork-U24').boundingBox())!.width;
  expect(mobilePixels).toBeGreaterThanOrEqual(58);
  await expect(upgrade).toBeInViewport({ ratio: 1 });
  await shot(page, '16-small-upgrade-shop');
  await upgrade.click();
  expect((await saved(page)).shop.purchasesUsedThisTurn).toBe(1);
  expect((await saved(page)).players.mones.cash).toBe(153);
  console.log(JSON.stringify({ itemFooterPx: footerBox.height, upgradeArtworkPx: { desktop: desktopPixels, mobile: mobilePixels } }));

  for (const viewport of [
    DESKTOP, { width: 1024, height: 768 }, { width: 768, height: 1024 },
    PORTRAIT, LANDSCAPE, SMALL_PHONE,
  ]) {
    await page.setViewportSize(viewport);
    await seed(page, shoppingState('cicekli-pati'));
    const details = await openDetails(page);
    await loaded(details.getByTestId('business-interior-artwork'), BUSINESS_INTERIOR_ASSETS['cicekli-pati'].path);
    await noHorizontalOverflow(page);
    if (viewport === PORTRAIT) await shot(page, '17-portrait-business-details');
    if (viewport === LANDSCAPE) await shot(page, '18-landscape-business-details');
    await loaded(details.getByTestId('business-ability-emblem'), BUSINESS_ABILITY_ASSETS['bahar-buketi'].path);
    await details.getByTestId('open-business-ability-btn').click();
    await loaded(page.getByTestId('business-ability-confirm-emblem'), BUSINESS_ABILITY_ASSETS['bahar-buketi'].path);
    await expect(page.getByTestId('confirm-use-business-ability-btn')).toBeEnabled();
    await noHorizontalOverflow(page);
    await page.getByTestId('cancel-business-ability-btn').click();
  }
  expect(errors).toEqual([]);
});
