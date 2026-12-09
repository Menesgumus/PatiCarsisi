import { describe, expect, it } from 'vitest';
import { GIFT_PACKAGE_POOL, ITEM_CATALOG } from '@/game-data/items';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  calculatePlayerScore,
  calculateUpgradePrice,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  type RngProvider,
} from '@/game-engine';
import type { GameModeId, GameSetupConfig, GameState } from '@/types';

const CONFIG_BASE: Omit<GameSetupConfig, 'mode'> = {
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    rollDie: () => Math.floor(next() * 6) + 1,
    pickIndex: (len) => Math.floor(next() * len),
  };
}

function playSingleSimulatedTurn(
  state: GameState,
  rng: RngProvider,
  strategy: { monesBuysUpgrades: boolean; prilBuysUpgrades: boolean },
): {
  nextState: GameState;
  expenseReducedByBusiness: boolean;
} {
  let s = state;
  let expenseReducedByBusiness = false;
  const actor = s.activePlayerId;

  if (s.phase === 'TURN_HANDOVER') {
    const r = dispatchGameAction(s, { type: 'ACCEPT_HANDOVER', actorId: actor }, rng);
    if (r.ok) s = r.state;
  }
  if (s.phase === 'TURN_START') {
    const r = dispatchGameAction(
      s,
      { type: 'APPLY_TURN_START', actorId: actor, turnNumber: s.turnFlags.turnNumber },
      rng,
    );
    if (r.ok) s = r.state;
  }
  if (s.phase === 'PRE_ROLL') {
    const r = dispatchGameAction(
      s,
      { type: 'ROLL_DICE', actorId: actor, turnNumber: s.turnFlags.turnNumber },
      rng,
    );
    if (r.ok) {
      s = r.state;
      const c = dispatchGameAction(
        s,
        {
          type: 'COMPLETE_ROLL_ANIMATION',
          gameId: s.gameId,
          actorId: actor,
          turnNumber: s.turnFlags.turnNumber,
          actionId: s.activeActionId!,
        },
        rng,
      );
      if (c.ok) s = c.state;
    }
  }
  if (s.phase === 'POST_ROLL') {
    const r = dispatchGameAction(
      s,
      { type: 'BEGIN_MOVEMENT', actorId: actor, turnNumber: s.turnFlags.turnNumber },
      rng,
    );
    if (r.ok) {
      s = r.state;
      const c = dispatchGameAction(
        s,
        {
          type: 'COMPLETE_MOVEMENT',
          gameId: s.gameId,
          actorId: actor,
          turnNumber: s.turnFlags.turnNumber,
          actionId: s.activeActionId!,
        },
        rng,
      );
      if (c.ok) s = c.state;
    }
  }

  // Handle pending card / expense / choice / reward until SHOPPING
  let guard = 0;
  while (s.phase !== 'SHOPPING' && s.phase !== 'GAME_OVER' && guard < 12) {
    guard += 1;
    if (s.phase === 'CARD_REVEAL' && s.pendingCard) {
      if (s.pendingCard.revealState === 'FACE_DOWN') {
        const rev = dispatchGameAction(
          s,
          {
            type: 'REVEAL_CARD',
            gameId: s.gameId,
            actorId: actor,
            turnNumber: s.turnFlags.turnNumber,
            resolutionId: s.pendingCard.resolutionId,
          },
          rng,
        );
        if (rev.ok) s = rev.state;
      } else {
        const card = ALL_CARDS_BY_ID[s.pendingCard.cardId];
        const variant = getResolvedCardVariant(card, {
          upgradesEnabled: !s.pendingCard.usesLegacyPhase3Variant,
        });
        if (variant.choices.length > 0) {
          const validChoice =
            variant.choices.find(
              (c) =>
                !c.requiresMinReputation ||
                s.players[actor].reputation >= c.requiresMinReputation,
            ) ?? variant.choices[0]!;
          const sub = dispatchGameAction(
            s,
            {
              type: 'SUBMIT_CARD_CHOICE',
              gameId: s.gameId,
              actorId: actor,
              turnNumber: s.turnFlags.turnNumber,
              resolutionId: s.pendingCard.resolutionId,
              optionId: validChoice.id,
            },
            rng,
          );
          if (sub.ok) s = sub.state;
        } else {
          const conf = dispatchGameAction(
            s,
            {
              type: 'CONFIRM_CARD',
              gameId: s.gameId,
              actorId: actor,
              turnNumber: s.turnFlags.turnNumber,
              resolutionId: s.pendingCard.resolutionId,
            },
            rng,
          );
          if (conf.ok) s = conf.state;
        }
      }
    } else if (s.phase === 'AWAITING_REWARD_INVENTORY' && s.pendingCard) {
      const slot = s.players[actor].inventory[3]?.instanceId ?? null;
      const r = dispatchGameAction(
        s,
        {
          type: 'RESOLVE_REWARD_INVENTORY',
          gameId: s.gameId,
          actorId: actor,
          turnNumber: s.turnFlags.turnNumber,
          resolutionId: s.pendingCard.resolutionId,
          replaceInstanceId: slot,
        },
        rng,
      );
      if (r.ok) s = r.state;
    } else if (s.phase === 'AWAITING_EXPENSE_RESPONSE') {
      const r = dispatchGameAction(
        s,
        {
          type: 'RESOLVE_EXPENSE',
          actorId: actor,
          turnNumber: s.turnFlags.turnNumber,
          defenseItemInstanceId: null,
        },
        rng,
      );
      if (r.ok) s = r.state;
    } else if (s.phase === 'AWAITING_CHOICE') {
      const r = dispatchGameAction(
        s,
        {
          type: 'SUBMIT_CHOICE',
          actorId: actor,
          turnNumber: s.turnFlags.turnNumber,
          optionId: 'cash',
        },
        rng,
      );
      if (r.ok) s = r.state;
    } else if (s.phase === 'RESOLVING_TILE') {
      if (
        s.lastTileOutcome?.tileType === 'EXPENSE' &&
        s.lastTileOutcome.summary.includes('kalıcı indirim')
      ) {
        expenseReducedByBusiness = true;
      }
      const r = dispatchGameAction(
        s,
        {
          type: 'CONFIRM_TILE_OUTCOME',
          actorId: actor,
          turnNumber: s.turnFlags.turnNumber,
        },
        rng,
      );
      if (r.ok) s = r.state;
    }
  }

  // Buy affordable upgrade if player strategy calls for investment
  if (s.phase === 'SHOPPING') {
    const shouldInvest =
      actor === 'mones' ? strategy.monesBuysUpgrades : strategy.prilBuysUpgrades;
    if (shouldInvest && s.shop.purchasesUsedThisTurn < s.shop.maxPurchasesPerTurn) {
      const affordable = s.shop.upgradeOffers.find((offer) => {
        if (offer.purchased) return false;
        const price = calculateUpgradePrice(
          UPGRADES_BY_ID[offer.upgradeId].basePrice,
          s.turnModifiers.investmentUpgradeDiscount,
          s.turnModifiers.upgradeDiscount,
          false,
        ).finalPrice;
        return s.players[actor].cash >= price;
      });
      if (affordable) {
        const bought = dispatchGameAction(
          s,
          {
            type: 'BUY_UPGRADE',
            gameId: s.gameId,
            actorId: actor,
            turnNumber: s.turnFlags.turnNumber,
            offerId: affordable.offerId,
          },
          rng,
        );
        if (bought.ok) s = bought.state;
      }
    }

    const end = dispatchGameAction(
      s,
      { type: 'END_TURN', actorId: actor, turnNumber: s.turnFlags.turnNumber },
      rng,
    );
    if (end.ok) s = end.state;
  }

  return { nextState: s, expenseReducedByBusiness };
}

