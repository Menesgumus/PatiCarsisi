import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import ts from 'typescript';
import { SETTINGS_STORAGE_KEY } from '@/lib/storage/keys';

const shots = path.resolve('docs/screenshots/phase-6e-1');
const testRoot = '/__audio-test__';

test.beforeAll(async () => {
  await fs.mkdir(shots, { recursive: true });
});

async function screenshot(page: Page, file: string) {
  await page.screenshot({ path: path.join(shots, file + '.png'), animations: 'disabled' });
}

async function seedLegacy(page: Page, musicEnabled: boolean, sfxEnabled: boolean) {
  await page.goto('/');
  await page.evaluate(({ key, music, sfx }) => {
    localStorage.setItem(key, JSON.stringify({
      musicEnabled: music, sfxEnabled: sfx, animationsEnabled: true,
    }));
  }, { key: SETTINGS_STORAGE_KEY, music: musicEnabled, sfx: sfxEnabled });
  await page.reload();
}

async function observeAppAudio(page: Page) {
  await page.addInitScript(() => {
    const Native = window.AudioContext;
    class ObservedContext extends Native {
      constructor() {
        super();
        document.documentElement.dataset.audioContexts =
          String(Number(document.documentElement.dataset.audioContexts ?? 0) + 1);
        document.documentElement.dataset.audioState = this.state;
        this.addEventListener('statechange', () => {
          document.documentElement.dataset.audioState = this.state;
        });
      }
    }
    window.AudioContext = ObservedContext;
  });
}

