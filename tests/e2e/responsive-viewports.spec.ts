import { expect, test, type Page } from '@playwright/test';

const TARGET_VIEWPORTS = [
  { name: 'tablet-landscape-1280x800', width: 1280, height: 800, scrollFree: true },
  { name: 'tablet-landscape-1024x768', width: 1024, height: 768, scrollFree: true },
  { name: 'tablet-portrait-768x1024', width: 768, height: 1024, scrollFree: false },
  { name: 'phone-portrait-390x844', width: 390, height: 844, scrollFree: false },
  { name: 'phone-landscape-844x390', width: 844, height: 390, scrollFree: true },
  { name: 'phone-small-360x640', width: 360, height: 640, scrollFree: false },
] as const;

async function startActiveTurn(page: Page) {
  await page.goto('/');
  await page.getByTestId('menu-new-game').click();
  await page.getByTestId('setup-next-to-characters').click();
  await page.getByTestId('character-card-tarcin').click();
  await page.getByTestId('character-card-pamuk').click();
  await page.getByTestId('setup-next-to-businesses').click();
  await page.getByTestId('business-card-pati-kafe').click();
  await page.getByTestId('business-card-miyav-pastanesi').click();
  await page.getByTestId('setup-start-game').click();

  for (let guard = 0; guard < 30; guard += 1) {
    const confirmBtn = page.getByTestId('starting-roll-confirm');
    if (await confirmBtn.isVisible().catch(() => false)) {
      await confirmBtn.click();
      break;
    }
    const retryBtn = page.getByTestId('starting-roll-retry');
    if (await retryBtn.isVisible().catch(() => false)) {
      await retryBtn.click();
      continue;
    }
    const rollBtn = page.getByTestId('starting-roll-btn');
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click();
    }
    await page.waitForTimeout(350);
  }

  await expect(page.getByTestId('handover-ready-btn')).toBeVisible();
  await page.getByTestId('handover-ready-btn').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

for (const vp of TARGET_VIEWPORTS) {
  test(`renders cleanly with zero horizontal overflow & 1:1 board at ${vp.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await startActiveTurn(page);

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    if (vp.scrollFree) {
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
    }

    const board = page.getByTestId('game-board');
    await expect(board).toBeVisible();
    const boardBox = await board.boundingBox();
    expect(boardBox).not.toBeNull();
    if (boardBox) {
      // Strictly 1:1 square board aspect ratio
      expect(Math.abs(boardBox.width - boardBox.height)).toBeLessThanOrEqual(2);
    }

    const rollBtn = page.getByTestId('roll-dice-btn').filter({ visible: true }).first();
    await expect(rollBtn).toBeVisible();
    const rollBox = await rollBtn.boundingBox();
    expect(rollBox).not.toBeNull();
    if (rollBox) {
      expect(rollBox.x).toBeGreaterThanOrEqual(0);
      expect(rollBox.x + rollBox.width).toBeLessThanOrEqual(vp.width + 1);
      expect(rollBox.y + rollBox.height).toBeLessThanOrEqual(vp.height + 1);
    }
  });
}
