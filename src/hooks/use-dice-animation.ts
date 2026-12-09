'use client';

import { useEffect, useState } from 'react';
import { useGameStore } from '@/stores/use-game-store';
import { useEffectiveReducedMotion } from './use-reduced-motion';

/**
 * Decouples visual dice face cycling from the real engine roll outcome.
 * Protected by turnNumber + actionId + wall-clock deadline so background tabs
 * or disabled animations never lock gameplay.
 */
export function useDiceAnimation(): {
  displayFace: number | null;
  isRollingVisual: boolean;
} {
  const gameState = useGameStore((s) => s.gameState);
  const dispatchAction = useGameStore((s) => s.dispatchAction);
  const reducedMotion = useEffectiveReducedMotion();

  const isStartingRolling =
    gameState?.phase === 'STARTING_ROLL' && gameState.startingRoll.isAnimatingRoll;
  const isTurnRolling = gameState?.phase === 'ROLLING';
  const isRollingVisual = Boolean(isStartingRolling || isTurnRolling);

  const realTargetValue = isStartingRolling
    ? (gameState?.startingRoll.pendingRoll ?? 1)
    : (gameState?.lastDiceRoll ?? 1);

  const [displayFace, setDisplayFace] = useState<number>(1);

  useEffect(() => {
    if (!gameState || !isRollingVisual || !gameState.activeActionId) {
      return;
    }

    const capturedActionId = gameState.activeActionId;
    const capturedTurnNumber = gameState.turnFlags.turnNumber;
    const capturedGameId = gameState.gameId;
    const capturedMode = isStartingRolling ? 'starting' : 'turn';
    const capturedActorId = isStartingRolling
      ? gameState.startingRoll.activeRoller
      : gameState.activePlayerId;

    const durationMs = reducedMotion ? 16 : 640;
    const deadline = Date.now() + durationMs;
    let completed = false;

    const finishRoll = () => {
      if (completed) return;
      completed = true;
      setDisplayFace(realTargetValue);

      if (capturedMode === 'starting') {
        dispatchAction({
          type: 'COMPLETE_STARTING_ROLL_ANIMATION',
          gameId: capturedGameId,
          actorId: capturedActorId,
          actionId: capturedActionId,
        });
      } else {
        dispatchAction({
          type: 'COMPLETE_ROLL_ANIMATION',
          gameId: capturedGameId,
          actorId: capturedActorId,
          turnNumber: capturedTurnNumber,
          actionId: capturedActionId,
        });
      }
    };

    const tickInterval = reducedMotion
      ? null
      : window.setInterval(() => {
          if (Date.now() >= deadline) {
            finishRoll();
            return;
          }
          setDisplayFace((prev) => ((prev % 6) + 1));
        }, 85);

    const completionTimer = window.setTimeout(finishRoll, durationMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() >= deadline) {
        finishRoll();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      completed = true;
      if (tickInterval !== null) window.clearInterval(tickInterval);
      window.clearTimeout(completionTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    dispatchAction,
    gameState,
    isRollingVisual,
    isStartingRolling,
    realTargetValue,
    reducedMotion,
  ]);

  if (!isRollingVisual) {
    return {
      displayFace:
        gameState?.phase === 'STARTING_ROLL'
          ? (gameState.startingRoll.rolls[gameState.startingRoll.activeRoller] ??
              gameState.startingRoll.rolls.mones ??
              null)
          : (gameState?.lastDiceRoll ?? null),
      isRollingVisual: false,
    };
  }

  return { displayFace, isRollingVisual: true };
}
