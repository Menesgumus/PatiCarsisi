import type { ItemId } from './items';
import type { PlayerId } from './player';

export type ChanceCardId =
  | 'S01'
  | 'S02'
  | 'S03'
  | 'S04'
  | 'S05'
  | 'S06'
  | 'S07'
  | 'S08'
  | 'S09'
  | 'S10'
  | 'S11'
  | 'S12'
  | 'S13'
  | 'S14'
  | 'S15'
  | 'S16'
  | 'S17'
  | 'S18'
  | 'S19'
  | 'S20'
  | 'S21'
  | 'S22'
  | 'S23'
  | 'S24'
  | 'S25'
  | 'S26'
  | 'S27'
  | 'S28'
  | 'S29'
  | 'S30'
  | 'S31'
  | 'S32'
  | 'S33'
  | 'S34'
  | 'S35'
  | 'S36'
  | 'S37'
  | 'S38'
  | 'S39'
  | 'S40';

export type RewardCardId =
  | 'R01'
  | 'R02'
  | 'R03'
  | 'R04'
  | 'R05'
  | 'R06'
  | 'R07'
  | 'R08'
  | 'R09'
  | 'R10'
  | 'R11'
  | 'R12';

export type CardId = ChanceCardId | RewardCardId;

export type CardDeckType = 'CHANCE' | 'REWARD';

export type CardCategory =
  | 'POSITIVE'
  | 'NEGATIVE'
  | 'CHOICE'
  | 'SHARED'
  | 'REWARD'
  | 'SPECIAL_EVENT';

export type CardEffect =
  | { type: 'GAIN_CASH'; amount: number }
  | { type: 'LOSE_CASH'; amount: number }
  | { type: 'GAIN_REPUTATION'; amount: number }
  | { type: 'LOSE_REPUTATION'; amount: number }
  | { type: 'GRANT_SPECIFIC_ITEM'; itemId: ItemId }
  | { type: 'GRANT_RANDOM_BASIC_ITEM'; empty: true }
  | { type: 'GRANT_SHOP_ITEM_DISCOUNT'; amount: number }
  | { type: 'GRANT_UPGRADE_DISCOUNT'; amount: number }
  | { type: 'BOTH_GAIN_CASH'; amount: number }
  | { type: 'BOTH_GAIN_REPUTATION'; amount: number }
  | { type: 'SPLIT_GAIN_CASH'; activeAmount: number; opponentAmount: number }
  | { type: 'ACTIVE_REP_OPPONENT_CASH'; activeReputation: number; opponentCash: number }
  | { type: 'TRANSFER_CASH_FROM_OPPONENT'; maxAmount: number };

export interface CardChoiceOption {
  id: string;
  label: string;
  effectSummary: string;
  effects: readonly CardEffect[];
  requiresMinReputation?: number;
}

export interface CardActiveVariant {
  description: string;
  effectLabel: string;
  effects: readonly CardEffect[];
  choices: readonly CardChoiceOption[];
}

export interface CardDefinition {
  id: CardId;
  name: string;
  description: string;
  effectLabel: string;
  deckType: CardDeckType;
  category: CardCategory;
  effects: readonly CardEffect[];
  choices: readonly CardChoiceOption[];
  phase3Override?: CardActiveVariant;
  assetKey: string;
  availability: 'ACTIVE' | 'PHASE_3_FALLBACK';
  hidesSecretItemInPublicLog?: boolean;
}

export interface PendingRewardItem {
  itemId: ItemId;
  sourceCardId: CardId;
  resolutionId: string;
}

export interface PendingCard {
  cardId: CardId;
  deckType: CardDeckType;
  gameId: string;
  actorId: PlayerId;
  turnNumber: number;
  resolutionId: string;
  revealState: 'FACE_DOWN' | 'REVEALED';
  selectedOptionId: string | null;
  pendingReward: PendingRewardItem | null;
  appliedEffects: string[];
  applied: boolean;
  usesLegacyPhase3Variant?: boolean;
  continuationPhase: 'SHOPPING';
}

export type SpecialEventId = 'flower-festival' | 'night-market';

export interface SpecialEventDefinition {
  id: SpecialEventId;
  tileIndex: 9 | 23;
  name: string;
  description: string;
  effectLabel: string;
  category: 'SPECIAL_EVENT';
  assetKey: SpecialEventId;
}
