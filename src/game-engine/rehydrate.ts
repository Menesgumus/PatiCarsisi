import { ECONOMY_CONFIG } from '@/game-data/economy';
import type { GameState } from '@/types';
import { syncBusinessFromUpgrades } from './business-progression';
import { applyCashDelta, applyReputationDelta } from './economy';
import { defaultRng, type RngProvider } from './rng';
import { ensureShopOffersForTurn } from './shop';
import {
  commitStartingRollTransition,
  completeMovementTransition,
} from './transitions';
import { evaluateTurnStartUpgradeBonuses } from './upgrade-effects';

/**
 * Safely settles interrupted transient phases after a page reload without
 * re-rolling dice or double-applying income, start bonuses, or tile effects.
 */
export function rehydrateGameState(
  state: GameState,
  rng: RngProvider = defaultRng,
): GameState {
  if (state.phase === 'STARTING_ROLL' && state.startingRoll.isAnimatingRoll) {
    return commitStartingRollTransition(state);
  }

  if (state.phase === 'TURN_START') {
    if (state.turnFlags.startIncomeApplied) {
      return {
        ...state,
        phase: 'PRE_ROLL',
        activeActionId: null,
      };
    }

    const activePlayer = state.players[state.activePlayerId];
    const currentPersonalTurn = activePlayer.turnsCompleted + 1;
    const upgradeBonuses = evaluateTurnStartUpgradeBonuses(
      activePlayer,
      currentPersonalTurn,
    );
    const { nextCash } = applyCashDelta(
      activePlayer.cash,
      ECONOMY_CONFIG.turnStartIncome + upgradeBonuses.extraCash,
    );
    const repResult = applyReputationDelta(
      activePlayer.reputation,
      upgradeBonuses.extraReputation,
    );
    const updatedBusiness = syncBusinessFromUpgrades(
      activePlayer.business,
      upgradeBonuses.updatedUpgrades,
    );

    return {
      ...state,
      phase: 'PRE_ROLL',
      activeActionId: null,
      players: {
        ...state.players,
        [state.activePlayerId]: {
          ...activePlayer,
          cash: nextCash,
          reputation: repResult.nextReputation,
          business: updatedBusiness,
        },
      },
      turnFlags: {
        ...state.turnFlags,
        startIncomeApplied: true,
      },
    };
  }

  if (state.phase === 'ROLLING') {
    if (state.diceState.doubleDiceOptions !== null) {
      return {
        ...state,
        phase: 'AWAITING_DICE_CHOICE',
        activeActionId: null,
      };
    }

    if (state.pendingMovement === null) {
      return {
        ...state,
        phase: 'PRE_ROLL',
        activeActionId: null,
      };
    }

    return {
      ...state,
      phase: 'POST_ROLL',
      activeActionId: null,
    };
  }

  if (state.phase === 'MOVING') {
    if (state.pendingMovement === null) {
      if (state.pendingCard) {
        return {
          ...state,
          phase: state.pendingCard.pendingReward
            ? 'AWAITING_REWARD_INVENTORY'
            : state.pendingExpense
              ? 'AWAITING_EXPENSE_RESPONSE'
              : 'CARD_REVEAL',
          activeActionId: null,
        };
      }
      if (state.pendingExpense) {
        return {
          ...state,
          phase: 'AWAITING_EXPENSE_RESPONSE',
          activeActionId: null,
        };
      }
      if (state.pendingChoice) {
        return {
          ...state,
          phase: 'AWAITING_CHOICE',
          activeActionId: null,
        };
      }
      return ensureShopOffersForTurn(
        {
          ...state,
          phase: 'SHOPPING',
          activeActionId: null,
        },
        rng,
      );
    }

    if (state.turnFlags.tileResolved) {
      return {
        ...state,
        phase: state.pendingCard
          ? state.pendingCard.pendingReward
            ? 'AWAITING_REWARD_INVENTORY'
            : state.pendingExpense
              ? 'AWAITING_EXPENSE_RESPONSE'
              : 'CARD_REVEAL'
          : state.pendingExpense
            ? 'AWAITING_EXPENSE_RESPONSE'
            : state.pendingChoice
              ? 'AWAITING_CHOICE'
              : 'RESOLVING_TILE',
        pendingMovement: null,
        activeActionId: null,
      };
    }

    return completeMovementTransition(state, rng);
  }

  if (state.phase === 'SHOPPING') {
    return ensureShopOffersForTurn(state, rng);
  }

  return state;
}
