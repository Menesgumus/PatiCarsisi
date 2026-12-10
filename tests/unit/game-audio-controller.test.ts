import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialGameState, createSequenceRng } from '@/game-engine';
import {
  GAME_OVER_MUSIC_DELAY_MS,
  applyGameAudioPlan,
  attachGameAudioSink,
  detachGameAudioSink,
  isActionSuppressedByRehydration,
  isPawnStepSuppressedByRehydration,
  markLiveUserAction,
  markRehydratedAudioState,
  playGameSfx,
  syncGameMusicScene,
  type GameAudioSink,
} from '@/lib/audio/game-audio-controller';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import type { GameSetupConfig } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function createMockSink() {
  return {
    playSfx: vi.fn<GameAudioSink['playSfx']>(() => Promise.resolve(true)),
    playMusic: vi.fn<GameAudioSink['playMusic']>(() => true),
    stopMusic: vi.fn<GameAudioSink['stopMusic']>(),
    stopAllSfx: vi.fn<GameAudioSink['stopAllSfx']>(),
  };
}

afterEach(() => {
  vi.useRealTimers();
  useSettingsStore.setState({
    musicEnabled: true,
    sfxEnabled: true,
    animationsEnabled: true,
    musicVolume: 45,
    sfxVolume: 65,
    hydrated: true,
    settingsError: null,
  });
  useGameStore.setState({
    screen: 'menu',
    gameState: null,
    revision: 0,
    hasResumableSave: false,
    lastActionError: null,
  });
});

