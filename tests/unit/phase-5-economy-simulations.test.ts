import { describe, expect, it } from 'vitest';
import { BUSINESSES } from '@/game-data/businesses';
import { ITEMS_BY_ID } from '@/game-data/items';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  calculateShopItemPrice,
  calculateUpgradePrice,
  canUseDiscountAbilityForStore,
  computeBusinessPassives,
  createInitialGameState,
  dispatchGameAction,
  evaluateItemUsability,
  getCardChoiceAvailability,
  getPlayerBusinessAbility,
  getScoreBreakdown,
  type RngProvider,
} from '@/game-engine';
import type {
  BusinessId,
  GameModeId,
  GameSetupConfig,
  GameState,
  PlayerId,
  UpgradeCategory,
} from '@/types';

type BotStrategy =
  | 'cash_hoarder'
  | 'early_investor'
  | 'income_focused'
  | 'reputation_focused'
  | 'item_heavy'
  | 'balanced';

const STRATEGIES: BotStrategy[] = [
  'cash_hoarder',
  'early_investor',
  'income_focused',
  'reputation_focused',
  'item_heavy',
  'balanced',
];

const BUSINESS_IDS: BusinessId[] = BUSINESSES.map((b) => b.id);

function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0;
  const nextUint = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state;
  };
  return {
    rollDie: () => (nextUint() % 6) + 1,
    pickIndex: (length: number) => (length <= 1 ? 0 : nextUint() % length),
  };
}

