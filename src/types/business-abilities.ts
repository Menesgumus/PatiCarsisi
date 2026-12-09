import type { BusinessId, PlayerId } from './player';

export type BusinessAbilityId =
  | 'sicak-ikram'
  | 'gunun-tatlisi'
  | 'bahar-buketi'
  | 'okuma-kulubu'
  | 'sabah-bereketi'
  | 'ozel-tasarim';

export type BusinessAbilityEffectType =
  | 'GAIN_RESOURCES'
  | 'UPGRADE_DISCOUNT'
  | 'SHOP_ITEM_DISCOUNT';

export type BusinessAbilityEffectParams =
  | { cash: number; reputation: number }
  | { discountAmount: number };

export interface BusinessAbilityDefinition {
  id: BusinessAbilityId;
  businessId: BusinessId;
  name: string;
  description: string;
  shortEffectLabel: string;
  effectType: BusinessAbilityEffectType;
  effectParams: BusinessAbilityEffectParams;
  allowedPhases: readonly ('SHOPPING')[];
  assetKey: string;
}

export interface BusinessAbilityUsageState {
  abilityUsed: boolean;
  usedAtTurnNumber: number | null;
  usedAtPersonalTurn: number | null;
  appliedEffectSummary: string | null;
}

export interface RoundSupportState {
  lastSupportEvaluatedRound: number;
  supportedPlayerId: PlayerId | null;
  supportAmount: number;
  scoreDifferenceBeforeSupport: number;
}
