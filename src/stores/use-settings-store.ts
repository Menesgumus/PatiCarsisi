'use client';

import { create } from 'zustand';
import {
  DEFAULT_GAME_SETTINGS,
  loadSettings,
  saveSettings,
} from '@/lib/storage/persistence';
import type { GameSettings } from '@/types';

interface SettingsStoreState extends GameSettings {
  hydrated: boolean;
  settingsError: string | null;
  hydrateSettings: () => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  ...DEFAULT_GAME_SETTINGS,
  hydrated: false,
  settingsError: null,

  hydrateSettings: () => {
    const loaded = loadSettings();
    set({ ...loaded, hydrated: true, settingsError: null });
  },

  setMusicEnabled: (musicEnabled) => {
    const next: GameSettings = {
      musicEnabled,
      sfxEnabled: get().sfxEnabled,
      animationsEnabled: get().animationsEnabled,
    };
    const res = saveSettings(next);
    set({
      musicEnabled,
      settingsError: res.ok ? null : res.message,
    });
  },

  setSfxEnabled: (sfxEnabled) => {
    const next: GameSettings = {
      musicEnabled: get().musicEnabled,
      sfxEnabled,
      animationsEnabled: get().animationsEnabled,
    };
    const res = saveSettings(next);
    set({
      sfxEnabled,
      settingsError: res.ok ? null : res.message,
    });
  },

  setAnimationsEnabled: (animationsEnabled) => {
    const next: GameSettings = {
      musicEnabled: get().musicEnabled,
      sfxEnabled: get().sfxEnabled,
      animationsEnabled,
    };
    const res = saveSettings(next);
    set({
      animationsEnabled,
      settingsError: res.ok ? null : res.message,
    });
  },

  resetSettings: () => {
    const res = saveSettings(DEFAULT_GAME_SETTINGS);
    set({
      ...DEFAULT_GAME_SETTINGS,
      settingsError: res.ok ? null : res.message,
    });
  },
}));