function decideShoppingMove(
  state: GameState,
  actor: PlayerId,
  strategy: BotStrategy,
) {
  const player = state.players[actor];
  const ability = getPlayerBusinessAbility(player);
  const turn = state.turnFlags.turnNumber;

  if (
    !player.business.signatureAbility.abilityUsed &&
    ability.effectType === 'GAIN_RESOURCES' &&
    state.shop.purchasesUsedThisTurn < state.shop.maxPurchasesPerTurn
  ) {
    const shouldPop =
      (strategy === 'cash_hoarder' && state.round >= 4) ||
      (strategy === 'reputation_focused' &&
        'reputation' in ability.effectParams &&
        ability.effectParams.reputation > 0) ||
      state.round >= 3;
    if (shouldPop) {
      const res = dispatchGameAction(state, {
        type: 'USE_BUSINESS_ABILITY',
        gameId: state.gameId,
        actorId: actor,
        turnNumber: turn,
      });
      if (res.ok) {
        state = res.state;
      }
    }
  }

  if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
    return state;
  }

  const p = state.players[actor];
  if (strategy === 'cash_hoarder') {
    if (state.round >= 8 && p.cash >= 42) {
      const cheapUpgrade = state.shop.upgradeOffers.find((o) => !o.purchased);
      if (cheapUpgrade) {
        const useAb = canUseDiscountAbilityForStore(p, 'UPGRADE');
        const calc = calculateUpgradePrice(
          UPGRADES_BY_ID[cheapUpgrade.upgradeId].basePrice,
          state.turnModifiers.investmentUpgradeDiscount,
          state.turnModifiers.upgradeDiscount,
          false,
          useAb,
        );
        if (p.cash >= calc.finalPrice) {
          const buy = dispatchGameAction(state, {
            type: 'BUY_UPGRADE',
            gameId: state.gameId,
            actorId: actor,
            turnNumber: turn,
            offerId: cheapUpgrade.offerId,
            useBusinessAbility: useAb && calc.abilityProvidesExtraBenefit,
          });
          if (buy.ok) return buy.state;
        }
      }
    }
    return state;
  }

  const tryBuyUpgrade = (preferredCats: UpgradeCategory[], maxCashFloor: number) => {
    const sorted = [...state.shop.upgradeOffers]
      .filter((o) => !o.purchased)
      .sort((a, b) => {
        const aPref = preferredCats.includes(UPGRADES_BY_ID[a.upgradeId].category) ? 0 : 1;
        const bPref = preferredCats.includes(UPGRADES_BY_ID[b.upgradeId].category) ? 0 : 1;
        if (aPref !== bPref) return aPref - bPref;
        return UPGRADES_BY_ID[a.upgradeId].basePrice - UPGRADES_BY_ID[b.upgradeId].basePrice;
      });

    for (const offer of sorted) {
      const def = UPGRADES_BY_ID[offer.upgradeId];
      const useAb = canUseDiscountAbilityForStore(p, 'UPGRADE');
      const coupon = !state.turnFlags.optionalItemUsedThisTurn
        ? p.inventory.find(
            (s) =>
              s !== null &&
              s.itemId === 'indirim-kuponu' &&
              !(s.acquiredSource === 'SHOP' && s.acquiredAtTurnNumber === turn),
          )
        : undefined;
      const calc = calculateUpgradePrice(
        def.basePrice,
        state.turnModifiers.investmentUpgradeDiscount,
        state.turnModifiers.upgradeDiscount,
        coupon !== undefined,
        useAb,
      );
      if (p.cash - calc.finalPrice >= maxCashFloor) {
        const buy = dispatchGameAction(state, {
          type: 'BUY_UPGRADE',
          gameId: state.gameId,
          actorId: actor,
          turnNumber: turn,
          offerId: offer.offerId,
          discountCouponInstanceId: calc.couponProvidesExtraBenefit ? coupon?.instanceId : null,
          useBusinessAbility: useAb && calc.abilityProvidesExtraBenefit,
        });
        if (buy.ok) return buy.state;
      }
    }
    return null;
  };

  const tryBuyItem = () => {
    const emptySlots = p.inventory.filter((s) => s === null).length;
    if (emptySlots === 0) return null;
    const passives = computeBusinessPassives(p.business, p.turnsCompleted + 1);
    const useAb = canUseDiscountAbilityForStore(p, 'SHOP');

    for (const offer of state.shop.offers) {
      if (offer.purchased) continue;
      const def = ITEMS_BY_ID[offer.itemId];
      const calc = calculateShopItemPrice(
        def.price,
        state.turnModifiers.marketItemDiscount,
        false,
        state.turnModifiers.cardItemDiscount,
        passives.shopItemDiscount,
        useAb,
      );
      if (p.cash >= calc.finalPrice + 4) {
        const buy = dispatchGameAction(state, {
          type: 'BUY_SHOP_ITEM',
          gameId: state.gameId,
          actorId: actor,
          turnNumber: turn,
          offerId: offer.offerId,
          useBusinessAbility: useAb && calc.abilityProvidesExtraBenefit,
        });
        if (buy.ok) return buy.state;
      }
    }
    return null;
  };

  if (strategy === 'early_investor') {
    return tryBuyUpgrade(['EFFICIENCY', 'BRAND'], 0) ?? state;
  }
  if (strategy === 'income_focused') {
    return tryBuyUpgrade(['COMFORT', 'EFFICIENCY'], 2) ?? state;
  }
  if (strategy === 'reputation_focused') {
    const repFirst = tryBuyUpgrade(['DECOR', 'PREMIUM'], 3);
    if (repFirst) return repFirst;
    return tryBuyItem() ?? state;
  }
  if (strategy === 'item_heavy') {
    const itemRes = tryBuyItem();
    if (itemRes) return itemRes;
    return tryBuyUpgrade(['DECOR', 'BRAND'], 4) ?? state;
  }

  const remainingRounds = (state.maxRounds ?? 24) - state.round;
  if (remainingRounds >= 4) {
    const invested = tryBuyUpgrade(['COMFORT', 'EFFICIENCY', 'BRAND', 'DECOR', 'PREMIUM'], 2);
    if (invested) return invested;
  } else {
    // Late game: only buy upgrades with direct +Reputation (instant +5 score per rep beats 40% cash depreciation)
    const lateRep = tryBuyUpgrade(['DECOR', 'PREMIUM'], 2);
    if (lateRep) return lateRep;
  }
  if (state.turnModifiers.marketItemDiscount > 0 && p.inventory.filter((s) => s === null).length < 3) {
    return tryBuyItem() ?? state;
  }
  return state;
}

