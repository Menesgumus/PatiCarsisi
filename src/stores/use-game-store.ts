'use client';

import { create } from 'zustand';
import {
  createInitialGameState,
  defaultRng,
  dispatchGameAction,
  rehydrateGameState,
  type RngProvider,
} from '@/game-engine';
import { SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import {
  applyGameAudioPlan,
  isActionSuppressedByRehydration,
  markLiveUserAction,
  markRehydratedAudioState,
} from '@/lib/audio/game-audio-controller';
import { planGameAudioForAction } from '@/lib/audio/game-audio-events';
import {
  clearSavedGame,
  loadSaveEnvelope,
  saveGameState,
} from '@/lib/storage/persistence';
import type { EngineResult, GameAction, GameSetupConfig, GameState } from '@/types';

export type AppScreen = 'menu' | 'setup' | 'playing';

function generateTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isResumableState(state: GameState | null): boolean {
  if (!state) return false;
  return state.phase !== 'SETUP' && state.phase !== 'GAME_OVER';
}

interface GameStoreState {
  screen: AppScreen;
  tabId: string;
  revision: number;
  gameState: GameState | null;
  hydrated: boolean;
  hasResumableSave: boolean;
  saveError: string | null;
  storageNotice: string | null;
  multiTabConflict: boolean;
  lastActionError: string | null;

  hydrateFromStorage: () => () => void;
  openMenu: () => void;
  openSetup: () => void;
  startNewGame: (config: GameSetupConfig) => void;
  resumeSavedGame: () => void;
  dispatchAction: (action: GameAction, rng?: RngProvider) => EngineResult;
  clearSavedData: () => void;
  syncFromExternalTab: () => void;
  dismissSaveError: () => void;
  dismissStorageNotice: () => void;
  dismissActionError: () => void;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'menu',
  tabId: generateTabId(),
  revision: 0,
  gameState: null,
  hydrated: false,
  hasResumableSave: false,
  saveError: null,
  storageNotice: null,
  multiTabConflict: false,
  lastActionError: null,

  hydrateFromStorage: () => {
    const loaded = loadSaveEnvelope();

    if (!loaded.ok) {
      markRehydratedAudioState(null);
      set({
        hydrated: true,
        gameState: null,
        hasResumableSave: false,
        storageNotice:
          loaded.errorCode === 'INVALID_JSON' ||
          loaded.errorCode === 'INVALID_SCHEMA' ||
          loaded.errorCode === 'MIGRATION_FAILED'
            ? loaded.message
            : null,
        saveError:
          loaded.errorCode === 'STORAGE_UNAVAILABLE' ? loaded.message : null,
      });
    } else if (loaded.data) {
      const safeState = rehydrateGameState(loaded.data.state);
      const changedByRehydrate = safeState !== loaded.data.state;
      let nextRevision = loaded.data.revision;
      let saveErr: string | null = null;

      if (changedByRehydrate) {
        nextRevision += 1;
        const persisted = saveGameState(safeState, nextRevision, get().tabId);
        if (!persisted.ok) {
          saveErr = persisted.message;
        }
      }

      markRehydratedAudioState(safeState);
      set({
        hydrated: true,
        gameState: safeState,
        revision: nextRevision,
        hasResumableSave: isResumableState(safeState),
        saveError: saveErr,
        storageNotice: null,
        multiTabConflict: false,
      });
    } else {
      markRehydratedAudioState(null);
      set({
        hydrated: true,
        gameState: null,
        revision: 0,
        hasResumableSave: false,
        storageNotice: null,
      });
    }

    if (typeof window === 'undefined') {
      return () => undefined;
    }

    const onStorageChange = (event: StorageEvent) => {
      if (event.key !== SAVE_STORAGE_KEY) return;
      const latest = loadSaveEnvelope();
      if (latest.ok && latest.data && latest.data.tabId !== get().tabId) {
        set({
          multiTabConflict: true,
          storageNotice:
            'Başka bir tarayıcı sekmesinde kayıt güncellendi. Çakışmayı önlemek için güncel kaydı yükleyebilirsiniz.',
        });
      }
    };

    window.addEventListener('storage', onStorageChange);
    return () => {
      window.removeEventListener('storage', onStorageChange);
    };
  },

  openMenu: () => {
    const current = get().gameState;
    set({
      screen: 'menu',
      hasResumableSave: isResumableState(current),
      lastActionError: null,
    });
  },

  openSetup: () => {
    set({
      screen: 'setup',
      lastActionError: null,
    });
  },

  startNewGame: (config) => {
    markLiveUserAction();
    const initial = createInitialGameState(config);
    const nextRevision = get().revision + 1;
    const saved = saveGameState(initial, nextRevision, get().tabId);

    set({
      screen: 'playing',
      gameState: initial,
      revision: nextRevision,
      hasResumableSave: isResumableState(initial),
      saveError: saved.ok ? null : saved.message,
      multiTabConflict: false,
      lastActionError: null,
    });
  },

  resumeSavedGame: () => {
    const current = get().gameState;
    if (isResumableState(current)) {
      markRehydratedAudioState(current);
      set({ screen: 'playing', lastActionError: null });
      return;
    }

    const loaded = loadSaveEnvelope();
    if (loaded.ok && loaded.data && isResumableState(loaded.data.state)) {
      const safeState = rehydrateGameState(loaded.data.state);
      markRehydratedAudioState(safeState);
      set({
        screen: 'playing',
        gameState: safeState,
        revision: loaded.data.revision,
        hasResumableSave: isResumableState(safeState),
        lastActionError: null,
      });
    }
  },

  dispatchAction: (action, rng = defaultRng) => {
    const current = get().gameState;
    if (!current) {
      return {
        ok: false,
        errorCode: 'INVALID_PHASE',
        reason: 'Aktif bir oyun oturumu bulunamadı.',
      };
    }

    const suppressed = isActionSuppressedByRehydration(current, action.type);
    if (!suppressed) {
      markLiveUserAction();
    }

    const result = dispatchGameAction(current, action, rng);
    if (!result.ok) {
      set({ lastActionError: result.reason });
      if (!suppressed) {
        try {
          applyGameAudioPlan(planGameAudioForAction(current, action, result));
        } catch {
          // Audio errors must never disrupt gameplay or error handling.
        }
      }
      return result;
    }

    const nextRevision = get().revision + 1;
    const persisted = saveGameState(result.state, nextRevision, get().tabId);

    set({
      gameState: result.state,
      revision: nextRevision,
      hasResumableSave: isResumableState(result.state),
      saveError: persisted.ok ? null : persisted.message,
      lastActionError: null,
    });

    if (suppressed) {
      if (
        action.type === 'COMPLETE_MOVEMENT' ||
        action.type === 'COMPLETE_STARTING_ROLL_ANIMATION'
      ) {
        markLiveUserAction();
      }
    } else {
      try {
        applyGameAudioPlan(planGameAudioForAction(current, action, result));
      } catch {
        // Audio errors must never disrupt gameplay or persistence.
      }
    }

    return result;
  },

  clearSavedData: () => {
    const res = clearSavedGame();
    set({
      gameState: null,
      hasResumableSave: false,
      revision: 0,
      multiTabConflict: false,
      saveError: res.ok ? null : res.message,
    });
  },

  syncFromExternalTab: () => {
    const loaded = loadSaveEnvelope();
    if (!loaded.ok) {
      markRehydratedAudioState(null);
      set({
        multiTabConflict: false,
        storageNotice: loaded.message,
      });
      return;
    }

    if (!loaded.data) {
      set({
        screen: 'menu',
        gameState: null,
        hasResumableSave: false,
        multiTabConflict: false,
        storageNotice: 'Diğer sekmede kayıt temizlendi.',
      });
      return;
    }

    const safeState = rehydrateGameState(loaded.data.state);
    markRehydratedAudioState(safeState);
    set({
      gameState: safeState,
      revision: loaded.data.revision,
      hasResumableSave: isResumableState(safeState),
      multiTabConflict: false,
      storageNotice: null,
      screen: isResumableState(safeState) ? 'playing' : 'menu',
    });
  },

  dismissSaveError: () => set({ saveError: null }),
  dismissStorageNotice: () => set({ storageNotice: null, multiTabConflict: false }),
  dismissActionError: () => set({ lastActionError: null }),
}));
