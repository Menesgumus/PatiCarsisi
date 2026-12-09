import type { GameSettings, GameState, SaveEnvelope, StorageResult } from '@/types';
import {
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from './keys';
import { migrateSaveEnvelope } from './migration';
import { validateGameSettings } from './validator';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function resolveStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  animationsEnabled: true,
};

export function loadSaveEnvelope(
  customStorage?: StorageLike,
): StorageResult<SaveEnvelope | null> {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return {
      ok: false,
      errorCode: 'STORAGE_UNAVAILABLE',
      message: 'Tarayıcı depolama alanına erişilemiyor.',
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return {
      ok: false,
      errorCode: 'STORAGE_UNAVAILABLE',
      message: 'Kayıt okunurken tarayıcı depolama hatası oluştu.',
    };
  }

  if (raw === null) {
    return { ok: true, data: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_JSON',
      message: 'Kayıt dosyası bozuk olduğu için yüklenemedi; mevcut kayıt silinmedi.',
    };
  }

  const migrationResult = migrateSaveEnvelope(parsed);
  if (!migrationResult.ok) {
    if (!migrationResult.isLegacyMigrationError) {
      return {
        ok: false,
        errorCode: 'INVALID_SCHEMA',
        message: migrationResult.message,
      };
    }

    return {
      ok: false,
      errorCode: 'MIGRATION_FAILED',
      message: migrationResult.message,
    };
  }

  if (migrationResult.migrated) {
    try {
      storage.setItem(
        SAVE_STORAGE_KEY,
        JSON.stringify(migrationResult.envelope),
      );
    } catch {
      // Non-fatal: in-memory migrated state still works.
    }
  }

  return { ok: true, data: migrationResult.envelope };
}

export function saveGameState(
  state: GameState,
  revision: number,
  tabId: string,
  customStorage?: StorageLike,
): StorageResult<SaveEnvelope> {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return {
      ok: false,
      errorCode: 'STORAGE_UNAVAILABLE',
      message: 'Otomatik kayıt kapalı: tarayıcı depolama alanı kullanılamıyor.',
    };
  }

  const envelope: SaveEnvelope = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    revision,
    tabId,
    savedAt: new Date().toISOString(),
    state,
  };

  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true, data: envelope };
  } catch {
    return {
      ok: false,
      errorCode: 'QUOTA_EXCEEDED',
      message:
        'Otomatik kayıt kaydedilemedi. Oyun bellekte devam ediyor ancak sayfa yenilenirse kaybolabilir.',
    };
  }
}

export function clearSavedGame(customStorage?: StorageLike): StorageResult<null> {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return {
      ok: false,
      errorCode: 'STORAGE_UNAVAILABLE',
      message: 'Tarayıcı depolama alanına erişilemiyor.',
    };
  }

  try {
    storage.removeItem(SAVE_STORAGE_KEY);
    return { ok: true, data: null };
  } catch {
    return {
      ok: false,
      errorCode: 'STORAGE_UNAVAILABLE',
      message: 'Kayıt temizlenemedi.',
    };
  }
}

export function loadSettings(customStorage?: StorageLike): GameSettings {
  const storage = resolveStorage(customStorage);
  if (!storage) return DEFAULT_GAME_SETTINGS;

  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_GAME_SETTINGS;
    const parsed = JSON.parse(raw);
    return validateGameSettings(parsed) ?? DEFAULT_GAME_SETTINGS;
  } catch {
    return DEFAULT_GAME_SETTINGS;
  }
}

export function saveSettings(
  settings: GameSettings,
  customStorage?: StorageLike,
): StorageResult<GameSettings> {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return {
      ok: false,
      errorCode: 'STORAGE_UNAVAILABLE',
      message: 'Ayarlar tarayıcıya kaydedilemedi.',
    };
  }

  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    return { ok: true, data: settings };
  } catch {
    return {
      ok: false,
      errorCode: 'QUOTA_EXCEEDED',
      message: 'Ayarlar depolama alanına yazılamadı.',
    };
  }
}
