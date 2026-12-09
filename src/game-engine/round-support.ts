import { ECONOMY_CONFIG } from '@/game-data/economy';
import type { GameState, PlayerId, RoundSupportState } from '@/types';
import { applyCashDelta, calculatePlayerScore } from './economy';

export function createInitialRoundSupportState(initialRound = 1): RoundSupportState {
  return {
    lastSupportEvaluatedRound: initialRound,
    supportedPlayerId: null,
    supportAmount: 0,
    scoreDifferenceBeforeSupport: 0,
  };
}

export function evaluateRoundStartSupport(
  players: GameState['players'],
  nextRound: number,
  currentSupport: RoundSupportState,
): {
  applied: boolean;
  players: GameState['players'];
  nextSupport: RoundSupportState;
  historyMessage: string | null;
} {
  if (
    nextRound < ECONOMY_CONFIG.roundSupportMinRound ||
    currentSupport.lastSupportEvaluatedRound >= nextRound
  ) {
    return {
      applied: false,
      players,
      nextSupport: currentSupport,
      historyMessage: null,
    };
  }

  const monesScore = calculatePlayerScore(players.mones);
  const prilScore = calculatePlayerScore(players.pril);
  const scoreDiff = Math.abs(monesScore - prilScore);

  if (
    scoreDiff < ECONOMY_CONFIG.roundSupportScoreDiffThreshold ||
    monesScore === prilScore
  ) {
    return {
      applied: false,
      players,
      nextSupport: {
        lastSupportEvaluatedRound: nextRound,
        supportedPlayerId: null,
        supportAmount: 0,
        scoreDifferenceBeforeSupport: scoreDiff,
      },
      historyMessage: null,
    };
  }

  const trailingPlayerId: PlayerId = monesScore < prilScore ? 'mones' : 'pril';
  const trailingPlayer = players[trailingPlayerId];
  const cashGrant = applyCashDelta(
    trailingPlayer.cash,
    ECONOMY_CONFIG.roundSupportCashAmount,
  );

  return {
    applied: true,
    players: {
      ...players,
      [trailingPlayerId]: {
        ...trailingPlayer,
        cash: cashGrant.nextCash,
      },
    },
    nextSupport: {
      lastSupportEvaluatedRound: nextRound,
      supportedPlayerId: trailingPlayerId,
      supportAmount: cashGrant.appliedDelta,
      scoreDifferenceBeforeSupport: scoreDiff,
    },
    historyMessage: `Raund ${nextRound}: ${trailingPlayer.name} çarşı desteğinden +${cashGrant.appliedDelta} PP kazandı.`,
  };
}
