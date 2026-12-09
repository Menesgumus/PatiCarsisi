export interface GameFeatureFlags {
  readonly upgradesEnabled: boolean;
}

export const GAME_FEATURE_FLAGS: GameFeatureFlags = {
  upgradesEnabled: true,
} as const;
