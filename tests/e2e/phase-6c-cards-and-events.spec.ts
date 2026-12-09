import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CHANCE_CARDS } from '@/game-data/chance-cards';
import { SPECIAL_EVENTS } from '@/game-data/events';
import {
  ALL_CARDS_BY_ID,
  REWARD_CARDS,
  getResolvedCardVariant,
} from '@/game-data/reward-cards';
import {
  buildNightMarketChoice,
  createInitialGameState,
  createSequenceRng,
  ensureDecksInitialized,
  resolveFlowerFestival,
} from '@/game-engine';
import type {
  CardDeckType,
  CardId,
  GameSetupConfig,
  GameState,
  InventoryItemInstance,
  ItemId,
  PendingCard,
  TurnPhase,
} from '@/types';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-6c');
const SAVE_KEY = 'pati_carsisi_save_v1';

function ensureShotDir() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
}

function attachCollectors(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
  notFoundUrls: string[];
  assetRequests: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const notFoundUrls: string[] = [];
  const assetRequests: string[] = [];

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
  page.on('request', (req) => {
    const url = req.url();
    if (
      url.includes('/assets/chance-cards/') ||
      url.includes('/assets/reward-cards/') ||
      url.includes('/assets/events/')
    ) {
      assetRequests.push(url);
    }
  });

  return { consoleErrors, pageErrors, notFoundUrls, assetRequests };
}

function makeItemInstance(id: ItemId, slotIndex: number): InventoryItemInstance {
  return {
    instanceId: `p6c-item-${slotIndex}-${id}`,
    itemId: id,
    acquiredAtRound: 2,
    acquiredAtTurnNumber: 3,
    acquiredSource: 'SHOP',
  };
}

function buildBaseV5State(
  options: {
    phase?: TurnPhase;
    monesCash?: number;
    prilCash?: number;
    monesReputation?: number;
    monesPosition?: number;
    items?: readonly (ItemId | null)[];
  } = {},
): GameState {
  const config: GameSetupConfig = {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: 'cicekli-pati' },
    },
  };
  let state = createInitialGameState(config, createSequenceRng([1, 2, 3, 4, 5, 6]), {
    gameId: 'e2e-p6c-game',
  });
  const decks = ensureDecksInitialized(state.decks, createSequenceRng([2, 4, 6]));
  const invList: (InventoryItemInstance | null)[] = [0, 1, 2, 3].map((idx) => {
    const id = options.items?.[idx] ?? null;
    return id ? makeItemInstance(id, idx) : null;
  });

  state = {
    ...state,
    phase: options.phase ?? 'PRE_ROLL',
    round: 4,
    turnIndexInRound: 0,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    decks,
    players: {
      ...state.players,
      mones: {
        ...state.players.mones,
        cash: options.monesCash ?? 45,
        reputation: options.monesReputation ?? 4,
        position: options.monesPosition ?? 5,
        turnsCompleted: 3,
        inventory: invList,
      },
      pril: {
        ...state.players.pril,
        cash: options.prilCash ?? 38,
        reputation: 3,
        position: 11,
        turnsCompleted: 3,
      },
    },
    turnFlags: {
      ...state.turnFlags,
      turnNumber: 7,
      startIncomeApplied: true,
      tileResolved: options.phase === 'PRE_ROLL' ? false : true,
    },
    history: [
      ...state.history,
      {
        id: 'p6c-r4-history',
        round: 4,
        turnNumber: 7,
        actorId: 'mones',
        message: 'Mönes turuna hazır.',
        visibility: 'PUBLIC',
      },
    ],
  };

  return state;
}

