import type { AudioAsset } from '@/types/audio';

export const SFX_IDS = [
  'ui-click', 'ui-select', 'ui-confirm', 'ui-back', 'ui-error',
  'dice-roll', 'dice-land', 'token-step', 'token-arrive', 'turn-handover', 'start-tile-pass',
  'coin-gain', 'coin-spend', 'reputation-gain', 'shop-open', 'discount-applied', 'round-support',
  'card-draw', 'card-reveal', 'card-positive', 'card-negative', 'flower-festival', 'night-market',
  'item-use', 'ability-activate', 'upgrade-purchase', 'level-up', 'game-start', 'game-victory', 'game-draw',
] as const;

export const MUSIC_IDS = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06'] as const;
export type SfxId = (typeof SFX_IDS)[number];
export type MusicId = (typeof MUSIC_IDS)[number];
export type SfxAssetId = SfxId | 'fixture-sfx';
export type MusicAssetId = MusicId | 'fixture-music';
export type AudioCatalog = Partial<Record<SfxAssetId | MusicAssetId, AudioAsset>>;

const plannedSfx = { kind: 'sfx', status: 'planned' } as const;
const plannedMusic = { kind: 'music', status: 'planned' } as const;

export const AUDIO_ASSETS: Readonly<Record<SfxId | MusicId, AudioAsset>> = {
  ...Object.fromEntries(SFX_IDS.map((id) => [id, plannedSfx])) as Record<SfxId, AudioAsset>,
  ...Object.fromEntries(MUSIC_IDS.map((id) => [id, plannedMusic])) as Record<MusicId, AudioAsset>,
};
