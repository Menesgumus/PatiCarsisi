import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  createInitialGameState,
  createSequenceRng,
  ensureDecksInitialized,
  ensureShopOffersForTurn,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import {
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from '@/lib/storage/keys';
import type { GameState, SaveEnvelope } from '@/types';

const SHOT_DIR = path.resolve('docs/screenshots/phase-6e-4');

test.beforeAll(async () => {
  await fs.mkdir(SHOT_DIR, { recursive: true });
});

interface AudioTelemetry {
  contexts: number;
  contextState: string;
  sfxStarted: number;
  musicPlayCalls: Array<{ src: string; loop: boolean }>;
  currentMusicSrc: string;
  currentMusicLoop: boolean;
  currentMusicPaused: boolean;
  currentMusicTime: number;
}

async function installAudioObserver(page: Page) {
  await page.addInitScript(() => {
    const telemetry = {
      contexts: 0,
      contextState: '',
      sfxStarted: 0,
      musicPlayCalls: [] as Array<{ src: string; loop: boolean }>,
      lastMedia: null as HTMLAudioElement | null,
    };

    const NativeContext = window.AudioContext;
    class ObservedContext extends NativeContext {
      constructor() {
        super();
        telemetry.contexts += 1;
        telemetry.contextState = this.state;
        this.addEventListener('statechange', () => {
          telemetry.contextState = this.state;
        });
      }

      override createBufferSource() {
        const node = super.createBufferSource();
        const origStart = node.start.bind(node);
        node.start = (...args: Parameters<AudioBufferSourceNode['start']>) => {
          telemetry.sfxStarted += 1;
          return origStart(...args);
        };
        return node;
      }
    }
    window.AudioContext = ObservedContext;

    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (this instanceof HTMLAudioElement) {
        telemetry.lastMedia = this;
        const src = this.getAttribute('src') ?? this.src ?? '';
        telemetry.musicPlayCalls.push({ src, loop: this.loop });
      }
      return origPlay.call(this);
    };

    (window as unknown as Record<string, unknown>).__audioTelemetry = telemetry;
  });
}

async function getTelemetry(page: Page): Promise<AudioTelemetry> {
  return page.evaluate(() => {
    const t = (window as unknown as Record<string, unknown>).__audioTelemetry as {
      contexts: number;
      contextState: string;
      sfxStarted: number;
      musicPlayCalls: Array<{ src: string; loop: boolean }>;
      lastMedia: HTMLAudioElement | null;
    };
    return {
      contexts: t.contexts,
      contextState: t.contextState,
      sfxStarted: t.sfxStarted,
      musicPlayCalls: t.musicPlayCalls.slice(),
      currentMusicSrc: t.lastMedia?.getAttribute('src') ?? '',
      currentMusicLoop: t.lastMedia?.loop ?? false,
      currentMusicPaused: t.lastMedia?.paused ?? true,
      currentMusicTime: t.lastMedia?.currentTime ?? 0,
    };
  });
}

async function seedSave(
  page: Page,
  state: GameState,
  settings?: Partial<{
    musicEnabled: boolean;
    sfxEnabled: boolean;
    animationsEnabled: boolean;
    musicVolume: number;
    sfxVolume: number;
  }>,
) {
  const envelope: SaveEnvelope = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    revision: 1,
    tabId: 'phase-6e-4-e2e',
    savedAt: '2026-12-10T18:00:00.000Z',
    state,
  };
  await page.goto('/');
  await page.evaluate(
    ({ saveKey, saveVal, settingsKey, settingsVal }) => {
      localStorage.setItem(saveKey, saveVal);
      if (settingsVal) {
        localStorage.setItem(settingsKey, settingsVal);
      }
    },
    {
      saveKey: SAVE_STORAGE_KEY,
      saveVal: JSON.stringify(envelope),
      settingsKey: SETTINGS_STORAGE_KEY,
      settingsVal: settings
        ? JSON.stringify({
            musicEnabled: true,
            sfxEnabled: true,
            animationsEnabled: true,
            musicVolume: 45,
            sfxVolume: 65,
            ...settings,
          })
        : null,
    },
  );
  await page.reload();
}

