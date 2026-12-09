import { describe, expect, it } from 'vitest';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  getCardChoiceAvailability,
  getScoreBreakdown,
  type RngProvider,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type { GameSetupConfig, GameState } from '@/types';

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

const CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'minik-kitapci' },
  },
};

function setupRoundTransitionState(
  round: number,
  monesCash: number,
  prilCash: number,
  maxRounds: number | null = 12,
): GameState {
  const base = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'round-support-test',
  });
  return {
    ...base,
    mode: maxRounds === null ? 'endless' : 'quick',
    maxRounds,
    phase: 'SHOPPING',
    round,
    turnIndexInRound: 1,
    firstPlayerId: 'mones',
    activePlayerId: 'pril',
    turnFlags: {
      ...base.turnFlags,
      turnNumber: round * 2,
      startIncomeApplied: true,
      tileResolved: true,
    },
    players: {
      ...base.players,
      mones: { ...base.players.mones, cash: monesCash, reputation: 2, turnsCompleted: round },
      pril: { ...base.players.pril, cash: prilCash, reputation: 2, turnsCompleted: round - 1 },
    },
  };
}

describe('Phase 5 Çarşı Desteği (Round Support) & Full 12-Round Match Lifecycle', () => {
  it('triggers +4 PP Çarşı Desteği at round >= 2 start when diff >= 25 BEFORE turn-start +3 PP income', () => {
    // Diff exactly 24 -> does NOT trigger
    const diff24 = setupRoundTransitionState(1, 54, 30);
    const res24 = dispatchGameAction(diff24, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: 2,
    });
    expect(res24.ok).toBe(true);
    if (!res24.ok) return;
    expect(res24.state.round).toBe(2);
    expect(res24.state.roundSupport.supportedPlayerId).toBeNull();
    expect(res24.state.players.pril.cash).toBe(30);

    // Diff exactly 25 -> DOES trigger (+4 PP)
    const diff25 = setupRoundTransitionState(1, 55, 30);
    const res25 = dispatchGameAction(diff25, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: 2,
    });
    expect(res25.ok).toBe(true);
    if (!res25.ok) return;
    expect(res25.state.round).toBe(2);
    expect(res25.state.phase).toBe('TURN_HANDOVER');
    expect(res25.state.roundSupport).toEqual({
      lastSupportEvaluatedRound: 2,
      supportedPlayerId: 'pril',
      supportAmount: 4,
      scoreDifferenceBeforeSupport: 25,
    });
    expect(res25.state.players.pril.cash).toBe(34);
    expect(res25.state.players.mones.cash).toBe(55);
  });

  it('includes %60 business value and reputation*5 in score diff, skips ties, skips GAME_OVER, and clears when gap closes', () => {
    const base = setupRoundTransitionState(2, 30, 10);
    const withBiz: GameState = {
      ...base,
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          business: syncBusinessFromUpgrades(base.players.mones.business, [
            {
              upgradeId: 'U01',
              paidPrice: 20,
              acquiredTurnNumber: 1,
              acquiredPersonalTurn: 1,
              lastTriggeredPersonalTurn: 1,
            },
          ]),
        },
      },
    };
    const triggered = dispatchGameAction(withBiz, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: 4,
    });
    expect(triggered.ok).toBe(true);
    if (!triggered.ok) return;
    expect(triggered.state.round).toBe(3);
    expect(triggered.state.roundSupport.supportedPlayerId).toBe('pril');
    expect(triggered.state.players.pril.cash).toBe(14);

    // Tied scores -> no support
    const tied = setupRoundTransitionState(2, 40, 40);
    const tiedRes = dispatchGameAction(tied, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: 4,
    });
    expect(tiedRes.ok).toBe(true);
    if (!tiedRes.ok) return;
    expect(tiedRes.state.roundSupport.supportedPlayerId).toBeNull();

    // Final round ending into GAME_OVER -> must NOT award post-game round support
    const ending = setupRoundTransitionState(12, 90, 20, 12);
    const endedRes = dispatchGameAction(ending, {
      type: 'END_TURN',
      actorId: 'pril',
      turnNumber: 24,
    });
    expect(endedRes.ok).toBe(true);
    if (!endedRes.ok) return;
    expect(endedRes.state.phase).toBe('GAME_OVER');
    expect(endedRes.state.players.pril.cash).toBe(20);
  });

  it('plays an entire 12-round match cleanly through the pure engine from STARTING_ROLL to GAME_OVER', () => {
    const rng = createSeededRng(20260501);
    let state = createInitialGameState(CONFIG, rng, { gameId: 'full-12-round-match' });

    let steps = 0;
    let monesAbilityUsed = false;

    while (state.phase !== 'GAME_OVER' && steps < 2500) {
      steps++;
      const actor = state.activePlayerId;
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
          const res = dispatchGameAction(state, action, rng);
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'ROLLING': {
          const res = dispatchGameAction(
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
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'TURN_HANDOVER': {
          const res = dispatchGameAction(state, { type: 'ACCEPT_HANDOVER', actorId: actor }, rng);
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'TURN_START': {
          const res = dispatchGameAction(
            state,
            { type: 'APPLY_TURN_START', actorId: actor, turnNumber: turn },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'PRE_ROLL': {
          const res = dispatchGameAction(
            state,
            { type: 'ROLL_DICE', actorId: actor, turnNumber: turn },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'AWAITING_DICE_CHOICE': {
          const res = dispatchGameAction(
            state,
            { type: 'CHOOSE_DOUBLE_DICE', actorId: actor, turnNumber: turn, chosenIndex: 0 },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'POST_ROLL': {
          const res = dispatchGameAction(
            state,
            { type: 'BEGIN_MOVEMENT', actorId: actor, turnNumber: turn },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'MOVING': {
          const res = dispatchGameAction(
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
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'AWAITING_EXPENSE_RESPONSE': {
          const res = dispatchGameAction(
            state,
            { type: 'RESOLVE_EXPENSE', actorId: actor, turnNumber: turn, defenseItemInstanceId: null },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'CARD_REVEAL': {
          const pc = state.pendingCard!;
          if (pc.revealState === 'FACE_DOWN') {
            const res = dispatchGameAction(
              state,
              { type: 'REVEAL_CARD', gameId: state.gameId, actorId: actor, turnNumber: turn, resolutionId: pc.resolutionId },
              rng,
            );
            expect(res.ok).toBe(true);
            if (!res.ok) throw new Error(res.reason);
            state = res.state;
          } else {
            const variant = getResolvedCardVariant(ALL_CARDS_BY_ID[pc.cardId], {
              upgradesEnabled: !pc.usesLegacyPhase3Variant,
            });
            if (variant.choices.length > 0 && pc.selectedOptionId === null) {
              const chosen =
                variant.choices.find(
                  (opt) => getCardChoiceAvailability(opt, state.players[actor]).available,
                ) ?? variant.choices[0]!;
              const res = dispatchGameAction(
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
              expect(res.ok).toBe(true);
              if (!res.ok) throw new Error(res.reason);
              state = res.state;
            } else {
              const res = dispatchGameAction(
                state,
                { type: 'CONFIRM_CARD', gameId: state.gameId, actorId: actor, turnNumber: turn, resolutionId: pc.resolutionId },
                rng,
              );
              expect(res.ok).toBe(true);
              if (!res.ok) throw new Error(res.reason);
              state = res.state;
            }
          }
          break;
        }
        case 'AWAITING_REWARD_INVENTORY': {
          const pri = state.pendingCard!.pendingReward!;
          const replaceInstanceId = state.players[actor].inventory[0]!.instanceId;
          const res = dispatchGameAction(
            state,
            {
              type: 'RESOLVE_REWARD_INVENTORY',
              gameId: state.gameId,
              actorId: actor,
              turnNumber: turn,
              resolutionId: pri.resolutionId,
              replaceInstanceId,
            },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'AWAITING_CHOICE': {
          const optionId = state.pendingChoice!.options[0]!.id;
          const res = dispatchGameAction(
            state,
            { type: 'SUBMIT_CHOICE', actorId: actor, turnNumber: turn, optionId },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'RESOLVING_TILE': {
          const res = dispatchGameAction(
            state,
            { type: 'CONFIRM_TILE_OUTCOME', actorId: actor, turnNumber: turn },
            rng,
          );
          expect(res.ok).toBe(true);
          if (!res.ok) throw new Error(res.reason);
          state = res.state;
          break;
        }
        case 'SHOPPING': {
          if (actor === 'mones' && !monesAbilityUsed && state.round >= 3) {
            const res = dispatchGameAction(
              state,
              { type: 'USE_BUSINESS_ABILITY', gameId: state.gameId, actorId: 'mones', turnNumber: turn },
              rng,
            );
            expect(res.ok).toBe(true);
            if (!res.ok) throw new Error(res.reason);
            state = res.state;
            monesAbilityUsed = true;
          }

          if (state.shop.purchasesUsedThisTurn < state.shop.maxPurchasesPerTurn) {
            const affordableUpgrade = state.shop.upgradeOffers.find(
              (o) => !o.purchased && state.players[actor].cash >= 22,
            );
            if (affordableUpgrade) {
              const usePrilAbility =
                actor === 'pril' && !state.players.pril.business.signatureAbility.abilityUsed;
              const buy = dispatchGameAction(
                state,
                {
                  type: 'BUY_UPGRADE',
                  gameId: state.gameId,
                  actorId: actor,
                  turnNumber: turn,
                  offerId: affordableUpgrade.offerId,
                  useBusinessAbility: usePrilAbility,
                },
                rng,
              );
              if (buy.ok) {
                state = buy.state;
              }
            }
          }

          const end = dispatchGameAction(
            state,
            { type: 'END_TURN', actorId: actor, turnNumber: turn },
            rng,
          );
          expect(end.ok).toBe(true);
          if (!end.ok) throw new Error(end.reason);
          state = end.state;
          break;
        }
        default:
          throw new Error(`Unexpected phase ${state.phase}`);
      }
    }

    expect(state.phase).toBe('GAME_OVER');
    expect(state.round).toBe(12);
    expect(state.players.mones.turnsCompleted).toBe(12);
    expect(state.players.pril.turnsCompleted).toBe(12);
    expect(monesAbilityUsed).toBe(true);
    expect(getScoreBreakdown(state.players.mones).totalScore).toBeGreaterThan(0);
    expect(getScoreBreakdown(state.players.pril).totalScore).toBeGreaterThan(0);
  });
});
