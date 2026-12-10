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

export const AUDIO_ASSETS: Readonly<Record<SfxId | MusicId, AudioAsset>> = {
  'ui-click': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/ui/ui-click.wav' },
  'ui-select': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/ui/ui-select.wav' },
  'ui-confirm': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/ui/ui-confirm.wav' },
  'ui-back': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/ui/ui-back.wav' },
  'ui-error': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/ui/ui-error.wav' },
  'dice-roll': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/board/dice-roll.wav' },
  'dice-land': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/board/dice-land.wav' },
  'token-step': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/board/token-step.wav' },
  'token-arrive': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/board/token-arrive.wav' },
  'turn-handover': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/board/turn-handover.wav' },
  'start-tile-pass': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/board/start-tile-pass.wav' },
  'coin-gain': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/economy/coin-gain.wav' },
  'coin-spend': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/economy/coin-spend.wav' },
  'reputation-gain': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/economy/reputation-gain.wav' },
  'shop-open': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/economy/shop-open.wav' },
  'discount-applied': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/economy/discount-applied.wav' },
  'round-support': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/economy/round-support.wav' },
  'card-draw': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/cards/card-draw.wav' },
  'card-reveal': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/cards/card-reveal.wav' },
  'card-positive': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/cards/card-positive.wav' },
  'card-negative': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/cards/card-negative.wav' },
  'flower-festival': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/cards/flower-festival.wav' },
  'night-market': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/cards/night-market.wav' },
  'item-use': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/item-use.wav' },
  'ability-activate': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/ability-activate.wav' },
  'upgrade-purchase': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/upgrade-purchase.wav' },
  'level-up': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/level-up.wav' },
  'game-start': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/game-start.wav' },
  'game-victory': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/game-victory.wav' },
  'game-draw': { kind: 'sfx', status: 'available', url: '/assets/sounds/sfx/progression/game-draw.wav' },
  'm01': { kind: 'music', status: 'available', url: '/assets/sounds/music/m01.ogg' },
  'm02': { kind: 'music', status: 'available', url: '/assets/sounds/music/m02.mp3' },
  'm03': { kind: 'music', status: 'available', url: '/assets/sounds/music/m03.ogg' },
  'm04': { kind: 'music', status: 'available', url: '/assets/sounds/music/m04.mp3' },
  'm05': { kind: 'music', status: 'available', url: '/assets/sounds/music/m05.ogg' },
  'm06': { kind: 'music', status: 'available', url: '/assets/sounds/music/m06.mp3' },
};