function withPendingCard(
  base: GameState,
  deckType: CardDeckType,
  cardId: CardId,
  revealState: 'FACE_DOWN' | 'REVEALED',
): GameState {
  const chanceDrawPile =
    deckType === 'CHANCE'
      ? base.decks.chanceDrawPile.filter((id) => id !== cardId)
      : base.decks.chanceDrawPile;
  const rewardDrawPile =
    deckType === 'REWARD'
      ? base.decks.rewardDrawPile.filter((id) => id !== cardId)
      : base.decks.rewardDrawPile;

  const pendingCard: PendingCard = {
    cardId,
    deckType,
    gameId: base.gameId,
    actorId: 'mones',
    turnNumber: base.turnFlags.turnNumber,
    resolutionId: `p6c-res-${cardId}`,
    revealState,
    selectedOptionId: null,
    pendingReward: null,
    appliedEffects: [],
    applied: false,
    usesLegacyPhase3Variant: false,
    continuationPhase: 'SHOPPING',
  };

  return {
    ...base,
    phase: 'CARD_REVEAL',
    lastLandedTileIndex: deckType === 'CHANCE' ? 5 : 12,
    pendingCard,
    decks: {
      ...base.decks,
      chanceDrawPile,
      rewardDrawPile,
    },
  };
}