function runSimulation(mode: GameModeId, seed: number, maxTurns: number) {
  const rng = createSeededRng(seed);
  let state = createInitialGameState({ ...CONFIG_BASE, mode }, rng, {
    gameId: `sim-${mode}-${seed}`,
  });

  // Quick starting roll
  const r1 = dispatchGameAction(state, { type: 'ROLL_STARTING_DICE', actorId: state.startingRoll.activeRoller }, createSequenceRng([5]));
  if (r1.ok) {
    const c1 = dispatchGameAction(r1.state, { type: 'COMPLETE_STARTING_ROLL_ANIMATION', actorId: r1.state.startingRoll.activeRoller, actionId: r1.state.activeActionId! });
    if (c1.ok) state = c1.state;
  }
  const r2 = dispatchGameAction(state, { type: 'ROLL_STARTING_DICE', actorId: state.startingRoll.activeRoller }, createSequenceRng([2]));
  if (r2.ok) {
    const c2 = dispatchGameAction(r2.state, { type: 'COMPLETE_STARTING_ROLL_ANIMATION', actorId: r2.state.startingRoll.activeRoller, actionId: r2.state.activeActionId! });
    if (c2.ok) state = c2.state;
  }
  const cw = dispatchGameAction(state, { type: 'CONFIRM_STARTING_WINNER' });
  if (cw.ok) state = cw.state;

  let turns = 0;
  let expenseReductionHits = 0;
  while (state.phase !== 'GAME_OVER' && turns < maxTurns) {
    const step = playSingleSimulatedTurn(state, rng, {
      monesBuysUpgrades: false, // Cash hoarder
      prilBuysUpgrades: true, // Investor
    });
    state = step.nextState;
    if (step.expenseReducedByBusiness) expenseReductionHits += 1;
    turns += 1;
  }

  return {
    state,
    turns,
    expenseReductionHits,
    hoarderScore: calculatePlayerScore(state.players.mones),
    investorScore: calculatePlayerScore(state.players.pril),
    investorUpgrades: state.players.pril.business.purchasedUpgrades.length,
  };
}