function playSingleSimulatedMatch(params: {
  mode: GameModeId;
  monesStrategy: BotStrategy;
  prilStrategy: BotStrategy;
  monesBiz: BusinessId;
  prilBiz: BusinessId;
  seed: number;
}) {
  const rng = createSeededRng(params.seed);
  const config: GameSetupConfig = {
    mode: params.mode,
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: params.monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: params.prilBiz },
    },
  };
  let state = createInitialGameState(config, rng, { gameId: `sim-${params.seed}` });
  let roundSupportTriggers = 0;
  let lastSeenSupportRound = -1;
  let steps = 0;

  while (state.phase !== 'GAME_OVER' && steps < 6000) {
    steps++;
    if (
      state.roundSupport.supportedPlayerId !== null &&
      state.roundSupport.lastSupportEvaluatedRound !== lastSeenSupportRound
    ) {
      roundSupportTriggers++;
      lastSeenSupportRound = state.roundSupport.lastSupportEvaluatedRound;
    }

    const actor = state.activePlayerId;
    const strategy = actor === 'mones' ? params.monesStrategy : params.prilStrategy;
    const turn = state.turnFlags.turnNumber;

    switch (state.phase) {
      case 'STARTING_ROLL': {
        const action = state.startingRoll.isAnimatingRoll
          ? ({
              type: 'COMPLETE_STARTING_ROLL_ANIMATION',
              gameId: state.gameId,
              actorId: state.startingRoll.activeRoller,
              actionId: state.activeActionId!,
            } as const)
          : state.startingRoll.winnerId
            ? ({ type: 'CONFIRM_STARTING_WINNER' } as const)
            : state.startingRoll.rolls.mones === null
              ? ({ type: 'ROLL_STARTING_DICE', actorId: 'mones' } as const)
              : state.startingRoll.rolls.pril === null
                ? ({ type: 'ROLL_STARTING_DICE', actorId: 'pril' } as const)
                : ({ type: 'RETRY_STARTING_ROLL', actorId: 'mones' } as const);
        const r = dispatchGameAction(state, action, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'ROLLING': {
        const r = dispatchGameAction(
          state,
          {
            type: 'COMPLETE_ROLL_ANIMATION',
            gameId: state.gameId,
            actorId: actor,
            turnNumber: turn,
            actionId: state.activeActionId!,
          },
          rng,
        );
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'TURN_HANDOVER': {
        const r = dispatchGameAction(state, { type: 'ACCEPT_HANDOVER', actorId: actor }, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'TURN_START': {
        const r = dispatchGameAction(state, { type: 'APPLY_TURN_START', actorId: actor, turnNumber: turn }, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'PRE_ROLL': {
        if (strategy === 'item_heavy' || strategy === 'balanced') {
          const itemSlot = state.players[actor].inventory.find(
            (slot) =>
              slot !== null &&
              (slot.itemId === 'cifte-zar' || slot.itemId === 'reklam-brosuru' || slot.itemId === 'musteri-cani') &&
              evaluateItemUsability(state, actor, slot).usable,
          );
          if (itemSlot) {
            const u = dispatchGameAction(
              state,
              { type: 'USE_ITEM', actorId: actor, turnNumber: turn, instanceId: itemSlot.instanceId },
              rng,
            );
            if (u.ok) state = u.state;
          }
        }
        const r = dispatchGameAction(state, { type: 'ROLL_DICE', actorId: actor, turnNumber: turn }, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'AWAITING_DICE_CHOICE': {
        const r = dispatchGameAction(state, { type: 'CHOOSE_DOUBLE_DICE', actorId: actor, turnNumber: turn, chosenIndex: 0 }, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'POST_ROLL': {
        const r = dispatchGameAction(state, { type: 'BEGIN_MOVEMENT', actorId: actor, turnNumber: turn }, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'MOVING': {
        const r = dispatchGameAction(
          state,
          {
            type: 'COMPLETE_MOVEMENT',
            gameId: state.gameId,
            actorId: actor,
            turnNumber: turn,
            actionId: state.activeActionId!,
          },
          rng,
        );
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'AWAITING_EXPENSE_RESPONSE': {
        const defSlot = state.players[actor].inventory.find(
          (slot) =>
            slot !== null &&
            (slot.itemId === 'semsiye' || slot.itemId === 'tamir-cantasi' || slot.itemId === 'sigorta-policesi') &&
            evaluateItemUsability(state, actor, slot).usable,
        );
        const r = dispatchGameAction(
          state,
          {
            type: 'RESOLVE_EXPENSE',
            actorId: actor,
            turnNumber: turn,
            defenseItemInstanceId: defSlot?.instanceId ?? null,
          },
          rng,
        );
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'CARD_REVEAL': {
        const pc = state.pendingCard!;
        if (pc.revealState === 'FACE_DOWN') {
          const r = dispatchGameAction(
            state,
            { type: 'REVEAL_CARD', gameId: state.gameId, actorId: actor, turnNumber: turn, resolutionId: pc.resolutionId },
            rng,
          );
          if (!r.ok) throw new Error(r.reason);
          state = r.state;
        } else {
          const variant = getResolvedCardVariant(ALL_CARDS_BY_ID[pc.cardId], {
            upgradesEnabled: !pc.usesLegacyPhase3Variant,
          });
          if (variant.choices.length > 0 && pc.selectedOptionId === null) {
            const available = variant.choices.filter(
              (opt) => getCardChoiceAvailability(opt, state.players[actor]).available,
            );
            const chosen =
              strategy === 'reputation_focused'
                ? (available[available.length - 1] ?? variant.choices[0])!
                : (available[0] ?? variant.choices[0])!;
            const r = dispatchGameAction(
              state,
              {
                type: 'SUBMIT_CARD_CHOICE',
                gameId: state.gameId,
                actorId: actor,
                turnNumber: turn,
                resolutionId: pc.resolutionId,
                optionId: chosen.id,
              },
              rng,
            );
            if (!r.ok) throw new Error(r.reason);
            state = r.state;
          } else {
            const r = dispatchGameAction(
              state,
              { type: 'CONFIRM_CARD', gameId: state.gameId, actorId: actor, turnNumber: turn, resolutionId: pc.resolutionId },
              rng,
            );
            if (!r.ok) throw new Error(r.reason);
            state = r.state;
          }
        }
        break;
      }
      case 'AWAITING_REWARD_INVENTORY': {
        const pri = state.pendingCard!.pendingReward!;
        const replaceId = state.players[actor].inventory[0]!.instanceId;
        const r = dispatchGameAction(
          state,
          { type: 'RESOLVE_REWARD_INVENTORY', gameId: state.gameId, actorId: actor, turnNumber: turn, resolutionId: pri.resolutionId, replaceInstanceId: replaceId },
          rng,
        );
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'AWAITING_CHOICE': {
        const opts = state.pendingChoice!.options;
        const chosen =
          strategy === 'reputation_focused' ? opts[opts.length - 1]! : opts[0]!;
        const r = dispatchGameAction(
          state,
          { type: 'SUBMIT_CHOICE', actorId: actor, turnNumber: turn, optionId: chosen.id },
          rng,
        );
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'RESOLVING_TILE': {
        const r = dispatchGameAction(state, { type: 'CONFIRM_TILE_OUTCOME', actorId: actor, turnNumber: turn }, rng);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
        break;
      }
      case 'SHOPPING': {
        state = decideShoppingMove(state, actor, strategy);
        const end = dispatchGameAction(state, { type: 'END_TURN', actorId: actor, turnNumber: turn }, rng);
        if (!end.ok) throw new Error(end.reason);
        state = end.state;
        break;
      }
      default:
        throw new Error(`Unhandled simulation phase: ${state.phase}`);
    }
  }

  expect(state.phase).toBe('GAME_OVER');
  const monesScore = getScoreBreakdown(state.players.mones);
  const prilScore = getScoreBreakdown(state.players.pril);

  return {
    firstPlayerId: state.firstPlayerId!,
    winnerId: state.winnerId,
    roundSupportTriggers,
    monesScore,
    prilScore,
    monesLevel: state.players.mones.business.level,
    prilLevel: state.players.pril.business.level,
    monesUpgrades: state.players.mones.business.purchasedUpgrades.length,
    prilUpgrades: state.players.pril.business.purchasedUpgrades.length,
    monesAbilityUsed: state.players.mones.business.signatureAbility.abilityUsed,
    prilAbilityUsed: state.players.pril.business.signatureAbility.abilityUsed,
  };
}

describe('Phase 5 Deterministic Multi-Strategy Economy & Fairness Simulations', () => {
  it('simulates balanced round-robin matches across 12, 24, and 36 rounds without runaway dominance or first-player skew', () => {
    const modeSummaries: Record<
      string,
      {
        matches: number;
        firstWins: number;
        secondWins: number;
        ties: number;
        avgScoreDiff: number;
        avgRoundSupports: number;
        abilityUseRate: number;
        strategyWins: Record<BotStrategy, number>;
        strategyAvgScores: Record<BotStrategy, number>;
        avgMaxLevel: number;
      }
    > = {};

    const modes: Array<{ mode: GameModeId; label: string }> = [
      { mode: 'quick', label: '12_rounds' },
      { mode: 'classic', label: '24_rounds' },
      { mode: 'grand', label: '36_rounds' },
    ];

    for (const m of modes) {
      let matches = 0;
      let firstWins = 0;
      let secondWins = 0;
      let ties = 0;
      let totalScoreDiff = 0;
      let totalSupports = 0;
      let totalAbilitiesUsed = 0;
      let totalMaxLevel = 0;

      const strategyWins: Record<BotStrategy, number> = {
        cash_hoarder: 0,
        early_investor: 0,
        income_focused: 0,
        reputation_focused: 0,
        item_heavy: 0,
        balanced: 0,
      };
      const strategyScoreSums: Record<BotStrategy, number> = {
        cash_hoarder: 0,
        early_investor: 0,
        income_focused: 0,
        reputation_focused: 0,
        item_heavy: 0,
        balanced: 0,
      };
      const strategyGames: Record<BotStrategy, number> = {
        cash_hoarder: 0,
        early_investor: 0,
        income_focused: 0,
        reputation_focused: 0,
        item_heavy: 0,
        balanced: 0,
      };

      for (let i = 0; i < STRATEGIES.length; i++) {
        for (let j = i + 1; j < STRATEGIES.length; j++) {
          for (let pairIdx = 0; pairIdx < 2; pairIdx++) {
            const sA = pairIdx === 0 ? STRATEGIES[i]! : STRATEGIES[j]!;
            const sB = pairIdx === 0 ? STRATEGIES[j]! : STRATEGIES[i]!;
            const bizA = BUSINESS_IDS[(i + pairIdx) % BUSINESS_IDS.length]!;
            const bizB = BUSINESS_IDS[(j + pairIdx + 1) % BUSINESS_IDS.length]!;
            const seed = 70000 + modes.indexOf(m) * 1000 + i * 50 + j * 10 + pairIdx;

            const result = playSingleSimulatedMatch({
              mode: m.mode,
              monesStrategy: sA,
              prilStrategy: sB,
              monesBiz: bizA,
              prilBiz: bizB,
              seed,
            });

            matches++;
            if (result.winnerId === null || result.winnerId === 'DRAW') {
              ties++;
            } else if (result.winnerId === result.firstPlayerId) {
              firstWins++;
            } else {
              secondWins++;
            }

            if (result.winnerId === 'mones') strategyWins[sA]++;
            if (result.winnerId === 'pril') strategyWins[sB]++;

            strategyScoreSums[sA] += result.monesScore.totalScore;
            strategyScoreSums[sB] += result.prilScore.totalScore;
            strategyGames[sA]++;
            strategyGames[sB]++;

            totalScoreDiff += Math.abs(
              result.monesScore.totalScore - result.prilScore.totalScore,
            );
            totalSupports += result.roundSupportTriggers;
            totalAbilitiesUsed +=
              (result.monesAbilityUsed ? 1 : 0) + (result.prilAbilityUsed ? 1 : 0);
            totalMaxLevel += Math.max(result.monesLevel, result.prilLevel);
          }
        }
      }

      const strategyAvgScores = Object.fromEntries(
        STRATEGIES.map((s) => [s, Number((strategyScoreSums[s] / strategyGames[s]).toFixed(1))]),
      ) as Record<BotStrategy, number>;

      modeSummaries[m.label] = {
        matches,
        firstWins,
        secondWins,
        ties,
        avgScoreDiff: Number((totalScoreDiff / matches).toFixed(1)),
        avgRoundSupports: Number((totalSupports / matches).toFixed(2)),
        abilityUseRate: Number((totalAbilitiesUsed / (matches * 2)).toFixed(2)),
        strategyWins,
        strategyAvgScores,
        avgMaxLevel: Number((totalMaxLevel / matches).toFixed(2)),
      };
    }

    console.info('[PHASE_5_SIMULATION_METRICS]', JSON.stringify(modeSummaries));

    for (const m of modes) {
      const summary = modeSummaries[m.label]!;
      expect(summary.matches).toBe(30);
      expect(summary.firstWins + summary.secondWins + summary.ties).toBe(summary.matches);
      const totalStrategyWins = Object.values(summary.strategyWins).reduce(
        (sum, count) => sum + count,
        0,
      );
      expect(totalStrategyWins + summary.ties).toBe(summary.matches);
      expect(summary.firstWins / summary.matches).toBeLessThan(0.75);
      expect(summary.secondWins / summary.matches).toBeGreaterThan(0.2);
      if (m.mode !== 'quick') {
        expect(
          Math.max(
            summary.strategyAvgScores.balanced,
            summary.strategyAvgScores.early_investor,
            summary.strategyAvgScores.income_focused,
          ),
        ).toBeGreaterThan(summary.strategyAvgScores.cash_hoarder);
      }
    }
  });
});
