'use client';

import { create } from 'zustand';
import { DEFAULT_GAME_SETTINGS, loadSettings, saveSettings } from '@/lib/storage/persistence';
import { normalizeVolume } from '@/lib/storage/settings-defaults';
import type { GameSettings } from '@/types';

interface SettingsStoreState extends GameSettings {
  hydrated: boolean;
  settingsError: string | null;
  hydrateSettings: () => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  setMusicVolume: (volume: number) => void;
  setSfxVolume: (volume: number) => void;
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => {
  function updateSettings(patch: Partial<GameSettings>) {
    const { musicEnabled, sfxEnabled, animationsEnabled, musicVolume, sfxVolume } = get();
    const next = { musicEnabled, sfxEnabled, animationsEnabled, musicVolume, sfxVolume, ...patch };
    const result = saveSettings(next);
    set({ ...next, settingsError: result.ok ? null : result.message });
  }

  return {
    ...DEFAULT_GAME_SETTINGS,
    hydrated: false,
    settingsError: null,
    hydrateSettings: () => set({ ...loadSettings(), hydrated: true, settingsError: null }),
    setMusicEnabled: (musicEnabled) => updateSettings({ musicEnabled }),
    setSfxEnabled: (sfxEnabled) => updateSettings({ sfxEnabled }),
    setAnimationsEnabled: (animationsEnabled) => updateSettings({ animationsEnabled }),
    setMusicVolume: (volume) => updateSettings({
      musicVolume: normalizeVolume(volume, DEFAULT_GAME_SETTINGS.musicVolume),
    }),
    setSfxVolume: (volume) => updateSettings({
      sfxVolume: normalizeVolume(volume, DEFAULT_GAME_SETTINGS.sfxVolume),
    }),
    resetSettings: () => updateSettings(DEFAULT_GAME_SETTINGS),
  };
});