describe('Phase 6E.4 game audio controller', () => {
  it('deduplicates identical event keys while allowing distinct valid cues and handover cancellation', () => {
    const sink = createMockSink();
    const detach = attachGameAudioSink(sink);

    expect(playGameSfx('dice-roll', { dedupeKey: 'g1:roll:1' })).toBe(true);
    expect(playGameSfx('dice-roll', { dedupeKey: 'g1:roll:1' })).toBe(false);
    expect(playGameSfx('dice-roll', { dedupeKey: 'g1:roll:2' })).toBe(true);
    expect(sink.playSfx).toHaveBeenCalledTimes(2);

    applyGameAudioPlan({
      cancelPendingSfx: true,
      cues: [{ id: 'turn-handover', priority: 'normal', dedupeKey: 'g1:handover:1' }],
    });
    expect(sink.stopAllSfx).toHaveBeenCalledTimes(1);
    expect(sink.playSfx).toHaveBeenLastCalledWith('turn-handover', {
      priority: 'normal',
      cooldownMs: undefined,
      maxDelayMs: undefined,
    });

    // Strict Mode style stale detach does not clear a newer owner.
    const sink2 = createMockSink();
    const detach2 = attachGameAudioSink(sink2);
    detach();
    expect(playGameSfx('ui-click')).toBe(true);
    expect(sink2.playSfx).toHaveBeenCalledTimes(1);
    detach2();
  });

  it('prevents music restarts on identical scenes and manages cancellable GAME_OVER m06 delay', () => {
    vi.useFakeTimers();
    const sink = createMockSink();
    const detach = attachGameAudioSink(sink);

    syncGameMusicScene({ sceneKey: 'menu', trackId: 'm01', loop: true });
    syncGameMusicScene({ sceneKey: 'menu', trackId: 'm01', loop: true });
    expect(sink.playMusic).toHaveBeenCalledTimes(1);

    syncGameMusicScene({ sceneKey: 'gameplay', trackId: 'm02', loop: true });
    expect(sink.playMusic).toHaveBeenCalledTimes(2);

    // Live gameplay -> game-over with SFX audible delays m06 after stopping m02
    syncGameMusicScene({ sceneKey: 'game-over', trackId: 'm06', loop: false });
    expect(sink.stopMusic).toHaveBeenCalledTimes(1);
    expect(sink.playMusic).toHaveBeenCalledTimes(2);

    // Leaving game-over before delay cancels pending m06 completely
    syncGameMusicScene({ sceneKey: 'menu', trackId: 'm01', loop: true });
    vi.advanceTimersByTime(GAME_OVER_MUSIC_DELAY_MS + 100);
    expect(sink.playMusic).toHaveBeenCalledTimes(3);
    expect(sink.playMusic).toHaveBeenLastCalledWith('m01', { loop: true });

    // Muting music during GAME_OVER delay cancels timer
    syncGameMusicScene({ sceneKey: 'gameplay', trackId: 'm02', loop: true });
    syncGameMusicScene({ sceneKey: 'game-over', trackId: 'm06', loop: false });
    useSettingsStore.setState({ musicEnabled: false });
    vi.advanceTimersByTime(GAME_OVER_MUSIC_DELAY_MS + 100);
    expect(sink.playMusic).not.toHaveBeenCalledWith('m06', { loop: false });

    // When SFX is muted, GAME_OVER plays m06 immediately with zero celebration delay
    useSettingsStore.setState({ musicEnabled: true, sfxEnabled: false });
    syncGameMusicScene({ sceneKey: 'gameplay', trackId: 'm02', loop: true });
    syncGameMusicScene({ sceneKey: 'game-over', trackId: 'm06', loop: false });
    expect(sink.playMusic).toHaveBeenLastCalledWith('m06', { loop: false });

    detach();
  });

  it('suppresses automatic post-rehydration movement audio while preserving subsequent live interactions', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const postRoll = {
      ...base,
      phase: 'POST_ROLL' as const,
      turnFlags: { ...base.turnFlags, turnNumber: 3 },
    };

    markRehydratedAudioState(postRoll);
    expect(isActionSuppressedByRehydration(postRoll, 'BEGIN_MOVEMENT')).toBe(true);
    expect(isActionSuppressedByRehydration(postRoll, 'COMPLETE_MOVEMENT')).toBe(true);
    expect(isPawnStepSuppressedByRehydration(postRoll.gameId, 3)).toBe(true);
    expect(isActionSuppressedByRehydration(postRoll, 'BUY_SHOP_ITEM')).toBe(false);

    markLiveUserAction();
    expect(isActionSuppressedByRehydration(postRoll, 'COMPLETE_MOVEMENT')).toBe(false);
    expect(isPawnStepSuppressedByRehydration(postRoll.gameId, 3)).toBe(false);
  });

  it('isolates synchronous audio throws and async promise rejections from store gameplay', async () => {
    const brokenSink: GameAudioSink = {
      playSfx: vi.fn(() => Promise.reject(new Error('Decode crash'))),
      playMusic: vi.fn(() => {
        throw new Error('Media failure');
      }),
      stopMusic: vi.fn(() => {
        throw new Error('Stop failure');
      }),
      stopAllSfx: vi.fn(() => {
        throw new Error('StopAll failure');
      }),
    };
    const detach = attachGameAudioSink(brokenSink);

    useGameStore.getState().startNewGame(TEST_CONFIG);
    const res = useGameStore
      .getState()
      .dispatchAction({ type: 'ROLL_STARTING_DICE', actorId: 'mones' }, createSequenceRng([5]));

    expect(res.ok).toBe(true);
    expect(useGameStore.getState().gameState?.startingRoll.pendingRoll).toBe(5);
    expect(() => syncGameMusicScene({ sceneKey: 'menu', trackId: 'm01', loop: true })).not.toThrow();
    await Promise.resolve();
    detachGameAudioSink(brokenSink);
    detach();
  });

  it('allows repeated valid purchases/uses across distinct actions in the same turn', () => {
    const sink = createMockSink();
    const detach = attachGameAudioSink(sink);

    expect(playGameSfx('item-use', { dedupeKey: 'g1:item-use:1:inst-a' })).toBe(true);
    expect(playGameSfx('ability-activate', { dedupeKey: 'g1:ability:mones' })).toBe(true);
    expect(playGameSfx('upgrade-purchase', { dedupeKey: 'g1:buy-upgrade:1:up-1' })).toBe(true);
    expect(sink.playSfx).toHaveBeenCalledTimes(3);
    detach();
  });
});
