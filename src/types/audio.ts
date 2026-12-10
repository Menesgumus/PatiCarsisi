export type AudioPriority = 'low' | 'normal' | 'high';

export type AudioAsset =
  | { kind: 'sfx' | 'music'; status: 'planned' }
  | { kind: 'sfx' | 'music'; status: 'test-fixture' | 'available'; url: string };

export interface SfxOptions {
  priority?: AudioPriority;
  cooldownMs?: number;
  maxDelayMs?: number;
}

export interface MusicOptions {
  loop?: boolean;
}
