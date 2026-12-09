import { expect, test, type Page } from '@playwright/test';

async function resolvePostRollAndTile(page: Page) {
  const keepRoll = page.getByTestId('dice-keep-roll-btn');
  const payNormal = page.getByTestId('expense-pay-normal-btn');
  const revealCard = page.getByTestId('reveal-card-btn');
  const confirmCard = page.getByTestId('confirm-card-btn');
  const cardChoiceCash = page.getByTestId('card-choice-cash');
  const cardChoicePay = page.getByTestId('card-choice-pay_cash');
  const rewardReject = page.getByTestId('reward-reject-btn');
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
    } else if (await rewardReject.isVisible().catch(() => false)) {
      await rewardReject.click();
    } else if (await payNormal.isVisible().catch(() => false)) {
      await payNormal.click();
    } else if (await confirmOutcome.isVisible().catch(() => false)) {
      await confirmOutcome.click();
    } else if (await restCash.isVisible().catch(() => false)) {
      await restCash.click();
    } else if (await endTurnBtn.isEnabled().catch(() => false)) {
      return;
    }
    await page.waitForTimeout(350);
  }

  await expect(endTurnBtn).toBeEnabled({ timeout: 5_000 });
}

async function resolveStartingRoll(page: Page) {
  await expect(page.getByTestId('starting-roll-screen')).toBeVisible();

  for (let guard = 0; guard < 30; guard += 1) {
    const confirmBtn = page.getByTestId('starting-roll-confirm');
    if (await confirmBtn.isVisible().catch(() => false)) {
      await confirmBtn.click();
      return;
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

  await expect(page.getByTestId('starting-roll-confirm')).toBeVisible();
  await page.getByTestId('starting-roll-confirm').click();
}

test.describe('Phase 1.5 Core Flow, Assets & Resilience', () => {
  test('verifies all 6 character/business images load cleanly, zero asset errors, tile clickability, dual pawns, reload persistence, and overwrite confirm', async ({
    page,
  }) => {
    const failedAssetResponses: string[] = [];
    const consoleErrors: string[] = [];

    page.on('response', (res) => {
      if (res.url().includes('/assets/') && res.status() >= 400) {
        failedAssetResponses.push(`${res.status()} ${res.url()}`);
      }
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. Main menu & continue disabled initially
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('menu-continue-game')).toBeDisabled();

    // 2. Setup wizard -> verify all 6 character cards load with naturalWidth > 0
    await page.getByTestId('menu-new-game').click();
    await page.getByTestId('mode-card-quick').click();
    await page.getByTestId('setup-next-to-characters').click();

    const charImages = page.locator('[data-testid="character-selection-grid"] img');
    await expect(charImages).toHaveCount(6);
    for (let i = 0; i < 6; i += 1) {
      const img = charImages.nth(i);
      await expect(img).toBeVisible();
      const naturalWidth = await img.evaluate(
        (el) => (el as HTMLImageElement).naturalWidth,
      );
      expect(naturalWidth).toBeGreaterThan(0);
    }

    await page.getByTestId('character-card-tarcin').click();
    await page.getByTestId('character-card-pamuk').click();

    // Verify all 6 business cards load with naturalWidth > 0
    await page.getByTestId('setup-next-to-businesses').click();
    await expect(page.getByTestId('setup-start-game')).toBeDisabled();

    const bizImages = page.locator('[data-testid="business-selection-grid"] img');
    await expect(bizImages).toHaveCount(6);
    for (let i = 0; i < 6; i += 1) {
      const img = bizImages.nth(i);
      await expect(img).toBeVisible();
      const naturalWidth = await img.evaluate(
        (el) => (el as HTMLImageElement).naturalWidth,
      );
      expect(naturalWidth).toBeGreaterThan(0);
    }

    await page.getByTestId('business-card-pati-kafe').click();
    await page.getByTestId('business-card-miyav-pastanesi').click();
    await expect(page.getByTestId('setup-start-game')).toBeEnabled();
    await page.getByTestId('setup-start-game').click();

    // 3. Starting roll -> Handover privacy check
    await resolveStartingRoll(page);
    await expect(page.getByTestId('turn-handover-overlay')).toBeVisible();
    await expect(page.getByTestId('active-player-panel')).toHaveCount(0);
    await expect(page.getByTestId('active-business-panel')).toHaveCount(0);
    await expect(page.getByTestId('inventory-bar')).toHaveCount(0);

    await page.getByTestId('handover-ready-btn').click();
    await expect(page.getByTestId('game-screen')).toBeVisible();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('48 PP');

    // 4. Both pawns visible & non-overlapping on tile 0
    const monesToken = page.getByTestId('player-token-mones');
    const prilToken = page.getByTestId('player-token-pril');
    await expect(monesToken).toBeVisible();
    await expect(prilToken).toBeVisible();
    const monesBox = await monesToken.boundingBox();
    const prilBox = await prilToken.boundingBox();
    expect(monesBox).not.toBeNull();
    expect(prilBox).not.toBeNull();
    if (monesBox && prilBox) {
      expect(Math.abs(monesBox.x - prilBox.x)).toBeGreaterThan(4);
    }

    // 5. Board tile clickability
    await page.getByTestId('board-tile-1').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Anladım' }).click();

    // 6. Roll dice and confirm outcome (handles optional Phase 2 DiceModifierModal if present)
    await page.getByTestId('roll-dice-btn').filter({ visible: true }).first().click();
    await resolvePostRollAndTile(page);

    const cashAfterTile = await page
      .getByTestId('active-player-cash')
      .filter({ visible: true })
      .first()
      .textContent();

    // 7. Reload persistence & overwrite confirmation
    await page.reload();
    await expect(page.getByTestId('menu-continue-game')).toBeEnabled();
    await page.getByTestId('menu-continue-game').click();
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toHaveText(cashAfterTile ?? '');

    await page.getByTestId('end-turn-btn').filter({ visible: true }).first().click();
    await expect(page.getByTestId('turn-handover-overlay')).toBeVisible();

    await page.reload();
    await page.getByTestId('menu-new-game').click();
    await expect(page.getByTestId('confirm-overwrite-new-game')).toBeVisible();

    expect(failedAssetResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('supports missing asset fallback, reduced-motion, and Phase 1 legacy save resume', async ({
    page,
  }) => {
    // Seed a valid Phase 1 save envelope in localStorage
    await page.addInitScript(() => {
      const legacySave = {
        schemaVersion: 1,
        revision: 3,
        tabId: 'phase-1-tab',
        savedAt: '2026-11-25T08:00:00.000Z',
        state: {
          version: 1,
          mode: 'quick',
          maxRounds: 12,
          phase: 'PRE_ROLL',
          round: 2,
          turnIndexInRound: 0,
          firstPlayerId: 'mones',
          activePlayerId: 'mones',
          players: {
            mones: {
              id: 'mones',
              name: 'Mönes',
              characterId: 'tarcin',
              business: {
                id: 'pati-kafe',
                level: 1,
                purchasedUpgradeIds: [],
                totalUpgradeInvestment: 0,
                activePassiveIds: [],
              },
              cash: 55,
              reputation: 1,
              position: 3,
              inventory: [
                { instanceId: 'm-1', itemId: 'sans-tilsimi', acquiredAtRound: 1 },
                { instanceId: 'm-2', itemId: 'indirim-kuponu', acquiredAtRound: 1 },
                null,
                null,
              ],
              turnsCompleted: 1,
            },
            pril: {
              id: 'pril',
              name: 'Pril',
              characterId: 'pamuk',
              business: {
                id: 'miyav-pastanesi',
                level: 1,
                purchasedUpgradeIds: [],
                totalUpgradeInvestment: 0,
                activePassiveIds: [],
              },
              cash: 49,
              reputation: 0,
              position: 5,
              inventory: [
                { instanceId: 'p-1', itemId: 'sans-tilsimi', acquiredAtRound: 1 },
                { instanceId: 'p-2', itemId: 'indirim-kuponu', acquiredAtRound: 1 },
                null,
                null,
              ],
              turnsCompleted: 1,
            },
          },
          startingRoll: {
            attempt: 1,
            rolls: { mones: 6, pril: 2 },
            activeRoller: 'pril',
            pendingRoll: null,
            isAnimatingRoll: false,
            isTie: false,
            winnerId: 'mones',
          },
          activeActionId: null,
          lastDiceRoll: null,
          lastLandedTileIndex: 3,
          pendingMovement: null,
          pendingChoice: null,
          lastTileOutcome: null,
          turnFlags: {
            turnNumber: 3,
            startIncomeApplied: true,
            startPassBonusApplied: false,
            tileResolved: false,
          },
          decks: {
            chanceDrawPile: [],
            chanceDiscardPile: [],
            rewardDrawPile: [],
            rewardDiscardPile: [],
          },
          endlessFinishRequestedBy: null,
          winnerId: null,
          history: [],
        },
      };
      window.localStorage.setItem('pati_carsisi_save_v1', JSON.stringify(legacySave));
    });

    // Simulate one missing image to verify graceful SVG fallback without breaking gameplay
    await page.route('**/assets/items/sans-tilsimi.webp', (route) => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('menu-continue-game')).toBeEnabled();
    await page.getByTestId('menu-continue-game').click();
    await expect(page.getByTestId('game-screen')).toBeVisible();
    await expect(page.getByTestId('round-counter').filter({ visible: true }).first()).toContainText(
      'Raund 2 / 12',
    );
    await expect(
      page.getByTestId('active-player-cash').filter({ visible: true }).first(),
    ).toContainText('55 PP');

    // Fallback element rendered in inventory slot 1 while game runs smoothly under reduced motion
    await expect(
      page.getByTestId('inventory-bar').filter({ visible: true }).first().getByTestId('asset-fallback'),
    ).toBeVisible();

    await page.getByTestId('roll-dice-btn').filter({ visible: true }).first().click();
    const keepRoll = page.getByTestId('dice-keep-roll-btn');
    const revealCard = page.getByTestId('reveal-card-btn');
    const confirmOutcome = page.getByTestId('confirm-tile-outcome');
    const restCash = page.getByTestId('rest-choice-cash');
    await expect(keepRoll.or(revealCard).or(confirmOutcome).or(restCash)).toBeVisible({ timeout: 5_000 });
    if (await keepRoll.isVisible().catch(() => false)) {
      await keepRoll.click();
    }
    await expect(revealCard.or(confirmOutcome).or(restCash)).toBeVisible({ timeout: 5_000 });
  });
});
