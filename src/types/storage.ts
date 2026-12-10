import type { GameState } from './game';

export interface SaveEnvelope {
  schemaVersion: number;
  revision: number;
  tabId: string;
  savedAt: string;
  state: GameState;
}

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  animationsEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export type StorageErrorCode =
  | 'STORAGE_UNAVAILABLE'
  | 'QUOTA_EXCEEDED'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'MIGRATION_FAILED';

export type StorageResult<T> =
  | { ok: true; data: T }
  | { ok: false; errorCode: StorageErrorCode; message: string };