describe('Phase 4 Active Cards, 20 Items & Deterministic Strategy Simulations', () => {
  it('activates all 20 items and includes İndirim Kuponu back in GIFT_PACKAGE_POOL', () => {
    expect(ITEM_CATALOG.every((i) => i.availability === 'ACTIVE')).toBe(true);
    expect(GIFT_PACKAGE_POOL).toContain('indirim-kuponu');
  });

  it('resolves S14, S27, R07, and R12 with their original Phase 4 effects', () => {
    const base = createInitialGameState({ ...CONFIG_BASE, mode: 'classic' });
    for (const [cardId, deckType] of [
      ['S14', 'CHANCE'],
      ['S27', 'CHANCE'],
      ['R07', 'REWARD'],
      ['R12', 'REWARD'],
    ] as const) {
      const pending: GameState = {
        ...base,
        phase: 'CARD_REVEAL',
        firstPlayerId: 'mones',
        activePlayerId: 'mones',
        turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true },
        pendingCard: {
          cardId,
          deckType,
          gameId: base.gameId,
          actorId: 'mones',
          turnNumber: 1,
          resolutionId: `res-${cardId}`,
          revealState: 'REVEALED',
          selectedOptionId: null,
          pendingReward: null,
          appliedEffects: [],
          applied: false,
          continuationPhase: 'SHOPPING',
        },
        players: {
          ...base.players,
          mones: { ...base.players.mones, inventory: [null, null, null, null] },
        },
      };

      if (cardId === 'S27') {
        const res = dispatchGameAction(pending, {
          type: 'SUBMIT_CARD_CHOICE',
          gameId: base.gameId,
          actorId: 'mones',
          turnNumber: 1,
          resolutionId: `res-${cardId}`,
          optionId: 'upgrade_discount',
        });
        expect(res.ok).toBe(true);
        if (res.ok) expect(res.state.turnModifiers.upgradeDiscount).toBe(6);
      } else if (cardId === 'R07') {
        const res = dispatchGameAction(pending, {
          type: 'CONFIRM_CARD',
          gameId: base.gameId,
          actorId: 'mones',
          turnNumber: 1,
          resolutionId: `res-${cardId}`,
        });
        expect(res.ok).toBe(true);
        if (res.ok) {
          expect(res.state.players.mones.inventory[0]?.itemId).toBe('indirim-kuponu');
        }
      } else {
        const res = dispatchGameAction(pending, {
          type: 'CONFIRM_CARD',
          gameId: base.gameId,
          actorId: 'mones',
          turnNumber: 1,
          resolutionId: `res-${cardId}`,
        });
        expect(res.ok).toBe(true);
        if (res.ok) expect(res.state.turnModifiers.upgradeDiscount).toBe(5);
      }
    }
  });

  it('runs deterministic full-game simulations for 12, 24, 36, and endless 24/24 completion without errors', () => {
    const quickSim = runSimulation('quick', 101, 24);
    expect(quickSim.state.phase).toBe('GAME_OVER');
    expect(quickSim.state.round).toBe(12);

    const classicSim = runSimulation('classic', 202, 48);
    expect(classicSim.state.phase).toBe('GAME_OVER');
    expect(classicSim.state.round).toBe(24);
    expect(classicSim.investorUpgrades).toBeGreaterThan(0);

    const grandSim = runSimulation('grand', 303, 72);
    expect(grandSim.state.phase).toBe('GAME_OVER');
    expect(grandSim.state.round).toBe(36);
    expect(grandSim.investorUpgrades).toBeGreaterThanOrEqual(8);

    // Endless mode continues past round 36 until investor reaches all 24/24 upgrades without stopping
    const endlessSim = runSimulation('endless', 404, 160);
    expect(endlessSim.state.phase).not.toBe('GAME_OVER');
    expect(endlessSim.investorUpgrades).toBe(24);
    expect(endlessSim.state.players.pril.business.level).toBe(5);

    // Multi-seed telemetry across 12 / 24 / 36 / endless for Phase 7 balancing baseline
    const seeds = [101, 202, 303, 404, 505];
    for (const [mode, maxTurns] of [
      ['quick', 24],
      ['classic', 48],
      ['grand', 72],
      ['endless', 160],
    ] as const) {
      const runs = seeds.map((seed) => runSimulation(mode, seed, maxTurns));
      const avgHoarder =
        runs.reduce((sum, r) => sum + r.hoarderScore, 0) / runs.length;
      const avgInvestor =
        runs.reduce((sum, r) => sum + r.investorScore, 0) / runs.length;
      const avgUpgrades =
        runs.reduce((sum, r) => sum + r.investorUpgrades, 0) / runs.length;
      const avgExpHits =
        runs.reduce((sum, r) => sum + r.expenseReductionHits, 0) / runs.length;
      console.info(
        `[SIM-${mode}] avgHoarder=${avgHoarder.toFixed(1)} avgInvestor=${avgInvestor.toFixed(1)} avgUpgrades=${avgUpgrades.toFixed(1)} avgExpenseReductionHits=${avgExpHits.toFixed(1)}`,
      );
    }
  });
});
