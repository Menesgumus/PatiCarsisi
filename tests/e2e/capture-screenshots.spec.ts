import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-1.5');

async function playTurnToEnd(page: Page, requestEndlessFinish = false) {
  await page.getByTestId('handover-ready-btn').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();

  if (requestEndlessFinish) {
    await page.getByTestId('endless-finish-btn').filter({ visible: true }).first().click();
    await page.getByTestId('confirm-endless-finish-btn').click();
  }

  await page.getByTestId('roll-dice-btn').filter({ visible: true }).first().click();
  const keepRoll = page.getByTestId('dice-keep-roll-btn');
  const revealCard = page.getByTestId('reveal-card-btn');
  const confirmCard = page.getByTestId('confirm-card-btn');
  const cardChoiceCash = page.getByTestId('card-choice-cash');
  const cardChoicePay = page.getByTestId('card-choice-pay_cash');
  const payNormal = page.getByTestId('expense-pay-normal-btn');
  const confirmOutcome = page.getByTestId('confirm-tile-outcome');
  const restCash = page.getByTestId('rest-choice-cash');
  const endTurnBtn = page.getByTestId('end-turn-btn').filter({ visible: true }).first();

  for (let i = 0; i < 20; i += 1) {
    if (await keepRoll.isVisible().catch(() => false)) {
      await keepRoll.click();
    } else if (await revealCard.isVisible().catch(() => false)) {
      await revealCard.click();
    } else if (await confirmCard.isVisible().catch(() => false)) {
      await confirmCard.click();
    } else if (await cardChoiceCash.isVisible().catch(() => false)) {
      await cardChoiceCash.click();
    } else if (await cardChoicePay.isVisible().catch(() => false)) {
      await cardChoicePay.click();
    } else if (await payNormal.isVisible().catch(() => false)) {
      await payNormal.click();
    } else if (await confirmOutcome.isVisible().catch(() => false)) {
      await confirmOutcome.click();
    } else if (await restCash.isVisible().catch(() => false)) {
      await restCash.click();
    } else if (await endTurnBtn.isEnabled().catch(() => false)) {
      break;
    }
    await page.waitForTimeout(350);
  }
  await expect(endTurnBtn).toBeEnabled({ timeout: 5_000 });

  await page.getByTestId('end-turn-btn').filter({ visible: true }).first().click();
}

test('captures all required Phase 1.5 real browser screenshots', async ({ page }) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  // 1. Main menu (1280x800)
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-main-menu.png') });

  // Enter setup (Endless mode so we can finish cleanly on round 1 for Game Over shot)
  await page.getByTestId('menu-new-game').click();
  await page.getByTestId('mode-card-endless').click();

  // 2. Character selection
  await page.getByTestId('setup-next-to-characters').click();
  await page.getByTestId('character-card-tarcin').click();
  await page.getByTestId('character-card-pamuk').click();
  await page.waitForTimeout(150);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '02-character-selection.png'),
  });

  // 3. Business selection
  await page.getByTestId('setup-next-to-businesses').click();
  await page.getByTestId('business-card-pati-kafe').click();
  await page.getByTestId('business-card-miyav-pastanesi').click();
  await page.waitForTimeout(150);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '03-business-selection.png'),
  });

  // 4. Starting roll screen
  await page.getByTestId('setup-start-game').click();
  await expect(page.getByTestId('starting-roll-screen')).toBeVisible();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-starting-roll.png') });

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

  // 7. Turn handover screen (captured before clicking ready)
  await expect(page.getByTestId('turn-handover-overlay')).toBeVisible();
  await page.waitForTimeout(280);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-turn-handover.png') });

  // 5. Landscape tablet game screen (1280x800)
  await page.getByTestId('handover-ready-btn').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await page.waitForTimeout(150);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '05-tablet-landscape-game.png'),
  });

  // 6. Mobile portrait game screen (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-mobile-game.png') });

  // Back to 1280x800 and finish round 1 via endless mode to reach Game Over screen
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByTestId('endless-finish-btn').filter({ visible: true }).first().click();
  await page.getByTestId('confirm-endless-finish-btn').click();

  await page.getByTestId('roll-dice-btn').filter({ visible: true }).first().click();
  const keepRoll = page.getByTestId('dice-keep-roll-btn');
  const revealCard = page.getByTestId('reveal-card-btn');
  const confirmCard = page.getByTestId('confirm-card-btn');
  const cardChoiceCash = page.getByTestId('card-choice-cash');
  const cardChoicePay = page.getByTestId('card-choice-pay_cash');
  const payNormal = page.getByTestId('expense-pay-normal-btn');
  const confirmOutcome = page.getByTestId('confirm-tile-outcome');
  const restCash = page.getByTestId('rest-choice-cash');
  const endTurnBtn = page.getByTestId('end-turn-btn').filter({ visible: true }).first();

  for (let i = 0; i < 20; i += 1) {
    if (await keepRoll.isVisible().catch(() => false)) {
      await keepRoll.click();
    } else if (await revealCard.isVisible().catch(() => false)) {
      await revealCard.click();
    } else if (await confirmCard.isVisible().catch(() => false)) {
      await confirmCard.click();
    } else if (await cardChoiceCash.isVisible().catch(() => false)) {
      await cardChoiceCash.click();
    } else if (await cardChoicePay.isVisible().catch(() => false)) {
      await cardChoicePay.click();
    } else if (await payNormal.isVisible().catch(() => false)) {
      await payNormal.click();
    } else if (await confirmOutcome.isVisible().catch(() => false)) {
      await confirmOutcome.click();
    } else if (await restCash.isVisible().catch(() => false)) {
      await restCash.click();
    } else if (await endTurnBtn.isEnabled().catch(() => false)) {
      break;
    }
    await page.waitForTimeout(350);
  }
  await expect(endTurnBtn).toBeEnabled({ timeout: 5_000 });
  await endTurnBtn.click();

  // Second player plays final equal turn
  await playTurnToEnd(page, false);

  // 8. Game Over screen
  await expect(page.getByTestId('game-over-screen')).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-game-over.png') });
});