function makeBaseState(overrides: Partial<GameState> = {}): GameState {
  const rng = createSequenceRng([1, 2, 3, 4, 5, 6]);
  const initial = createInitialGameState(
    {
      mode: 'quick',
      players: {
        mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
        pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
      },
    },
    rng,
    { gameId: 'phase-6e-4-match' },
  );
  return {
    ...initial,
    phase: 'PRE_ROLL',
    round: 2,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    players: {
      mones: { ...initial.players.mones, inventory: [null, null, null, null] },
      pril: { ...initial.players.pril, inventory: [null, null, null, null] },
    },
    turnFlags: {
      ...initial.turnFlags,
      turnNumber: 3,
      startIncomeApplied: true,
    },
    ...overrides,
  };
}

test('wires live menu, setup, starting roll, gameplay, shop, ability cancel/use, handover, and silent reload', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await installAudioObserver(page);

  const audioRequests: string[] = [];
  const failedAudio: Array<{ url: string; status: number }> = [];
  const pageErrors: string[] = [];

  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.startsWith('/assets/sounds/')) {
      audioRequests.push(pathname);
    }
  });
  page.on('response', (res) => {
    const pathname = new URL(res.url()).pathname;
    if (pathname.startsWith('/assets/sounds/') && res.status() !== 200 && res.status() !== 206) {
      failedAudio.push({ url: pathname, status: res.status() });
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByTestId('menu-new-game')).toBeVisible();

  // Strict zero audio requests & zero AudioContext before first trusted gesture
  expect(audioRequests).toEqual([]);
  expect((await getTelemetry(page)).contexts).toBe(0);

  // First trusted click unlocks single AudioContext, starts m01, and plays first UI SFX
  await page.getByTestId('menu-new-game').click();
  await expect(page.getByTestId('setup-wizard')).toBeVisible();
  await expect.poll(async () => (await getTelemetry(page)).contexts).toBe(1);
  await expect.poll(async () => (await getTelemetry(page)).sfxStarted).toBeGreaterThanOrEqual(1);
  await expect
    .poll(async () => (await getTelemetry(page)).currentMusicSrc)
    .toContain('/assets/sounds/music/m01.ogg');

  // Setup selections -> ui-select, ui-confirm; m01 must NOT restart
  await page.getByTestId('mode-card-quick').click();
  await page.getByTestId('setup-next-to-characters').click();
  await page.getByTestId('character-card-tarcin').click();
  await page.getByTestId('character-card-pamuk').click();
  await page.getByTestId('setup-next-to-businesses').click();
  await page.getByTestId('business-card-pati-kafe').click();
  await page.getByTestId('business-card-miyav-pastanesi').click();
  await page.getByTestId('setup-start-game').click();

  await expect(page.getByTestId('starting-roll-screen')).toBeVisible();
  const afterSetupTelemetry = await getTelemetry(page);
  expect(afterSetupTelemetry.musicPlayCalls.filter((c) => c.src.includes('m01.ogg'))).toHaveLength(1);
  expect(audioRequests).toContain('/assets/sounds/sfx/ui/ui-select.wav');
  expect(audioRequests).toContain('/assets/sounds/sfx/ui/ui-confirm.wav');

  // Starting roll until a winner is determined (retry if tie)
  for (let attempt = 0; attempt < 12; attempt++) {
    const confirmWinnerBtn = page.getByTestId('starting-roll-confirm');
    if (await confirmWinnerBtn.isVisible().catch(() => false)) break;

    const retryBtn = page.getByTestId('starting-roll-retry');
    if (await retryBtn.isVisible().catch(() => false)) {
      await retryBtn.click();
      continue;
    }
    const rollBtn = page.getByTestId('starting-roll-btn');
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click();
      await page.waitForTimeout(750);
    }
  }

  await expect(page.getByTestId('starting-roll-confirm')).toBeVisible();
  expect(audioRequests).toContain('/assets/sounds/sfx/board/dice-roll.wav');
  expect(audioRequests).toContain('/assets/sounds/sfx/board/dice-land.wav');

  // Confirm starting winner -> game-start SFX & transition to m02
  await page.getByTestId('starting-roll-confirm').click();
  await expect(page.getByTestId('turn-handover-overlay')).toBeVisible();
  await expect.poll(() => audioRequests).toContain('/assets/sounds/sfx/progression/game-start.wav');
  await expect
    .poll(async () => (await getTelemetry(page)).currentMusicSrc)
    .toContain('/assets/sounds/music/m02.m4a');

  // Accept handover -> m02 continues without restarting
  const m02PlaysBeforeHandover = (await getTelemetry(page)).musicPlayCalls.filter((c) =>
    c.src.includes('m02.m4a'),
  ).length;
  await page.getByTestId('handover-ready-btn').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  expect(
    (await getTelemetry(page)).musicPlayCalls.filter((c) => c.src.includes('m02.m4a')).length,
  ).toBe(m02PlaysBeforeHandover);

  // Verify passive music tracks were never requested
  expect(audioRequests.some((p) => /\/(m03|m04|m05)\./.test(p))).toBe(false);
  expect(failedAudio).toEqual([]);
  expect(pageErrors).toEqual([]);

  // Reload page: zero audio requests before trusted activation on reloaded page
  const countBeforeReload = audioRequests.length;
  await page.reload();
  await expect(page.getByTestId('menu-continue-game')).toBeVisible();
  expect(audioRequests.slice(countBeforeReload)).toEqual([]);
});