test('production waits for trusted activation and requests only active audio without bulk loading', async ({ page }) => {
  await observeAppAudio(page);
  const requests: string[] = [];
  const failedAudioResponses: Array<{ url: string; status: number }> = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    if (/\/(sounds|__audio-test__)\//.test(new URL(request.url()).pathname)) requests.push(request.url());
  });
  page.on('response', (response) => {
    const pathname = new URL(response.url()).pathname;
    if (/\/(sounds|__audio-test__)\//.test(pathname) && response.status() !== 200 && response.status() !== 206) {
      failedAudioResponses.push({ url: response.url(), status: response.status() });
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const settings = page.getByTestId('menu-settings');
  await expect(settings).toBeVisible();
  await settings.evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole('dialog', { name: 'Ayarlar' })).toBeVisible();
  expect(await page.locator('html').getAttribute('data-audio-contexts')).toBeNull();
  expect(requests).toEqual([]);
  await page.getByRole('button', { name: 'Tamam' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-audio-contexts', '1');
  await expect(page.locator('html')).toHaveAttribute('data-audio-state', 'running');
  await settings.click();
  await expect(page.locator('html')).toHaveAttribute('data-audio-contexts', '1');
  const uniquePaths = Array.from(new Set(requests.map((url) => new URL(url).pathname)));
  expect(uniquePaths.length).toBeGreaterThan(0);
  expect(uniquePaths.length).toBeLessThanOrEqual(5);
  expect(uniquePaths.some((p) => /\/(m03|m04|m05)\./.test(p))).toBe(false);
  expect(uniquePaths.some((p) => p.includes('__audio-test__'))).toBe(false);
  expect(failedAudioResponses).toEqual([]);
  expect(errors).toEqual([]);
});

test('keeps cold mute from initializing and unlocks when a first channel is enabled', async ({ page }) => {
  await observeAppAudio(page);
  await seedLegacy(page, false, false);
  await page.getByTestId('menu-settings').click();
  const music = page.getByRole('checkbox', { name: 'Müzik', exact: true });
  const effects = page.getByRole('checkbox', { name: 'Ses Efektleri', exact: true });
  await expect(music).not.toBeChecked();
  await expect(effects).not.toBeChecked();
  expect(await page.locator('html').getAttribute('data-audio-contexts')).toBeNull();
  await effects.check();
  await expect(page.locator('html')).toHaveAttribute('data-audio-contexts', '1');
  await expect(music).not.toBeChecked();
});

test('renders responsive settings, persists both volumes and captures seven screenshots', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const settings = page.getByTestId('menu-settings');
  await settings.click();
  const music = page.getByRole('checkbox', { name: 'Müzik', exact: true });
  const effects = page.getByRole('checkbox', { name: 'Ses Efektleri', exact: true });
  const musicVolume = page.getByRole('slider', { name: 'Müzik ses seviyesi' });
  const sfxVolume = page.getByRole('slider', { name: 'Efekt ses seviyesi' });
  await expect(musicVolume).toHaveValue('45');
  await expect(sfxVolume).toHaveValue('65');
  await screenshot(page, '01-desktop-settings');
  for (const [width, height, name] of [
    [390, 844, '02-portrait-settings'], [360, 640, '03-compact-settings'], [844, 390, '04-landscape-settings'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await music.scrollIntoViewIfNeeded();
    await expect(musicVolume).toBeVisible();
    await expect(sfxVolume).toBeVisible();
    await screenshot(page, name);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const reset = page.getByRole('button', { name: 'Ayarları Varsayılana Döndür' });
    await reset.scrollIntoViewIfNeeded();
    await expect(reset).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Tamam' })).toBeInViewport();
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await music.uncheck();
  await expect(musicVolume).toBeDisabled();
  await expect(effects).toBeChecked();
  await screenshot(page, '05-music-muted');
  await music.check();
  await effects.uncheck();
  await expect(sfxVolume).toBeDisabled();
  await expect(musicVolume).toBeEnabled();
  await screenshot(page, '06-sfx-muted');
  await effects.check();
  await musicVolume.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(musicVolume).toHaveValue('44');
  await musicVolume.press('PageDown');
  const musicValue = await musicVolume.inputValue();
  await sfxVolume.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');
  await expect(sfxVolume).toHaveValue('99');
  await screenshot(page, '07-independent-levels');
  await music.uncheck();
  await page.reload();
  await settings.click();
  await expect(musicVolume).toHaveValue(musicValue);
  await expect(sfxVolume).toHaveValue('99');
  await expect(musicVolume).toBeDisabled();
  await page.getByRole('button', { name: 'Ayarları Varsayılana Döndür' }).click();
  await expect(musicVolume).toHaveValue('45');
  await expect(sfxVolume).toHaveValue('65');
});

async function mountHarness(page: Page, denyMusicOnce: boolean) {
  const fixtures = new Map([
    ['wooden-tap.wav', await fs.readFile('tests/fixtures/audio/wooden-tap.wav')],
    ['music-loop.wav', await fs.readFile('tests/fixtures/audio/music-loop.wav')],
  ]);
  const modules = {
    '@/game-data/audio-assets': 'src/game-data/audio-assets.ts',
    './audio-engine': 'src/lib/audio/audio-engine.ts',
    './audio-lifecycle': 'src/lib/audio/audio-lifecycle.ts',
  };
  const compiled = Object.fromEntries(await Promise.all(Object.entries(modules).map(async ([id, file]) => [
    id, ts.transpileModule(await fs.readFile(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  ])));
  const requests: string[] = [];
  await page.route('**' + testRoot + '/**', async (route) => {
    const file = path.posix.basename(new URL(route.request().url()).pathname);
    if (file === 'index.html') {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Audio fixture harness</title>' });
      return;
    }
    requests.push(file);
    const fixture = fixtures.get(file);
    if (fixture) await route.fulfill({ contentType: 'audio/wav', body: fixture });
    else if (file === 'invalid.wav') await route.fulfill({ contentType: 'audio/wav', body: 'not PCM' });
    else await route.fulfill({ status: 404 });
  });
  await page.goto(testRoot + '/index.html');
  await page.evaluate(({ compiledModules, deny, root }) => {
    const cache: Record<string, { exports: unknown }> = {
      '@/stores/use-settings-store': {
        exports: {
          useSettingsStore: {
            getState: () => ({
              hydrated: true, musicEnabled: true, sfxEnabled: true, musicVolume: 45, sfxVolume: 65,
            }),
            subscribe: () => () => {},
          },
        },
      },
    };
    function requireModule(name: string): unknown {
      if (cache[name]) return cache[name].exports;
      const entry = { exports: {} };
      cache[name] = entry;
      const source = compiledModules[name as keyof typeof compiledModules];
      if (!source) throw new Error('Test module missing: ' + name);
      new Function('require', 'module', 'exports', source)(requireModule, entry, entry.exports);
      return entry.exports;
    }
    const { AudioEngine } = requireModule('./audio-engine') as typeof import('@/lib/audio/audio-engine');
    const { mountAudioLifecycle } = requireModule('./audio-lifecycle') as typeof import('@/lib/audio/audio-lifecycle');
    const nativeMedia = document.createElement('audio');
    const nativePlay = nativeMedia.play.bind(nativeMedia);
    let first = deny;
    if (first) nativeMedia.play = () => {
      if (first) {
        first = false;
        return Promise.reject(new DOMException('Simulated permission failure', 'NotAllowedError'));
      }
      return nativePlay();
    };
    const status = document.documentElement.dataset;
    let context: AudioContext | undefined;
    const engine = new AudioEngine({
      'fixture-sfx': { kind: 'sfx', status: 'test-fixture', url: root + '/wooden-tap.wav' },
      'fixture-music': { kind: 'music', status: 'test-fixture', url: root + '/music-loop.wav' },
      'ui-select': { kind: 'sfx', status: 'test-fixture', url: root + '/missing.wav' },
      'ui-confirm': { kind: 'sfx', status: 'test-fixture', url: root + '/invalid.wav' },
    }, {
      createContext: () => {
        context = new AudioContext();
        status.context = context.state;
        context.addEventListener('statechange', () => { status.context = context?.state; });
        return context;
      },
      createMedia: () => nativeMedia,
      fetch: (url, signal) => fetch(url, { signal }),
      now: () => performance.now(),
    });
    document.body.append(nativeMedia);
    engine.playMusic('fixture-music');
    const stop = mountAudioLifecycle(engine);
    const action = (name: string, handler: () => void) => {
      const button = document.createElement('button');
      button.textContent = name;
      button.addEventListener('click', handler);
      document.body.append(button);
    };
    action('Activate', () => {});
    action('Buffer test', () => {
      status.sfx = 'pending';
      void engine.playSfx('fixture-sfx', { maxDelayMs: 2000, cooldownMs: 0 })
        .then((played) => { status.sfx = String(played); });
    });
    action('Mute music', () => engine.setMusicEnabled(false));
    action('Unmute music', () => engine.setMusicEnabled(true));
    action('Mute effects', () => engine.setSfxEnabled(false));
    action('Missing', () => { void engine.playSfx('ui-select').then((played) => { status.missing = String(played); }); });
    action('Invalid', () => { void engine.playSfx('ui-confirm').then((played) => { status.invalid = String(played); }); });
    action('Dispose', stop);
  }, { compiledModules: compiled, deny: denyMusicOnce, root: testRoot });
  return requests;
}

test('Chromium decodes PCM, starts and loops real media, isolates mute and pauses on pagehide', async ({ page }) => {
  const requests = await mountHarness(page, false);
  expect(requests).toEqual([]);
  await page.getByRole('button', { name: 'Activate' }).click();
  const audio = page.locator('audio');
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);
  expect(await audio.evaluate((a: HTMLAudioElement) => a.loop)).toBe(true);
  await audio.evaluate((a: HTMLAudioElement) => { a.currentTime = a.duration - 0.15; });
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeLessThan(1);
  await page.getByRole('button', { name: 'Buffer test' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sfx', 'true');
  expect(requests).toContain('wooden-tap.wav');
  await page.getByRole('button', { name: 'Mute music', exact: true }).click();
  expect(await audio.getAttribute('src')).toBeNull();
  await page.getByRole('button', { name: 'Buffer test' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sfx', 'true');
  await page.getByRole('button', { name: 'Unmute music', exact: true }).click();
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Mute effects', exact: true }).click();
  await page.getByRole('button', { name: 'Buffer test' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sfx', 'false');
  expect(await audio.evaluate((a: HTMLAudioElement) => a.paused)).toBe(false);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  expect(await audio.evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.paused)).toBe(false);
  await page.getByRole('button', { name: 'Dispose' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-context', 'closed');
  expect(await audio.getAttribute('src')).toBeNull();
});

test('Chromium retries a denied media play on a new click and skips missing or invalid buffers', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const requests = await mountHarness(page, true);
  const activate = page.getByRole('button', { name: 'Activate' });
  const audio = page.locator('audio');
  await activate.click();
  await expect(page.locator('html')).toHaveAttribute('data-context', 'running');
  expect(await audio.getAttribute('src')).toBeNull();
  await activate.click();
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Missing' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-missing', 'false');
  await page.getByRole('button', { name: 'Invalid' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-invalid', 'false');
  expect(requests.filter((file) => file === 'missing.wav')).toHaveLength(1);
  expect(requests.filter((file) => file === 'invalid.wav')).toHaveLength(1);
  expect(errors).toEqual([]);
});
