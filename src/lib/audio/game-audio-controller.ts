import type { SfxId } from '@/game-data/audio-assets';
import { useSettingsStore } from '@/stores/use-settings-store';
import type { SfxOptions } from '@/types/audio';
import type { GameAction, GameState } from '@/types';
import { AudioEngine } from './audio-engine';
import { mountAudioLifecycle } from './audio-lifecycle';
import type { GameAudioEventPlan, PlannedSfxCue } from './game-audio-events';
import type { MusicSceneTarget } from './music-scene';

const MAX_DEDUPE_KEYS = 256;
/** Brief breathing window after game-victory (872 ms) / game-draw (736 ms) before m06 enters. */
export const GAME_OVER_MUSIC_DELAY_MS = 780;

export interface GameAudioSink {
  playSfx(id: SfxId, options?: SfxOptions): Promise<boolean> | boolean;
  playMusic(id: MusicSceneTarget['trackId'], options?: { loop?: boolean }): boolean;
  stopMusic(): void;
  stopAllSfx(): void;
  unlock?: () => Promise<void>;
}

let activeSink: GameAudioSink | null = null;
let inTrustedGesture = false;
let lastScene: MusicSceneTarget | null = null;
let pendingMusicTimer: ReturnType<typeof setTimeout> | undefined;
let gameOverMusicDeferred = false;
let settingsUnsubscribe: (() => void) | null = null;
const seenDedupeKeys = new Set<string>();

/**
 * Memory-only rehydration guard: tracks a loaded/synced gameId + turnNumber whose
 * interrupted roll/movement was NOT initiated by a live user action in this session.
 * Never persisted to localStorage or GameState.
 */
let suppressedRehydratedTurnKey: string | null = null;

function clearPendingMusicTimer(): void {
  if (pendingMusicTimer !== undefined) {
    clearTimeout(pendingMusicTimer);
    pendingMusicTimer = undefined;
  }
}

function recordDedupeKey(key: string): boolean {
  if (seenDedupeKeys.has(key)) return false;
  if (seenDedupeKeys.size >= MAX_DEDUPE_KEYS) {
    const oldest = seenDedupeKeys.values().next().value;
    if (oldest !== undefined) seenDedupeKeys.delete(oldest);
  }
  seenDedupeKeys.add(key);
  return true;
}

function safeCall(fn: () => unknown): void {
  try {
    const outcome = fn();
    if (
      outcome &&
      typeof outcome === 'object' &&
      'catch' in outcome &&
      typeof (outcome as Promise<unknown>).catch === 'function'
    ) {
      void (outcome as Promise<unknown>).catch(() => {});
    }
  } catch {
    // Audio errors must never disrupt gameplay or persistence.
  }
}

function isSfxAudibleNow(): boolean {
  const { sfxEnabled, sfxVolume } = useSettingsStore.getState();
  return sfxEnabled && sfxVolume > 0;
}

function isMusicAudibleNow(): boolean {
  const { musicEnabled, musicVolume } = useSettingsStore.getState();
  return musicEnabled && musicVolume > 0;
}

/**
 * Single app-level owner for the browser AudioEngine lifecycle.
 * Safe under React 19 Strict Mode double-mount/cleanup cycles.
 */
export function mountGameAudio(engine = new AudioEngine()): () => void {
  const detachLifecycle = mountAudioLifecycle(engine, {
    onGestureChange: (active) => {
      inTrustedGesture = active;
    },
  });
  attachGameAudioSink(engine);

  return () => {
    inTrustedGesture = false;
    detachGameAudioSink(engine);
    detachLifecycle();
  };
}

/**
 * Registers a sink (production AudioEngine or test double) as the active controller target.
 */
export function attachGameAudioSink(sink: GameAudioSink): () => void {
  clearPendingMusicTimer();
  settingsUnsubscribe?.();
  activeSink = sink;
  lastScene = null;
  gameOverMusicDeferred = false;
  seenDedupeKeys.clear();
  suppressedRehydratedTurnKey = null;

  settingsUnsubscribe = useSettingsStore.subscribe((next, prev) => {
    const nextAudible = next.musicEnabled && next.musicVolume > 0;
    const prevAudible = prev.musicEnabled && prev.musicVolume > 0;
    if (!nextAudible) {
      clearPendingMusicTimer();
    } else if (!prevAudible && gameOverMusicDeferred && activeSink === sink && lastScene?.sceneKey === 'game-over') {
      gameOverMusicDeferred = false;
      const scene = lastScene;
      safeCall(() => sink.playMusic(scene.trackId, { loop: scene.loop }));
    }
  });

  return () => detachGameAudioSink(sink);
}

export function detachGameAudioSink(sink: GameAudioSink): void {
  if (activeSink !== sink) return;
  clearPendingMusicTimer();
  settingsUnsubscribe?.();
  settingsUnsubscribe = null;
  activeSink = null;
  lastScene = null;
  gameOverMusicDeferred = false;
  seenDedupeKeys.clear();
  suppressedRehydratedTurnKey = null;
}

/**
 * Marks a hydrated/synced state so any automatic post-reload hook completion
 * (e.g., auto-bridging POST_ROLL -> MOVING -> COMPLETE_MOVEMENT) stays silent.
 */
