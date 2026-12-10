import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SETTINGS_STORAGE_KEY, SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import { DEFAULT_GAME_SETTINGS, loadSettings } from '@/lib/storage/persistence';
import { useSettingsStore } from '@/stores/use-settings-store';

const legacy = { musicEnabled: false, sfxEnabled: true, animationsEnabled: false };
const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
  removeItem: (key: string) => { values.delete(key); },
};

beforeEach(() => {
  values.clear();
  vi.stubGlobal('window', { localStorage: storage });
});
afterEach(() => vi.unstubAllGlobals());

it('hydrates an old record without enabling muted music or rewriting the save', () => {
  const raw = JSON.stringify(legacy);
  values.set(SETTINGS_STORAGE_KEY, raw);
  useSettingsStore.getState().hydrateSettings();
  expect(useSettingsStore.getState()).toMatchObject({
    ...legacy, hydrated: true, musicVolume: 45, sfxVolume: 65,
  });
  expect(values.get(SETTINGS_STORAGE_KEY)).toBe(raw);
});

it('normalizes volume fields independently and preserves a real zero', () => {
  values.set(SETTINGS_STORAGE_KEY, JSON.stringify({ ...legacy, musicVolume: 0, sfxVolume: 121 }));
  expect(loadSettings()).toEqual({ ...legacy, musicVolume: 0, sfxVolume: 65 });
  values.set(SETTINGS_STORAGE_KEY, JSON.stringify({ ...legacy, musicVolume: '21', sfxVolume: 12.8 }));
  expect(loadSettings()).toEqual({ ...legacy, musicVolume: 45, sfxVolume: 13 });
});

it('preserves all other preferences through each setter, mute, hydration and reset', () => {
  values.set(SAVE_STORAGE_KEY, 'existing match');
  const settings = useSettingsStore.getState();
  settings.hydrateSettings();
  settings.setMusicVolume(34);
  settings.setSfxVolume(22);
  settings.setMusicEnabled(false);
  settings.setSfxEnabled(false);
  settings.setAnimationsEnabled(false);
  settings.hydrateSettings();
  expect(useSettingsStore.getState()).toMatchObject({
    musicEnabled: false, sfxEnabled: false, animationsEnabled: false, musicVolume: 34, sfxVolume: 22,
  });
  settings.setMusicEnabled(true);
  expect(useSettingsStore.getState().musicVolume).toBe(34);
  settings.resetSettings();
  expect(loadSettings()).toEqual(DEFAULT_GAME_SETTINGS);
  expect(values.get(SAVE_STORAGE_KEY)).toBe('existing match');
});

it('reports write failure while keeping the new setting for the current session', () => {
  useSettingsStore.getState().hydrateSettings();
  storage.setItem.mockImplementationOnce(() => { throw new Error('Storage quota'); });
  useSettingsStore.getState().setSfxVolume(12);
  expect(useSettingsStore.getState()).toMatchObject({
    sfxVolume: 12, musicVolume: 45, settingsError: 'Ayarlar depolama alanına yazılamadı.',
  });
  expect(values.has(SETTINGS_STORAGE_KEY)).toBe(false);
});