test('covers shop open/buy, ability cancel vs activate, level-up, card reveal, and GAME_OVER m06 one-shot', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await installAudioObserver(page);

  const audioRequests: string[] = [];
  const failedAudio: Array<{ url: string; status: number }> = [];
  const pageErrors: string[] = [];

  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.startsWith('/assets/sounds/')) audioRequests.push(pathname);
  });
  page.on('response', (res) => {
    const pathname = new URL(res.url()).pathname;
    if (pathname.startsWith('/assets/sounds/') && res.status() !== 200 && res.status() !== 206) {
      failedAudio.push({ url: pathname, status: res.status() });
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Seed shopping state 1 upgrade away from Level 2 with Pati Kafe ability ready
  const rng = createSequenceRng([1, 2, 3, 4]);
  const baseForShop = makeBaseState();
  const upgradedBiz = syncBusinessFromUpgrades(baseForShop.players.mones.business, [
    {
      upgradeId: 'U01',
      paidPrice: UPGRADES_BY_ID.U01.basePrice,
      acquiredTurnNumber: 1,
      acquiredPersonalTurn: 1,
      lastTriggeredPersonalTurn: 1,
    },
  ]);
  const shopBase = ensureShopOffersForTurn(
    makeBaseState({
      phase: 'SHOPPING',
      turnFlags: {
        ...baseForShop.turnFlags,
        tileResolved: true,
      },
      players: {
        ...baseForShop.players,
        mones: {
          ...baseForShop.players.mones,
          cash: 150,
          turnsCompleted: 2,
          business: upgradedBiz,
        },
      },
    }),
    rng,
  );
  const seededShop: GameState = {
    ...shopBase,
    shop: {
      ...shopBase.shop,
      upgradeOffers: [
        { offerId: 'up-u08', upgradeId: 'U08', purchased: false },
        { offerId: 'up-u12', upgradeId: 'U12', purchased: false },
        { offerId: 'up-u24', upgradeId: 'U24', purchased: false },
      ],
    },
  };

  await seedSave(page, seededShop);
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await expect
    .poll(async () => (await getTelemetry(page)).currentMusicSrc)
    .toContain('/assets/sounds/music/m02.m4a');

  // Cancel signature ability -> NO ability-activate sound
  await page.getByTestId('open-business-ability-btn').click();
  await expect(page.getByTestId('business-ability-modal')).toBeVisible();
  await page.getByTestId('cancel-business-ability-btn').click();
  await expect(page.getByTestId('business-ability-modal')).toBeHidden();
  expect(audioRequests).not.toContain('/assets/sounds/sfx/progression/ability-activate.wav');

  // Confirm signature ability -> ability-activate plays
  await page.getByTestId('open-business-ability-btn').click();
  await page.getByTestId('confirm-use-business-ability-btn').click();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/progression/ability-activate.wav');

  // Open upgrade shop -> shop-open plays, m02 does not restart; buy 3rd upgrade -> level-up plays once
  const m02BeforeShop = (await getTelemetry(page)).musicPlayCalls.filter((c) =>
    c.src.includes('m02.m4a'),
  ).length;
  await page.getByTestId('panel-open-upgrade-shop-btn').click();
  await expect(page.getByTestId('upgrade-shop-modal')).toBeVisible();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/economy/shop-open.wav');
  expect(
    (await getTelemetry(page)).musicPlayCalls.filter((c) => c.src.includes('m02.m4a')).length,
  ).toBe(m02BeforeShop);

  await page.getByTestId('upgrade-buy-btn-U08').click();
  await expect(page.getByTestId('level-up-celebration-modal')).toBeVisible();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/progression/level-up.wav');
  await page.screenshot({
    path: path.join(SHOT_DIR, '01-desktop-level-up-audio.png'),
    animations: 'disabled',
  });

  // 2. Card reveal & positive outcome
  const baseForCard = makeBaseState();
  const decksForCard = ensureDecksInitialized(baseForCard.decks, createSequenceRng([1, 2, 3]));
  const cardState = makeBaseState({
    phase: 'CARD_REVEAL',
    decks: {
      ...decksForCard,
      chanceDrawPile: decksForCard.chanceDrawPile.filter((id) => id !== 'S01'),
    },
    turnFlags: {
      ...baseForCard.turnFlags,
      tileResolved: true,
    },
    pendingCard: {
      cardId: 'S01',
      deckType: 'CHANCE',
      gameId: 'phase-6e-4-match',
      actorId: 'mones',
      turnNumber: 3,
      resolutionId: 'card-t3-S01',
      revealState: 'FACE_DOWN',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
  });
  await seedSave(page, cardState);
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('reveal-card-btn')).toBeVisible();
  await page.getByTestId('reveal-card-btn').click();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/cards/card-reveal.wav');
  await page.getByTestId('confirm-card-btn').click();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/cards/card-positive.wav');

  // 3. Final turn END_TURN -> game-victory + m06 one-shot (no restart on focus/visibility)
  const baseForFinal = makeBaseState();
  const finalTurnState = makeBaseState({
    phase: 'SHOPPING',
    round: 12,
    maxRounds: 12,
    turnIndexInRound: 1,
    activePlayerId: 'pril',
    turnFlags: {
      ...baseForFinal.turnFlags,
      tileResolved: true,
    },
    players: {
      ...baseForFinal.players,
      mones: { ...baseForFinal.players.mones, cash: 120 },
      pril: { ...baseForFinal.players.pril, cash: 40 },
    },
  });
  await seedSave(page, finalTurnState);
  await page.getByTestId('menu-continue-game').click();
  const endTurnBtn = page.locator('[data-testid="end-turn-btn"]:visible');
  await expect(endTurnBtn).toBeVisible();
  await endTurnBtn.click();
  await expect(page.getByTestId('game-over-screen')).toBeVisible();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/progression/game-victory.wav');
  await expect
    .poll(async () => (await getTelemetry(page)).currentMusicSrc, { timeout: 5_000 })
    .toContain('/assets/sounds/music/m06.mp3');
  const overTelemetry = await getTelemetry(page);
  expect(overTelemetry.currentMusicLoop).toBe(false);
  const m06CountBeforeFocus = overTelemetry.musicPlayCalls.filter((c) =>
    c.src.includes('m06.mp3'),
  ).length;

  // Simulate m06 finishing and tab focus return -> must NOT restart one-shot m06
  await page.evaluate(() => {
    const t = (window as unknown as Record<string, unknown>).__audioTelemetry as {
      lastMedia: HTMLAudioElement | null;
    };
    if (t.lastMedia) {
      t.lastMedia.pause();
      Object.defineProperty(t.lastMedia, 'ended', { value: true, configurable: true });
    }
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
  });
  await page.waitForTimeout(200);
  expect(
    (await getTelemetry(page)).musicPlayCalls.filter((c) => c.src.includes('m06.mp3')).length,
  ).toBe(m06CountBeforeFocus);

  expect(audioRequests.some((p) => /\/(m03|m04|m05)\./.test(p))).toBe(false);
  expect(failedAudio).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('respects animationsEnabled=false, independent mute, rapid toggles, and tolerates audio 404 errors', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await installAudioObserver(page);

  const audioRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.startsWith('/assets/sounds/')) audioRequests.push(pathname);
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Force dice-roll.wav to return 404 -> gameplay MUST continue seamlessly
  await page.route('**/assets/sounds/sfx/board/dice-roll.wav', (route) =>
    route.fulfill({ status: 404 }),
  );

  await seedSave(page, makeBaseState({ phase: 'PRE_ROLL' }), {
    animationsEnabled: false,
  });
  await page.getByTestId('menu-continue-game').click();
  const rollDiceBtn = page.locator('[data-testid="roll-dice-btn"]:visible');
  await expect(rollDiceBtn).toBeVisible();
  await rollDiceBtn.click();

  // Wait for instant reduced-motion movement to finish into tile/card/choice/shopping
  await expect(rollDiceBtn).toBeDisabled({ timeout: 5_000 }).catch(() => {});
  await page.waitForTimeout(450);

  // Intermediate token-step must NEVER fire when animations are disabled
  expect(audioRequests).not.toContain('/assets/sounds/sfx/board/token-step.wav');

  // Dismiss any blocking modal (tile outcome, card draw/reveal, or choice) before opening Settings
  const confirmOutcome = page.getByTestId('confirm-tile-outcome');
  if (await confirmOutcome.isVisible().catch(() => false)) {
    await confirmOutcome.click();
  }
  const revealCard = page.getByTestId('reveal-card-btn');
  if (await revealCard.isVisible().catch(() => false)) {
    await revealCard.click();
    const confirmCard = page.getByTestId('confirm-card-btn');
    if (await confirmCard.isVisible().catch(() => false)) {
      await confirmCard.click();
    } else {
      const firstChoice = page.locator('[data-testid^="card-choice-"]:not(:disabled)').first();
      if (await firstChoice.isVisible().catch(() => false)) await firstChoice.click();
    }
  }

  // Rapid mute/unmute toggles in SettingsModal
  await page.locator('button[aria-label="Ayarlar"]:visible').click();
  const musicToggle = page.getByRole('checkbox', { name: 'Müzik', exact: true });
  const sfxToggle = page.getByRole('checkbox', { name: 'Ses Efektleri', exact: true });
  await musicToggle.uncheck();
  await expect.poll(async () => (await getTelemetry(page)).currentMusicSrc).toBe('');
  await sfxToggle.uncheck();
  await musicToggle.check();
  await sfxToggle.check();
  await musicToggle.uncheck();
  await musicToggle.check();
  await expect
    .poll(async () => (await getTelemetry(page)).currentMusicSrc)
    .toContain('/assets/sounds/music/m02.m4a');

  expect(pageErrors).toEqual([]);
});

test('renders accessible collapsible CC BY 4.0 audio credits cleanly across desktop and mobile viewports', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByTestId('menu-settings').click();

  const credits = page.getByTestId('audio-credits-details');
  await expect(credits).toBeVisible();
  await expect(credits).not.toHaveAttribute('open', '');

  await credits.locator('summary').click();
  await expect(credits).toHaveAttribute('open', '');
  await expect(credits).toContainText('Oculus Audio Pack 01');
  await expect(credits).toContainText('Oculus VR, LLC');
  await expect(credits.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute(
    'href',
    'https://creativecommons.org/licenses/by/4.0/',
  );
  await expect(credits.getByRole('link', { name: 'Kaynak' })).toHaveAttribute(
    'href',
    'https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/',
  );
  await expect(credits).toContainText('Kenney');
  await expect(credits).toContainText('OpenGameArt');

  await page.screenshot({
    path: path.join(SHOT_DIR, '02-desktop-settings-credits.png'),
    animations: 'disabled',
  });

  for (const [width, height, file] of [
    [360, 640, '03-compact-settings-credits.png'],
    [844, 390, '04-landscape-settings-credits.png'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await credits.scrollIntoViewIfNeeded();
    await expect(credits).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    await page.screenshot({
      path: path.join(SHOT_DIR, file),
      animations: 'disabled',
    });
  }
});

test('suppresses rehydrated auto-completed movement audio on resume and pauses cleanly on background blur', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await installAudioObserver(page);

  const audioRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.startsWith('/assets/sounds/')) audioRequests.push(pathname);
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Seed a save interrupted mid-ROLLING (rehydrateGameState settles it to POST_ROLL, then
  // usePawnMovement auto-bridges POST_ROLL -> MOVING -> COMPLETE_MOVEMENT on resume).
  const interruptedRoll = makeBaseState({
    phase: 'ROLLING',
    activeActionId: 'roll-t3',
    lastDiceRoll: 3,
    diceState: {
      originalRoll: 3,
      effectiveRoll: 3,
      doubleDiceOptions: null,
      modifiedByItemId: null,
    },
    pendingMovement: {
      fromPosition: 0,
      toPosition: 3,
      diceValue: 3,
      steps: [1, 2, 3],
      passedOrLandedStart: false,
    },
  });

  await seedSave(page, interruptedRoll);
  await page.getByTestId('menu-continue-game').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();

  // Wait for auto-bridged movement to finish into RESOLVING_TILE (Tile 3: Pati Pazarı)
  await expect(page.getByTestId('confirm-tile-outcome')).toBeVisible({ timeout: 5_000 });
  // None of the old dice/step/arrival SFX may have fired from rehydrated auto-completion
  expect(audioRequests).not.toContain('/assets/sounds/sfx/board/dice-roll.wav');
  expect(audioRequests).not.toContain('/assets/sounds/sfx/board/dice-land.wav');
  expect(audioRequests).not.toContain('/assets/sounds/sfx/board/token-step.wav');
  expect(audioRequests).not.toContain('/assets/sounds/sfx/board/token-arrive.wav');

  // Live user click afterward works normally
  await page.getByTestId('confirm-tile-outcome').click();
  await expect
    .poll(() => audioRequests)
    .toContain('/assets/sounds/sfx/ui/ui-confirm.wav');

  // Background pagehide pauses music cleanly and pageshow resumes it
  await expect
    .poll(async () => (await getTelemetry(page)).currentMusicSrc)
    .toContain('/assets/sounds/music/m02.m4a');
  await expect.poll(async () => (await getTelemetry(page)).currentMusicTime).toBeGreaterThan(0);

  // Verify 3 consecutive accelerated M02 loop wraps without pause, stalled, or track restart
  const m02PlayCallsBeforeWrap = (await getTelemetry(page)).musicPlayCalls.filter((c) =>
    c.src.includes('m02.m4a'),
  ).length;
  const wrapResult = await page.evaluate(async () => {
    const t = (window as unknown as Record<string, unknown>).__audioTelemetry as {
      lastMedia: HTMLAudioElement | null;
    };
    const audio = t.lastMedia;
    if (!audio) throw new Error('Missing M02 audio element');
    const unexpected: string[] = [];
    const onUnexpected = (ev: Event) => unexpected.push(ev.type);
    audio.addEventListener('pause', onUnexpected);
    audio.addEventListener('stalled', onUnexpected);
    audio.addEventListener('ended', onUnexpected);

    const wraps: number[] = [];
    for (let i = 0; i < 3; i++) {
      audio.currentTime = Math.max(0, audio.duration - 0.35);
      const t0 = performance.now();
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error(`Wrap ${i + 1} timeout`)), 4000);
        const tick = () => {
          if (audio.currentTime < 1.0 && performance.now() - t0 > 180) {
            window.clearTimeout(timer);
            wraps.push(Number(audio.currentTime.toFixed(3)));
            resolve();
          } else {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      });
    }
    audio.removeEventListener('pause', onUnexpected);
    audio.removeEventListener('stalled', onUnexpected);
    audio.removeEventListener('ended', onUnexpected);
    return { wraps, unexpected };
  });
  expect(wrapResult.wraps).toHaveLength(3);
  expect(wrapResult.unexpected).toEqual([]);
  expect(
    (await getTelemetry(page)).musicPlayCalls.filter((c) => c.src.includes('m02.m4a')).length,
  ).toBe(m02PlayCallsBeforeWrap);

  await expect.poll(async () => (await getTelemetry(page)).currentMusicPaused).toBe(false);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
  );
  await expect.poll(async () => (await getTelemetry(page)).currentMusicPaused).toBe(true);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  );
  await expect.poll(async () => (await getTelemetry(page)).currentMusicPaused).toBe(false);

  expect(pageErrors).toEqual([]);
});