export function markRehydratedAudioState(state: GameState | null): void {
  clearPendingMusicTimer();
  if (!state) {
    suppressedRehydratedTurnKey = null;
    return;
  }
  if (
    state.phase === 'ROLLING' ||
    state.phase === 'POST_ROLL' ||
    state.phase === 'MOVING' ||
    (state.phase === 'STARTING_ROLL' && state.startingRoll.isAnimatingRoll)
  ) {
    suppressedRehydratedTurnKey = `${state.gameId}:${state.turnFlags.turnNumber}`;
  } else {
    suppressedRehydratedTurnKey = null;
  }
}

/**
 * Clears any rehydration suppression when the player initiates a new explicit live interaction.
 */
export function markLiveUserAction(): void {
  suppressedRehydratedTurnKey = null;
}

export function isActionSuppressedByRehydration(
  state: Pick<GameState, 'gameId' | 'turnFlags'>,
  actionType: GameAction['type'],
): boolean {
  if (!suppressedRehydratedTurnKey) return false;
  const key = `${state.gameId}:${state.turnFlags.turnNumber}`;
  if (key !== suppressedRehydratedTurnKey) {
    suppressedRehydratedTurnKey = null;
    return false;
  }
  return (
    actionType === 'COMPLETE_STARTING_ROLL_ANIMATION' ||
    actionType === 'COMPLETE_ROLL_ANIMATION' ||
    actionType === 'BEGIN_MOVEMENT' ||
    actionType === 'COMPLETE_MOVEMENT'
  );
}

export function isPawnStepSuppressedByRehydration(
  gameId: string,
  turnNumber: number,
): boolean {
  return suppressedRehydratedTurnKey === `${gameId}:${turnNumber}`;
}

export function playGameSfx(
  id: SfxId,
  options: SfxOptions & { dedupeKey?: string } = {},
): boolean {
  const sink = activeSink;
  if (!sink) return false;
  if (options.dedupeKey && !recordDedupeKey(options.dedupeKey)) {
    return false;
  }
  const { dedupeKey: _ignored, ...sfxOptions } = options;
  void _ignored;
  safeCall(() => sink.playSfx(id, sfxOptions));
  return true;
}

export function applyGameAudioPlan(plan: GameAudioEventPlan): void {
  const sink = activeSink;
  if (!sink) return;
  if (plan.cancelPendingSfx) {
    safeCall(() => sink.stopAllSfx());
  }
  for (const cue of plan.cues) {
    playPlannedCue(sink, cue);
  }
}

function playPlannedCue(sink: GameAudioSink, cue: PlannedSfxCue): void {
  if (cue.dedupeKey && !recordDedupeKey(cue.dedupeKey)) {
    return;
  }
  safeCall(() =>
    sink.playSfx(cue.id, {
      priority: cue.priority,
      cooldownMs: cue.cooldownMs,
      maxDelayMs: cue.maxDelayMs,
    }),
  );
}

export function stopPendingGameSfx(): void {
  const sink = activeSink;
  if (!sink) return;
  safeCall(() => sink.stopAllSfx());
}

/**
 * Synchronizes the single background music player with the active screen/phase scene.
 * Prevents restarts on identical scenes and supports cancellable breathing delay for GAME_OVER.
 */
export function syncGameMusicScene(
  target: MusicSceneTarget,
  options: { delayMs?: number } = {},
): void {
  const sink = activeSink;
  if (!sink) return;

  if (
    lastScene &&
    lastScene.sceneKey === target.sceneKey &&
    lastScene.trackId === target.trackId &&
    lastScene.loop === target.loop
  ) {
    return;
  }

  const previousScene = lastScene;
  lastScene = target;
  clearPendingMusicTimer();
  gameOverMusicDeferred = false;

  const shouldDelayGameOver =
    target.sceneKey === 'game-over' &&
    previousScene?.sceneKey === 'gameplay' &&
    isSfxAudibleNow();
  const delayMs =
    options.delayMs ?? (shouldDelayGameOver ? GAME_OVER_MUSIC_DELAY_MS : 0);

  if (delayMs > 0) {
    gameOverMusicDeferred = true;
    // Clear gameplay music immediately so victory/draw stinger breathes cleanly.
    safeCall(() => sink.stopMusic());
    pendingMusicTimer = setTimeout(() => {
      pendingMusicTimer = undefined;
      if (
        activeSink !== sink ||
        lastScene?.sceneKey !== target.sceneKey ||
        lastScene?.trackId !== target.trackId ||
        !isMusicAudibleNow()
      ) {
        return;
      }
      gameOverMusicDeferred = false;
      safeCall(() => sink.playMusic(target.trackId, { loop: target.loop }));
    }, delayMs);
    return;
  }

  safeCall(() => sink.playMusic(target.trackId, { loop: target.loop }));
  // If a trusted first click immediately switches screens (e.g. menu -> playing via "Devam Et"),
  // re-invoke unlock() while still in the same gesture so the new target track starts immediately.
  if (inTrustedGesture && sink.unlock) {
    safeCall(() => sink.unlock!());
  }
}
