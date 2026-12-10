import { expect, test } from '@playwright/test';
import { AUDIO_ASSETS } from '@/game-data/audio-assets';

test('Chromium decodes all 30 effects and starts playback on all six tracks', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByTestId('menu-settings').click();
  const results = await page.evaluate(async (assets) => {
    const context = new OfflineAudioContext(1, 1, 44100);
    const media = document.createElement('audio');
    media.muted = true;
    const played: string[] = [];
    const decoded: string[] = [];
    document.body.append(media);
    try {
      for (const asset of assets) {
        if (asset.status !== 'available') continue;
        if (asset.kind === 'sfx') {
          const response = await fetch(asset.url);
          if (!response.ok) throw new Error(asset.url + ' returned ' + response.status);
          const buffer = await context.decodeAudioData(await response.arrayBuffer());
          if (buffer.length < 1 || buffer.numberOfChannels !== 1) throw new Error(asset.url);
          decoded.push(asset.url);
        } else {
          media.src = asset.url;
          await media.play();
          if (media.paused || !Number.isFinite(media.duration) || media.duration <= 0) throw new Error(asset.url);
          played.push(asset.url);
          media.pause();
        }
      }
      return { decoded, played };
    } finally {
      media.pause();
      media.removeAttribute('src');
      media.load();
      media.remove();
    }
  }, Object.values(AUDIO_ASSETS));
  expect(results.decoded).toHaveLength(30);
  expect(results.played).toHaveLength(6);
});