async function seedAndResume(page: Page, state: GameState) {
  const envelope = {
    schemaVersion: 5,
    revision: 22,
    tabId: 'e2e-p6c-tab',
    savedAt: '2026-12-01T13:30:00.000Z',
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
  expectedWidth = 768,
  expectedHeight = 512,
) {
  await expect
    .poll(() =>
      page.evaluate(
        ({ sel, min, w, h }) => {
          const imgs = Array.from(document.querySelectorAll(sel)).filter(
            (el): el is HTMLImageElement =>
              el instanceof HTMLImageElement && el.offsetParent !== null,
          );
          return (
            imgs.length >= min &&
            imgs.every(
              (img) =>
                img.complete &&
                img.naturalWidth === w &&
                img.naturalHeight === h,
            )
          );
        },
        { sel: selector, min: expectedMinCount, w: expectedWidth, h: expectedHeight },
      ),
    )
    .toBe(true);
}

async function waitForCardFlipSettled(page: Page, testId: string) {
  await expect
    .poll(() =>
      page.evaluate((tid) => {
        const el = document.querySelector(`[data-testid="${tid}"]`);
        if (!el) return false;
        const style = window.getComputedStyle(el);
        return (
          style.opacity === '1' &&
          (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)')
        );
      }, testId),
    )
    .toBe(true);
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
}

test.describe('Phase 6C Chance, Reward & Special Event Artwork Integration', () => {
  test('renders comparison galleries for all 40 chance cards, 12 reward cards, and 2 events with zero errors', async ({
    page,
  }) => {
    ensureShotDir();
    const collectors = attachCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const chanceBatches = [
      { slice: CHANCE_CARDS.slice(0, 6), label: 'S01–S06', shot: '01-gallery-chance-s01-s06.png' },
      { slice: CHANCE_CARDS.slice(6, 12), label: 'S07–S12', shot: '02-gallery-chance-s07-s12.png' },
      { slice: CHANCE_CARDS.slice(12, 18), label: 'S13–S18', shot: '03-gallery-chance-s13-s18.png' },
      { slice: CHANCE_CARDS.slice(18, 24), label: 'S19–S24', shot: '04-gallery-chance-s19-s24.png' },
      { slice: CHANCE_CARDS.slice(24, 30), label: 'S25–S30', shot: '05-gallery-chance-s25-s30.png' },
      { slice: CHANCE_CARDS.slice(30, 36), label: 'S31–S36', shot: '06-gallery-chance-s31-s36.png' },
      { slice: CHANCE_CARDS.slice(36, 40), label: 'S37–S40', shot: '07-gallery-chance-s37-s40.png' },
    ];

    for (const batch of chanceBatches) {
      const entries = batch.slice.map((card) => {
        const resolved = getResolvedCardVariant(card, { upgradesEnabled: true });
        return {
          id: card.id,
          name: card.name,
          category: card.category,
          effectLabel: resolved.effectLabel,
          src: `/assets/chance-cards/${card.assetKey}.webp`,
        };
      });

      await page.evaluate(
        ({ items, titleText }) => {
          const existing = document.getElementById('phase6c-gallery');
          if (existing) existing.remove();

          const root = document.createElement('div');
          root.id = 'phase6c-gallery';
          root.style.cssText =
            'position:fixed;inset:0;z-index:9999;background:#F7EFE0;padding:24px 28px;display:flex;flex-direction:column;justify-content:center;gap:16px;font-family:system-ui,sans-serif;color:#3E3025;';

          const header = document.createElement('div');
          header.style.cssText =
            'display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #D4BEA0;padding-bottom:10px;';
          header.innerHTML = `<h2 style="margin:0;font-size:22px;font-weight:800;">${titleText}</h2><span style="font-size:13px;font-weight:700;color:#7C5920;">768×512 (3:2 WebP)</span>`;
          root.appendChild(header);

          const grid = document.createElement('div');
          grid.style.cssText =
            items.length <= 4
              ? 'display:grid;grid-template-columns:repeat(2,minmax(0,420px));justify-content:center;gap:18px;'
              : 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;';

          for (const item of items) {
            const card = document.createElement('div');
            card.style.cssText =
              'background:#FFFBF2;border:2px solid #B88D49;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 12px rgba(62,48,37,0.08);';

            const frame = document.createElement('div');
            frame.style.cssText =
              'width:100%;aspect-ratio:3/2;overflow:hidden;border-radius:12px;background:#FFFBF2;';

            const img = document.createElement('img');
            img.src = item.src;
            img.alt = item.name;
            img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;';
            frame.appendChild(img);

            const title = document.createElement('div');
            title.style.cssText = 'font-size:14px;font-weight:800;line-height:1.25;';
            title.textContent = `${item.id} — ${item.name}`;

            const effect = document.createElement('div');
            effect.style.cssText = 'font-size:12px;font-weight:700;color:#7C5920;';
            effect.textContent = `${item.category} · ${item.effectLabel}`;

            card.appendChild(frame);
            card.appendChild(title);
            card.appendChild(effect);
            grid.appendChild(card);
          }

          root.appendChild(grid);
          document.body.appendChild(root);
        },
        {
          items: entries,
          titleText: `Pati Çarşısı — Şans Kartları Galerisi ${batch.label} (Phase 6C)`,
        },
      );

      await waitForLoadedImgsInside(page, '#phase6c-gallery img', entries.length);
      await page.screenshot({ path: path.join(SHOT_DIR, batch.shot) });
    }

    const rewardBatches = [
      { slice: REWARD_CARDS.slice(0, 6), label: 'R01–R06', shot: '08-gallery-reward-r01-r06.png' },
      { slice: REWARD_CARDS.slice(6, 12), label: 'R07–R12', shot: '09-gallery-reward-r07-r12.png' },
    ];

    for (const batch of rewardBatches) {
      const entries = batch.slice.map((card) => {
        const resolved = getResolvedCardVariant(card, { upgradesEnabled: true });
        return {
          id: card.id,
          name: card.name,
          category: card.category,
          effectLabel: resolved.effectLabel,
          src: `/assets/reward-cards/${card.assetKey}.webp`,
        };
      });

      await page.evaluate(
        ({ items, titleText }) => {
          const existing = document.getElementById('phase6c-gallery');
          if (existing) existing.remove();

          const root = document.createElement('div');
          root.id = 'phase6c-gallery';
          root.style.cssText =
            'position:fixed;inset:0;z-index:9999;background:#F7EFE0;padding:24px 28px;display:flex;flex-direction:column;justify-content:center;gap:16px;font-family:system-ui,sans-serif;color:#3E3025;';

          const header = document.createElement('div');
          header.style.cssText =
            'display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #D4BEA0;padding-bottom:10px;';
          header.innerHTML = `<h2 style="margin:0;font-size:22px;font-weight:800;">${titleText}</h2><span style="font-size:13px;font-weight:700;color:#7C5920;">768×512 (3:2 WebP)</span>`;
          root.appendChild(header);

          const grid = document.createElement('div');
          grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;';

          for (const item of items) {
            const card = document.createElement('div');
            card.style.cssText =
              'background:#FFFBF2;border:2px solid #B88D49;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 12px rgba(62,48,37,0.08);';

            const frame = document.createElement('div');
            frame.style.cssText =
              'width:100%;aspect-ratio:3/2;overflow:hidden;border-radius:12px;background:#FFFBF2;';

            const img = document.createElement('img');
            img.src = item.src;
            img.alt = item.name;
            img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;';
            frame.appendChild(img);

            const title = document.createElement('div');
            title.style.cssText = 'font-size:14px;font-weight:800;line-height:1.25;';
            title.textContent = `${item.id} — ${item.name}`;

            const effect = document.createElement('div');
            effect.style.cssText = 'font-size:12px;font-weight:700;color:#7C5920;';
            effect.textContent = item.effectLabel;

            card.appendChild(frame);
            card.appendChild(title);
            card.appendChild(effect);
            grid.appendChild(card);
          }

          root.appendChild(grid);
          document.body.appendChild(root);
        },
        {
          items: entries,
          titleText: `Pati Çarşısı — Ödül Kartları Galerisi ${batch.label} (Phase 6C)`,
        },
      );

      await waitForLoadedImgsInside(page, '#phase6c-gallery img', entries.length);
      await page.screenshot({ path: path.join(SHOT_DIR, batch.shot) });
    }

    const eventEntries = SPECIAL_EVENTS.map((ev) => ({
      id: ev.id,
      name: ev.name,
      tileIndex: ev.tileIndex,
      effectLabel: ev.effectLabel,
      src: `/assets/events/${ev.assetKey}.webp`,
    }));

    await page.evaluate((items) => {
      const existing = document.getElementById('phase6c-gallery');
      if (existing) existing.remove();

      const root = document.createElement('div');
      root.id = 'phase6c-gallery';
      root.style.cssText =
        'position:fixed;inset:0;z-index:9999;background:#F7EFE0;padding:32px;display:flex;flex-direction:column;justify-content:center;gap:20px;font-family:system-ui,sans-serif;color:#3E3025;';

      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #D4BEA0;padding-bottom:10px;';
      header.innerHTML =
        '<h2 style="margin:0;font-size:22px;font-weight:800;">Pati Çarşısı — Özel Etkinlikler Galerisi (Phase 6C)</h2><span style="font-size:13px;font-weight:700;color:#8A4414;">768×512 (3:2 WebP)</span>';
      root.appendChild(header);

      const grid = document.createElement('div');
      grid.style.cssText =
        'display:grid;grid-template-columns:repeat(2,minmax(0,520px));justify-content:center;gap:24px;';

      for (const item of items) {
        const card = document.createElement('div');
        card.style.cssText =
          'background:#FFFBF2;border:2px solid #D97834;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 6px 18px rgba(62,48,37,0.1);';

        const frame = document.createElement('div');
        frame.style.cssText =
          'width:100%;aspect-ratio:3/2;overflow:hidden;border-radius:14px;background:#FFFBF2;';

        const img = document.createElement('img');
        img.src = item.src;
        img.alt = item.name;
        img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;';
        frame.appendChild(img);

        const title = document.createElement('div');
        title.style.cssText = 'font-size:17px;font-weight:800;';
        title.textContent = `${item.name} (Kare ${item.tileIndex})`;

        const effect = document.createElement('div');
        effect.style.cssText = 'font-size:13px;font-weight:700;color:#8A4414;';
        effect.textContent = item.effectLabel;

        card.appendChild(frame);
        card.appendChild(title);
        card.appendChild(effect);
        grid.appendChild(card);
      }

      root.appendChild(grid);
      document.body.appendChild(root);
    }, eventEntries);

    await waitForLoadedImgsInside(page, '#phase6c-gallery img', 2);
    await page.screenshot({
      path: path.join(SHOT_DIR, '10-gallery-special-events.png'),
    });

    expect(collectors.consoleErrors).toEqual([]);
    expect(collectors.pageErrors).toEqual([]);
    expect(collectors.notFoundUrls).toEqual([]);
  });

  test('does not eagerly preload card or event artworks before reveal and strictly hides face-down identity', async ({
    page,
  }) => {
    ensureShotDir();
    const collectors = attachCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Check initial board load does not fetch any chance/reward/event artworks
    const preRollState = buildBaseV5State({ phase: 'PRE_ROLL' });
    await seedAndResume(page, preRollState);
    expect(collectors.assetRequests).toEqual([]);

    // 2. Face-down concealment check + screenshot 11 + reload + double-click idempotency + screenshot 12
    const faceDownState = withPendingCard(
      buildBaseV5State({ monesCash: 40 }),
      'CHANCE',
      'S01',
      'FACE_DOWN',
    );
    await seedAndResume(page, faceDownState);
    await expect(page.getByTestId('card-face-down')).toBeVisible();
    await expect(page.getByTestId('card-revealed-S01')).toHaveCount(0);
    await expect(page.getByTestId('card-revealed-artwork')).toHaveCount(0);
    const bodyTextWhileFaceDown = await page.locator('body').innerText();
    expect(bodyTextWhileFaceDown).not.toContain(ALL_CARDS_BY_ID.S01.name);
    expect(bodyTextWhileFaceDown).not.toContain('S01');
    expect(collectors.assetRequests).toEqual([]);

    await waitForCardFlipSettled(page, 'card-face-down');
    await page.screenshot({
      path: path.join(SHOT_DIR, '11-card-facedown-chance.png'),
    });

    // Reveal S01 (Viral Pati, +12 PP)
    await page.getByTestId('reveal-card-btn').click();
    await expect(page.getByTestId('card-revealed-S01')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-S01');
    await page.screenshot({
      path: path.join(SHOT_DIR, '12-card-positive-chance.png'),
    });

    // Reload persistence: revealed state & resolutionId must survive reload
    await page.reload();
    await page.getByTestId('menu-continue-game').click();
    await expect(page.getByTestId('card-revealed-S01')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    const savedBeforeConfirm = await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }, SAVE_KEY);
    expect(savedBeforeConfirm?.state?.pendingCard?.resolutionId).toBe('p6c-res-S01');
    expect(savedBeforeConfirm?.state?.pendingCard?.revealState).toBe('REVEALED');

    // Double-click Tamam rapidly -> S01 (+12 PP) must apply only ONCE (40 -> 52)
    const confirmBtn = page.getByTestId('confirm-card-btn');
    await confirmBtn.evaluate((btn) => {
      if (btn instanceof HTMLButtonElement) {
        btn.click();
        btn.click();
      }
    });
    await expect(page.getByTestId('card-revealed-S01')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Mağaza' })).toBeEnabled();

    const savedAfterConfirm = await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }, SAVE_KEY);
    expect(savedAfterConfirm?.state?.phase).toBe('SHOPPING');
    expect(savedAfterConfirm?.state?.players?.mones?.cash).toBe(52);

    expect(collectors.consoleErrors).toEqual([]);
    expect(collectors.pageErrors).toEqual([]);
    expect(collectors.notFoundUrls).toEqual([]);
  });

  test('renders negative, choice, shared chance cards and card expense defense cleanly', async ({
    page,
  }) => {
    ensureShotDir();
    const collectors = attachCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // 13. Negative chance card (S19 Su Kaçağı)
    await seedAndResume(
      page,
      withPendingCard(buildBaseV5State(), 'CHANCE', 'S19', 'REVEALED'),
    );
    await expect(page.getByTestId('card-revealed-S19')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-S19');
    await page.screenshot({
      path: path.join(SHOT_DIR, '13-card-negative-chance.png'),
    });

    // 14. Choice chance card (S25 Hızlı Karar) + rapid double-click idempotency
    await seedAndResume(
      page,
      withPendingCard(buildBaseV5State({ monesCash: 50 }), 'CHANCE', 'S25', 'REVEALED'),
    );
    await expect(page.getByTestId('card-revealed-S25')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-S25');
    await page.screenshot({
      path: path.join(SHOT_DIR, '14-card-choice-chance.png'),
    });

    const cashChoiceBtn = page.getByTestId('card-choice-cash');
    await cashChoiceBtn.evaluate((btn) => {
      if (btn instanceof HTMLButtonElement) {
        btn.click();
        btn.click();
      }
    });
    await expect(page.getByTestId('card-revealed-S25')).toHaveCount(0);
    const afterChoice = await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }, SAVE_KEY);
    expect(afterChoice?.state?.players?.mones?.cash).toBe(58);

    // 15. Shared event chance card (S30 Çarşı Dayanışması)
    await seedAndResume(
      page,
      withPendingCard(buildBaseV5State(), 'CHANCE', 'S30', 'REVEALED'),
    );
    await expect(page.getByTestId('card-revealed-S30')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-S30');
    await page.screenshot({
      path: path.join(SHOT_DIR, '15-card-shared-event.png'),
    });

    // 16. Card-sourced expense defense with Sigorta Poliçesi
    await seedAndResume(
      page,
      withPendingCard(
        buildBaseV5State({ items: ['sigorta-policesi', null, null, null] }),
        'CHANCE',
        'S19',
        'REVEALED',
      ),
    );
    await expect(page.getByTestId('card-revealed-S19')).toBeVisible();
    await page.getByTestId('confirm-card-btn').click();
    await expect(page.getByTestId('expense-pay-normal-btn')).toBeVisible();
    await page.screenshot({
      path: path.join(SHOT_DIR, '16-card-expense-defense.png'),
    });

    expect(collectors.consoleErrors).toEqual([]);
    expect(collectors.pageErrors).toEqual([]);
    expect(collectors.notFoundUrls).toEqual([]);
  });

  test('renders reward cards, full-inventory replace, and special events cleanly', async ({
    page,
  }) => {
    ensureShotDir();
    const collectors = attachCollectors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // 17. Reward R01 Altın Kese
    await seedAndResume(
      page,
      withPendingCard(buildBaseV5State(), 'REWARD', 'R01', 'REVEALED'),
    );
    await expect(page.getByTestId('card-revealed-R01')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-R01');
    await page.screenshot({
      path: path.join(SHOT_DIR, '17-reward-altin-kese.png'),
    });

    // 18. Reward R06 Şans Hediyesi (free item with open slot)
    await seedAndResume(
      page,
      withPendingCard(buildBaseV5State(), 'REWARD', 'R06', 'REVEALED'),
    );
    await expect(page.getByTestId('card-revealed-R06')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-R06');
    await page.screenshot({
      path: path.join(SHOT_DIR, '18-reward-free-item.png'),
    });

    // 19. Reward R09 İkram Kutusu with full 4-slot inventory -> RewardInventoryModal
    await seedAndResume(
      page,
      withPendingCard(
        buildBaseV5State({
          items: ['sans-tilsimi', 'indirim-kuponu', 'tamir-cantasi', 'musteri-cani'],
        }),
        'REWARD',
        'R09',
        'REVEALED',
      ),
    );
    await expect(page.getByTestId('card-revealed-R09')).toBeVisible();
    await page.getByTestId('confirm-card-btn').click();
    await expect(page.getByTestId('reward-inventory-modal')).toBeVisible();
    await page.screenshot({
      path: path.join(SHOT_DIR, '19-reward-full-inventory-replace.png'),
    });

    // 20. Flower Festival (Tile 9) in TileOutcomeCard
    const baseFestival = buildBaseV5State({ monesPosition: 9, phase: 'RESOLVING_TILE' });
    const festivalRes = resolveFlowerFestival(baseFestival, 'mones', 0);
    const festivalState: GameState = {
      ...baseFestival,
      players: festivalRes.nextPlayers,
      lastLandedTileIndex: 9,
      lastTileOutcome: festivalRes.outcome,
    };
    await seedAndResume(page, festivalState);
    await expect(page.getByTestId('special-event-flower-festival')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="flower-festival-artwork"]', 1);
    await page.screenshot({
      path: path.join(SHOT_DIR, '20-event-flower-festival.png'),
    });

    // 21. Night Market (Tile 23) in SpecialEventModal
    const baseNight = buildBaseV5State({ monesPosition: 23, phase: 'AWAITING_CHOICE' });
    const nightState: GameState = {
      ...baseNight,
      lastLandedTileIndex: 23,
      pendingChoice: buildNightMarketChoice(baseNight.turnFlags.turnNumber),
    };
    await seedAndResume(page, nightState);
    await expect(page.getByTestId('special-event-modal-night-market')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="special-event-artwork"]', 1);
    await page.screenshot({
      path: path.join(SHOT_DIR, '21-event-night-market.png'),
    });

    await page.getByTestId('event-choice-reputation').click();
    await expect(page.getByTestId('special-event-modal-night-market')).toHaveCount(0);

    expect(collectors.consoleErrors).toEqual([]);
    expect(collectors.pageErrors).toEqual([]);
    expect(collectors.notFoundUrls).toEqual([]);
  });

  test('verifies responsive framing across desktop, tablet, portrait mobile and landscape mobile viewports', async ({
    page,
  }) => {
    ensureShotDir();
    const collectors = attachCollectors(page);

    const choiceState = withPendingCard(
      buildBaseV5State(),
      'CHANCE',
      'S25',
      'REVEALED',
    );

    // Desktop & Tablet checks (1280x800, 1024x768, 768x1024)
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(vp);
      await seedAndResume(page, choiceState);
      await expect(page.getByTestId('card-revealed-S25')).toBeVisible();
      await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
      await expect(page.getByTestId('card-choice-cash')).toBeVisible();
      await expect(page.getByTestId('card-choice-reputation')).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }

    // 22. Portrait Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await seedAndResume(page, choiceState);
    await expect(page.getByTestId('card-revealed-S25')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-S25');
    await expect(page.getByTestId('card-choice-cash')).toBeVisible();
    await expect(page.getByTestId('card-choice-reputation')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SHOT_DIR, '22-mobile-390x844-choice-card.png'),
    });

    // 23. Small Mobile 360x640
    await page.setViewportSize({ width: 360, height: 640 });
    await seedAndResume(page, choiceState);
    await expect(page.getByTestId('card-revealed-S25')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="card-revealed-artwork"]', 1);
    await waitForCardFlipSettled(page, 'card-revealed-S25');
    await page.getByTestId('card-choice-reputation').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('card-choice-reputation')).toBeEnabled();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SHOT_DIR, '23-mobile-360x640-choice-card.png'),
    });

    // 24. Landscape Mobile 844x390 — Gece Pazarı 2-column compact framing
    const baseNight = buildBaseV5State({ monesPosition: 23, phase: 'AWAITING_CHOICE' });
    const nightState: GameState = {
      ...baseNight,
      lastLandedTileIndex: 23,
      pendingChoice: buildNightMarketChoice(baseNight.turnFlags.turnNumber),
    };
    await page.setViewportSize({ width: 844, height: 390 });
    await seedAndResume(page, nightState);
    await expect(page.getByTestId('special-event-modal-night-market')).toBeVisible();
    await waitForLoadedImgsInside(page, '[data-testid="special-event-artwork"]', 1);
    await expect(page.getByTestId('event-choice-cash')).toBeVisible();
    await expect(page.getByTestId('event-choice-reputation')).toBeVisible();
    const repBox = await page.getByTestId('event-choice-reputation').boundingBox();
    expect(repBox).not.toBeNull();
    expect(repBox!.y + repBox!.height).toBeLessThanOrEqual(390);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SHOT_DIR, '24-mobile-844x390-landscape-event.png'),
    });

    expect(collectors.consoleErrors).toEqual([]);
    expect(collectors.pageErrors).toEqual([]);
    expect(collectors.notFoundUrls).toEqual([]);
  });
});
