import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  ensureShopOffersForTurn,
  getScoreBreakdown,
} from '@/game-engine';
import { planGameAudioForAction } from '@/lib/audio/game-audio-events';
import { resolveMusicScene } from '@/lib/audio/music-scene';
import type { GameAction, GameSetupConfig, GameState, InventoryItemInstance } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'pati-butik' },
  },
};

function makeState(overrides: Partial<GameState> = {}): GameState {
  const base = createInitialGameState(TEST_CONFIG);
  return {
    ...base,
    phase: 'PRE_ROLL',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
    },
    ...overrides,
  };
}

function makeItem(
  instanceId: string,
  itemId: InventoryItemInstance['itemId'],
  acquiredAtTurnNumber = 0,
): InventoryItemInstance {
  return {
    instanceId,
    itemId,
    acquiredAtRound: 1,
    acquiredAtTurnNumber,
    acquiredSource: 'REWARD',
  };
}

function runAndPlan(state: GameState, action: GameAction, rngRolls: number[] = [3]) {
  const result = dispatchGameAction(state, action, createSequenceRng(rngRolls));
  const plan = planGameAudioForAction(state, action, result);
  return { result, plan };
}

describe('Phase 6E.4 game audio event mapping', () => {
  it('maps starting roll lifecycle, game start, turn roll, and movement outcomes accurately', () => {
    const initial = createInitialGameState(TEST_CONFIG);

    const roll1 = runAndPlan(initial, { type: 'ROLL_STARTING_DICE', actorId: 'mones' }, [5]);
    expect(roll1.result.ok).toBe(true);
    expect(roll1.plan.cues.map((c) => c.id)).toEqual(['dice-roll']);
    if (!roll1.result.ok) return;

    const land1 = runAndPlan(roll1.result.state, {
      type: 'COMPLETE_STARTING_ROLL_ANIMATION',
      actorId: 'mones',
      actionId: roll1.result.state.activeActionId!,
    });
    expect(land1.plan.cues.map((c) => c.id)).toEqual(['dice-land']);
    if (!land1.result.ok) return;

    const roll2 = runAndPlan(land1.result.state, { type: 'ROLL_STARTING_DICE', actorId: 'pril' }, [2]);
    if (!roll2.result.ok) return;
    const land2 = runAndPlan(roll2.result.state, {
      type: 'COMPLETE_STARTING_ROLL_ANIMATION',
      actorId: 'pril',
      actionId: roll2.result.state.activeActionId!,
    });
    if (!land2.result.ok) return;

    const confirmStart = runAndPlan(land2.result.state, { type: 'CONFIRM_STARTING_WINNER' });
    expect(confirmStart.plan.cancelPendingSfx).toBe(true);
    expect(confirmStart.plan.cues.map((c) => c.id)).toEqual(['game-start']);
    if (!confirmStart.result.ok) return;

    const handoverAccept = runAndPlan(confirmStart.result.state, {
      type: 'ACCEPT_HANDOVER',
      actorId: 'mones',
    });
    expect(handoverAccept.plan.cues.map((c) => c.id)).toEqual(['ui-confirm']);
    if (!handoverAccept.result.ok) return;

    // Automatic turn start income remains silent to prevent overlap & fatigue.
    const turnStart = runAndPlan(handoverAccept.result.state, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(turnStart.plan.cues).toEqual([]);
  });

  it('maps board tiles (flower festival, night market, start pass, income, reputation, neutral)', () => {
    const moveTo = (from: number, diceValue: number) => {
      const base = makeState();
      const s0: GameState = {
        ...base,
        players: {
          ...base.players,
          mones: { ...base.players.mones, position: from },
        },
      };
      const rolled = dispatchGameAction(
        s0,
        { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
        createSequenceRng([diceValue]),
      );
      if (!rolled.ok) throw new Error('roll failed');
      const landed = dispatchGameAction(rolled.state, {
        type: 'COMPLETE_ROLL_ANIMATION',
        actorId: 'mones',
        turnNumber: 1,
        actionId: rolled.state.activeActionId!,
      });
      if (!landed.ok) throw new Error('land failed');
      const moving = dispatchGameAction(landed.state, {
        type: 'BEGIN_MOVEMENT',
        actorId: 'mones',
        turnNumber: 1,
      });
      if (!moving.ok) throw new Error('move failed');
      return runAndPlan(moving.state, {
        type: 'COMPLETE_MOVEMENT',
        actorId: 'mones',
        turnNumber: 1,
        actionId: moving.state.activeActionId!,
      });
    };

    // Tile 9: Çiçek Festivali
    expect(moveTo(6, 3).plan.cues.map((c) => c.id)).toEqual(['flower-festival']);
    // Tile 23: Gece Pazarı
    expect(moveTo(20, 3).plan.cues.map((c) => c.id)).toEqual(['night-market']);
    // Pass Start tile (26 + 3 -> tile 1)
    expect(moveTo(26, 3).plan.cues.map((c) => c.id)).toEqual(['start-tile-pass']);
    // Tile 1: Gelir (cash)
    expect(moveTo(0, 1).plan.cues.map((c) => c.id)).toEqual(['coin-gain']);
    // Tile 14: Mola (neutral arrival -> AWAITING_CHOICE)
    expect(moveTo(12, 2).plan.cues.map((c) => c.id)).toEqual(['token-arrive']);
    // Tile 2: Şans & Tile 5: Hediye -> identical neutral card-draw
    expect(moveTo(0, 2).plan.cues.map((c) => c.id)).toEqual(['card-draw']);
    expect(moveTo(3, 2).plan.cues.map((c) => c.id)).toEqual(['card-draw']);
  });

  it('never emits success audio on failed actions and keeps system/stale errors silent', () => {
    const shopping = ensureShopOffersForTurn(
      makeState({
        phase: 'SHOPPING',
        players: {
          ...makeState().players,
          mones: { ...makeState().players.mones, cash: 0 },
        },
      }),
      createSequenceRng([1, 2, 3]),
    );
    const offerId = shopping.shop.offers[0]!.offerId;

    const brokeBuy = runAndPlan(shopping, {
      type: 'BUY_SHOP_ITEM',
      gameId: shopping.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId,
    });
    expect(brokeBuy.result.ok).toBe(false);
    expect(brokeBuy.plan.cues.map((c) => c.id)).toEqual(['ui-error']);

    // Stale/duplicate automated actions must stay completely silent (no ui-error under Strict Mode).
    const staleTurnStart = runAndPlan(shopping, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(staleTurnStart.result.ok).toBe(false);
    expect(staleTurnStart.plan.cues).toEqual([]);

    const staleMove = runAndPlan(shopping, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: 'stale-id',
    });
    expect(staleMove.result.ok).toBe(false);
    expect(staleMove.plan.cues).toEqual([]);
  });

  it('protects pass-and-play privacy for defense items, secret cards, full inventory, coupons, and private items', () => {
    // 1. Expense tile: player WITHOUT defense vs player WITH defense MUST emit identical audio on landing
    const landOnExpense = (withDefense: boolean) => {
      const base = makeState();
      const inv: (InventoryItemInstance | null)[] = withDefense
        ? [makeItem('def-1', 'tamir-cantasi', 0), null, null, null]
        : [null, null, null, null];
      const s0: GameState = {
        ...base,
        players: {
          ...base.players,
          mones: { ...base.players.mones, position: 1, cash: 40, inventory: inv },
        },
      };
      // Tile 4 is EXPENSE (Fatura -6 PP)
      const r1 = dispatchGameAction(s0, { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 }, createSequenceRng([3]));
      if (!r1.ok) throw new Error();
      const r2 = dispatchGameAction(r1.state, { type: 'COMPLETE_ROLL_ANIMATION', actorId: 'mones', turnNumber: 1, actionId: r1.state.activeActionId! });
      if (!r2.ok) throw new Error();
      const r3 = dispatchGameAction(r2.state, { type: 'BEGIN_MOVEMENT', actorId: 'mones', turnNumber: 1 });
      if (!r3.ok) throw new Error();
      return runAndPlan(r3.state, { type: 'COMPLETE_MOVEMENT', actorId: 'mones', turnNumber: 1, actionId: r3.state.activeActionId! });
    };

    const noDefLand = landOnExpense(false);
    const withDefLand = landOnExpense(true);
    expect(noDefLand.result.ok && noDefLand.result.state.phase).toBe('RESOLVING_TILE');
    expect(withDefLand.result.ok && withDefLand.result.state.phase).toBe('AWAITING_EXPENSE_RESPONSE');
    expect(noDefLand.plan.cues.map((c) => c.id)).toEqual(['coin-spend']);
    expect(withDefLand.plan.cues.map((c) => c.id)).toEqual(['coin-spend']);

    // Declining defense vs confirming already-charged expense tile -> identical ui-confirm
    if (!noDefLand.result.ok || !withDefLand.result.ok) return;
    const confirmExpenseTile = runAndPlan(noDefLand.result.state, {
      type: 'CONFIRM_TILE_OUTCOME',
      actorId: 'mones',
      turnNumber: 1,
    });
    const declineDefense = runAndPlan(withDefLand.result.state, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: null,
    });
    expect(confirmExpenseTile.plan.cues.map((c) => c.id)).toEqual(['ui-confirm']);
    expect(declineDefense.plan.cues.map((c) => c.id)).toEqual(['ui-confirm']);

    // Public defense usage emits item-use
    const useDefense = runAndPlan(withDefLand.result.state, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 1,
      defenseItemInstanceId: 'def-1',
    });
    expect(useDefense.result.ok).toBe(true);
    expect(useDefense.plan.cues.map((c) => c.id)).toEqual(['item-use']);

    // 2. Secret-item reward card: empty inventory vs 4/4 full inventory MUST emit identical neutral ui-confirm
    const confirmSecretRewardCard = (fullInventory: boolean) => {
      const base = makeState({ phase: 'CARD_REVEAL' });
      const inv: (InventoryItemInstance | null)[] = fullInventory
        ? [
            makeItem('i1', 'sans-tilsimi'),
            makeItem('i2', 'sans-tilsimi'),
            makeItem('i3', 'sans-tilsimi'),
            makeItem('i4', 'sans-tilsimi'),
          ]
        : [null, null, null, null];
      const state: GameState = {
        ...base,
        players: {
          ...base.players,
          mones: { ...base.players.mones, inventory: inv },
        },
        pendingCard: {
          cardId: 'R06', // hidesSecretItemInPublicLog: true
          deckType: 'REWARD',
          gameId: base.gameId,
          actorId: 'mones',
          turnNumber: 1,
          resolutionId: 'card-t1-R06',
          revealState: 'REVEALED',
          selectedOptionId: null,
          pendingReward: null,
          appliedEffects: [],
          applied: false,
          continuationPhase: 'SHOPPING',
        },
      };
      return runAndPlan(state, {
        type: 'CONFIRM_CARD',
        gameId: state.gameId,
        actorId: 'mones',
        turnNumber: 1,
        resolutionId: 'card-t1-R06',
      });
    };

    const secretEmpty = confirmSecretRewardCard(false);
    const secretFull = confirmSecretRewardCard(true);
    expect(secretEmpty.result.ok && secretEmpty.result.state.phase).toBe('SHOPPING');
    expect(secretFull.result.ok && secretFull.result.state.phase).toBe('AWAITING_REWARD_INVENTORY');
    expect(secretEmpty.plan.cues.map((c) => c.id)).toEqual(['ui-confirm']);
    expect(secretFull.plan.cues.map((c) => c.id)).toEqual(['ui-confirm']);

    // 3. Private items (hediye-paketi, takas-fisi) MUST stay silent
    const privateItemState = makeState({
      phase: 'SHOPPING',
      players: {
        ...makeState().players,
        mones: {
          ...makeState().players.mones,
          inventory: [
            makeItem('gift-1', 'hediye-paketi'),
            makeItem('swap-1', 'takas-fisi'),
            makeItem('other-1', 'sans-tilsimi'),
            null,
          ],
        },
      },
    });
    const useGift = runAndPlan(privateItemState, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'gift-1',
    });
    expect(useGift.result.ok).toBe(true);
    expect(useGift.plan.cues).toEqual([]);

    const useSwap = runAndPlan(privateItemState, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'swap-1',
      choice: { targetInstanceId: 'other-1' },
    });
    expect(useSwap.result.ok).toBe(true);
    expect(useSwap.plan.cues).toEqual([]);

    // 4. Private Pazar Kuponu shop purchase sounds identical to regular coin-spend
    const baseShop = ensureShopOffersForTurn(
      makeState({
        phase: 'SHOPPING',
        activePlayerId: 'pril',
        players: {
          ...makeState().players,
          pril: {
            ...makeState().players.pril,
            cash: 50,
            inventory: [makeItem('coupon-1', 'pazar-kuponu', 0), null, null, null],
          },
        },
      }),
      createSequenceRng([1, 2, 3]),
    );
    const shopOfferId = baseShop.shop.offers[0]!.offerId;
    const regularBuy = runAndPlan(baseShop, {
      type: 'BUY_SHOP_ITEM',
      gameId: baseShop.gameId,
      actorId: 'pril',
      turnNumber: 1,
      offerId: shopOfferId,
    });
    const couponBuy = runAndPlan(baseShop, {
      type: 'BUY_SHOP_ITEM',
      gameId: baseShop.gameId,
      actorId: 'pril',
      turnNumber: 1,
      offerId: shopOfferId,
      couponInstanceId: 'coupon-1',
    });
    const abilityBuy = runAndPlan(baseShop, {
      type: 'BUY_SHOP_ITEM',
      gameId: baseShop.gameId,
      actorId: 'pril',
      turnNumber: 1,
      offerId: shopOfferId,
      useBusinessAbility: true,
    });
    expect(regularBuy.plan.cues.map((c) => c.id)).toEqual(['coin-spend']);
    expect(couponBuy.plan.cues.map((c) => c.id)).toEqual(['coin-spend']);
    expect(abilityBuy.plan.cues.map((c) => c.id)).toEqual(['discount-applied']);
  });

  it('maps resource ability, upgrade purchase, level-up dominance, round support, handover, and game over', () => {
    // Resource signature ability (Pati Kafe)
    const shopState = ensureShopOffersForTurn(
      makeState({
        phase: 'SHOPPING',
        players: {
          ...makeState().players,
          mones: { ...makeState().players.mones, cash: 100 },
        },
      }),
      createSequenceRng([1, 2, 3]),
    );
    const abilityRes = runAndPlan(shopState, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: shopState.gameId,
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(abilityRes.result.ok).toBe(true);
    expect(abilityRes.plan.cues.map((c) => c.id)).toEqual(['ability-activate']);

    // Upgrade purchase without level up -> upgrade-purchase
    const upgradeOfferId = shopState.shop.upgradeOffers[0]!.offerId;
    const buyUpgrade = runAndPlan(shopState, {
      type: 'BUY_UPGRADE',
      gameId: shopState.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: upgradeOfferId,
    });
    expect(buyUpgrade.result.ok).toBe(true);
    expect(buyUpgrade.plan.cues.map((c) => c.id)).toEqual(['upgrade-purchase']);

    // Upgrade purchase triggering Level 1 -> Level 2 (3rd upgrade) -> dominant level-up
    const preLevelUp = ensureShopOffersForTurn(
      makeState({
        phase: 'SHOPPING',
        players: {
          ...makeState().players,
          mones: {
            ...makeState().players.mones,
            cash: 100,
            business: {
              ...makeState().players.mones.business,
              purchasedUpgrades: [
                { upgradeId: 'U01', paidPrice: 12, acquiredTurnNumber: 1, acquiredPersonalTurn: 1, lastTriggeredPersonalTurn: 1 },
                { upgradeId: 'U02', paidPrice: 12, acquiredTurnNumber: 1, acquiredPersonalTurn: 1, lastTriggeredPersonalTurn: 1 },
              ],
            },
          },
        },
      }),
      createSequenceRng([1, 2, 3]),
    );
    const levelUpOffer = preLevelUp.shop.upgradeOffers[0]!.offerId;
    const buyLevelUp = runAndPlan(preLevelUp, {
      type: 'BUY_UPGRADE',
      gameId: preLevelUp.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: levelUpOffer,
    });
    expect(buyLevelUp.result.ok).toBe(true);
    expect(buyLevelUp.plan.cues.map((c) => c.id)).toEqual(['level-up']);

    // Normal turn handover cancels pending SFX and emits turn-handover
    const handover = runAndPlan(shopState, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(handover.plan.cancelPendingSfx).toBe(true);
    expect(handover.plan.cues.map((c) => c.id)).toEqual(['turn-handover']);

    // Round support on new round with >= 25 score gap -> round-support
    const supportState = makeState({
      phase: 'SHOPPING',
      round: 1,
      turnIndexInRound: 1,
      activePlayerId: 'pril',
      players: {
        ...makeState().players,
        mones: { ...makeState().players.mones, cash: 80 },
        pril: { ...makeState().players.pril, cash: 20 },
      },
    });
    const roundSupportEnd = runAndPlan(supportState, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: 1,
    });
    expect(roundSupportEnd.plan.cancelPendingSfx).toBe(true);
    expect(roundSupportEnd.plan.cues.map((c) => c.id)).toEqual(['round-support']);

    // Game Over victory vs draw
    const victoryState = makeState({
      phase: 'SHOPPING',
      round: 12,
      maxRounds: 12,
      turnIndexInRound: 1,
      activePlayerId: 'pril',
      players: {
        ...makeState().players,
        mones: { ...makeState().players.mones, cash: 90 },
        pril: { ...makeState().players.pril, cash: 40 },
      },
    });
    const victoryEnd = runAndPlan(victoryState, { type: 'END_TURN', actorId: 'pril', turnNumber: 1 });
    expect(victoryEnd.plan.cancelPendingSfx).toBe(true);
    expect(victoryEnd.plan.cues.map((c) => c.id)).toEqual(['game-victory']);

    const drawState = makeState({
      phase: 'SHOPPING',
      round: 12,
      maxRounds: 12,
      turnIndexInRound: 1,
      activePlayerId: 'pril',
      players: {
        ...makeState().players,
        mones: { ...makeState().players.mones, cash: 50, reputation: 2 },
        pril: { ...makeState().players.pril, cash: 50, reputation: 2 },
      },
    });
    const drawEnd = runAndPlan(drawState, { type: 'END_TURN', actorId: 'pril', turnNumber: 1 });
    expect(drawEnd.plan.cancelPendingSfx).toBe(true);
    expect(drawEnd.plan.cues.map((c) => c.id)).toEqual(['game-draw']);
  });

  it('resolves active music scenes (m01, m02, m06) and never auto-selects passive themes', () => {
    expect(resolveMusicScene('menu', null)).toEqual({ sceneKey: 'menu', trackId: 'm01', loop: true });
    expect(resolveMusicScene('setup', null)).toEqual({ sceneKey: 'menu', trackId: 'm01', loop: true });
    expect(resolveMusicScene('playing', { phase: 'STARTING_ROLL' })).toEqual({ sceneKey: 'menu', trackId: 'm01', loop: true });
    expect(resolveMusicScene('playing', { phase: 'TURN_HANDOVER' })).toEqual({ sceneKey: 'gameplay', trackId: 'm02', loop: true });
    expect(resolveMusicScene('playing', { phase: 'SHOPPING' })).toEqual({ sceneKey: 'gameplay', trackId: 'm02', loop: true });
    expect(resolveMusicScene('playing', { phase: 'CARD_REVEAL' })).toEqual({ sceneKey: 'gameplay', trackId: 'm02', loop: true });
    expect(resolveMusicScene('playing', { phase: 'GAME_OVER' })).toEqual({ sceneKey: 'game-over', trackId: 'm06', loop: false });
  });

  it('produces identical game state and economy whether audio planning runs or not (RNG determinism)', () => {
    const runSequence = (withAudioPlanning: boolean) => {
      const rng = createSequenceRng([5, 2, 4, 3, 1, 6, 2, 5]);
      let state = createInitialGameState(TEST_CONFIG, rng, { gameId: 'det-audio-match' });
      const step = (action: GameAction) => {
        const res = dispatchGameAction(state, action, rng);
        if (withAudioPlanning) {
          planGameAudioForAction(state, action, res);
        }
        if (!res.ok) throw new Error(`Action ${action.type} failed: ${res.reason}`);
        state = res.state;
      };

      step({ type: 'ROLL_STARTING_DICE', actorId: 'mones' });
      step({ type: 'COMPLETE_STARTING_ROLL_ANIMATION', actorId: 'mones', actionId: state.activeActionId! });
      step({ type: 'ROLL_STARTING_DICE', actorId: 'pril' });
      step({ type: 'COMPLETE_STARTING_ROLL_ANIMATION', actorId: 'pril', actionId: state.activeActionId! });
      step({ type: 'CONFIRM_STARTING_WINNER' });
      step({ type: 'ACCEPT_HANDOVER', actorId: 'mones' });
      step({ type: 'APPLY_TURN_START', actorId: 'mones', turnNumber: 1 });
      step({ type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 });
      step({ type: 'COMPLETE_ROLL_ANIMATION', actorId: 'mones', turnNumber: 1, actionId: state.activeActionId! });
      step({ type: 'BEGIN_MOVEMENT', actorId: 'mones', turnNumber: 1 });
      step({ type: 'COMPLETE_MOVEMENT', actorId: 'mones', turnNumber: 1, actionId: state.activeActionId! });
      return state;
    };

    const withAudio = runSequence(true);
    const withoutAudio = runSequence(false);

    expect(withAudio).toEqual(withoutAudio);
    expect(getScoreBreakdown(withAudio.players.mones)).toEqual(getScoreBreakdown(withoutAudio.players.mones));
    expect(getScoreBreakdown(withAudio.players.pril)).toEqual(getScoreBreakdown(withoutAudio.players.pril));
  });
});
