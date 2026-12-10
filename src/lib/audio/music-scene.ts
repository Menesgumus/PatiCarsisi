import type { MusicId } from '@/game-data/audio-assets';
import type { GameState } from '@/types';

export type AudioScreenId = 'menu' | 'setup' | 'playing';

export interface MusicSceneTarget {
  sceneKey: 'menu' | 'gameplay' | 'game-over';
  trackId: MusicId;
  loop: boolean;
}

/**
 * Pure music scene policy for Phase 6E.4.
 * Active themes:
 * - m01: Main menu, setup wizard, and starting dice roll (looping)
 * - m02: Active board gameplay, cards, shops, events, and turn handover (looping)
 * - m06: Game over screen (one-shot)
 * Passive catalog themes (m03, m04, m05) are intentionally not auto-switched.
 */
export function resolveMusicScene(
  screen: AudioScreenId,
  gameState: Pick<GameState, 'phase'> | null,
): MusicSceneTarget {
  if (screen === 'menu' || screen === 'setup') {
    return { sceneKey: 'menu', trackId: 'm01', loop: true };
  }

  if (!gameState || gameState.phase === 'STARTING_ROLL') {
    return { sceneKey: 'menu', trackId: 'm01', loop: true };
  }

  if (gameState.phase === 'GAME_OVER') {
    return { sceneKey: 'game-over', trackId: 'm06', loop: false };
  }

  return { sceneKey: 'gameplay', trackId: 'm02', loop: true };
}
