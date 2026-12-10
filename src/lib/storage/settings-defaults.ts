import type { GameSettings } from '@/types/storage';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  animationsEnabled: true,
  musicVolume: 45,
  sfxVolume: 65,
};

export function normalizeVolume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value)
    : fallback;
}
