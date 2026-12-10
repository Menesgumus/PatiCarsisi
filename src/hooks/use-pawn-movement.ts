'use client';

import { useEffect, useState } from 'react';
import { getUsablePostRollItems } from '@/game-engine';
import {
  isPawnStepSuppressedByRehydration,
  playGameSfx,
} from '@/lib/audio/game-audio-controller';
import { useGameStore } from '@/stores/use-game-store';
import type { PlayerId } from '@/types';
import { useEffectiveReducedMotion } from './use-reduced-motion';

/**
 * Drives step-by-step pawn movement visuals strictly tied to turnNumber + actionId.
 * Pauses in POST_ROLL whenever the active player holds usable dice-modifier items;
 * otherwise auto-bridges POST_ROLL -> BEGIN_MOVEMENT.
 */
export function usePawnMovement(): Record<PlayerId, number> {
  const gameState = useGameStore((s) => s.gameState);
  const dispatchAction = useGameStore((s) => s.dispatchAction);
  const reducedMotion = useEffectiveReducedMotion();

  const [stepProgress, setStepProgress] = useState<{
    actionId: string;
    stepIndex: number;
  } | null>(null);

  // Bridge POST_ROLL -> MOVING ONLY when no usable POST_ROLL dice-modifier items exist
  useEffect(() => {
    if (!gameState || gameState.phase !== 'POST_ROLL') return;

    const usableDiceItems = getUsablePostRollItems(
      gameState,
      gameState.activePlayerId,
    );
    if (usableDiceItems.length > 0) {
      return;
    }

    const timer = window.setTimeout(
      () => {
        dispatchAction({
          type: 'BEGIN_MOVEMENT',
          actorId: gameState.activePlayerId,
          turnNumber: gameState.turnFlags.turnNumber,
        });
      },
      reducedMotion ? 10 : 120,
    );

    return () => window.clearTimeout(timer);
  }, [dispatchAction, gameState, reducedMotion]);

  // Step through pendingMovement.steps during MOVING
  useEffect(() => {
    if (
      !gameState ||
      gameState.phase !== 'MOVING' ||
      !gameState.pendingMovement ||
      !gameState.activeActionId
    ) {
      return;
    }

    const steps = gameState.pendingMovement.steps;
    const capturedTurnNumber = gameState.turnFlags.turnNumber;
    const capturedActionId = gameState.activeActionId;
    const capturedActorId = gameState.activePlayerId;
    const capturedGameId = gameState.gameId;

    const stepMs = reducedMotion ? 10 : 210;
    const totalMs = Math.max(20, steps.length * stepMs + (reducedMotion ? 10 : 140));
    const startedAt = Date.now();
    const deadline = startedAt + totalMs;
    let finished = false;
    let lastAudibleStep = 0;

    const complete = () => {
      if (finished) return;
      finished = true;
      setStepProgress({ actionId: capturedActionId, stepIndex: steps.length });
      dispatchAction({
        type: 'COMPLETE_MOVEMENT',
        gameId: capturedGameId,
        actorId: capturedActorId,
        turnNumber: capturedTurnNumber,
        actionId: capturedActionId,
      });
    };

    const interval = reducedMotion
      ? null
      : window.setInterval(() => {
          const elapsed = Date.now() - startedAt;
          const nextIdx = Math.min(steps.length, Math.floor(elapsed / stepMs) + 1);
          setStepProgress({ actionId: capturedActionId, stepIndex: nextIdx });
          // Play token-step only for visibly displayed intermediate steps (final tile uses COMPLETE_MOVEMENT).
          if (
            nextIdx > lastAudibleStep &&
            nextIdx < steps.length &&
            Date.now() < deadline &&
            document.visibilityState === 'visible' &&
            !isPawnStepSuppressedByRehydration(capturedGameId, capturedTurnNumber)
          ) {
            lastAudibleStep = nextIdx;
            playGameSfx('token-step', {
              priority: 'low',
              cooldownMs: 80,
              dedupeKey: `${capturedGameId}:${capturedActionId}:step:${nextIdx}`,
            });
          }
          if (Date.now() >= deadline) {
            complete();
          }
        }, stepMs);

    const finishTimer = window.setTimeout(complete, totalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() >= deadline) {
        complete();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      finished = true;
      if (interval !== null) window.clearInterval(interval);
      window.clearTimeout(finishTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [dispatchAction, gameState, reducedMotion]);

  if (!gameState) {
    return { mones: 0, pril: 0 };
  }

  const basePositions: Record<PlayerId, number> = {
    mones: gameState.players.mones.position,
    pril: gameState.players.pril.position,
  };

  const activeStepIndex =
    stepProgress && stepProgress.actionId === gameState.activeActionId
      ? stepProgress.stepIndex
      : 0;

  if (gameState.phase === 'MOVING' && gameState.pendingMovement && activeStepIndex > 0) {
    const visualTile =
      gameState.pendingMovement.steps[
        Math.min(activeStepIndex - 1, gameState.pendingMovement.steps.length - 1)
      ];
    if (visualTile !== undefined) {
      basePositions[gameState.activePlayerId] = visualTile;
    }
  }

  return basePositions;
}
