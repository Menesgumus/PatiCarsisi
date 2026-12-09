export type ItemId =
  | 'sans-tilsimi'
  | 'cifte-zar'
  | 'tekrar-sansi'
  | 'indirim-kuponu'
  | 'pazar-kuponu'
  | 'tamir-cantasi'
  | 'sigorta-policesi'
  | 'semsiye'
  | 'reklam-brosuru'
  | 'musteri-cani'
  | 'kurabiye-kutusu'
  | 'altin-kurdele'
  | 'hediye-paketi'
  | 'pati-haritasi'
  | 'hizli-teslimat'
  | 'kestirme-bilet'
  | 'carsi-pasaportu'
  | 'ortak-ikram'
  | 'vitrin-cilasi'
  | 'takas-fisi';

export type ItemCategory =
  | 'DICE'
  | 'DEFENSE'
  | 'PREPARATION'
  | 'ECONOMY'
  | 'REPUTATION'
  | 'UPGRADE';

export type ItemUsagePhase =
  | 'PRE_ROLL'
  | 'POST_ROLL'
  | 'EXPENSE_RESPONSE'
  | 'SHOPPING';

export type ItemAvailability = 'ACTIVE' | 'DEFERRED_UPGRADES';

export type ItemEffectType =
  | 'ADJUST_DICE_DELTA'
  | 'ACTIVATE_DOUBLE_DICE'
  | 'REROLL_DICE_MANDATORY'
  | 'SET_DICE_VALUE'
  | 'ADJUST_DICE_RANGE'
  | 'REDUCE_EXPENSE'
  | 'ADD_TURN_MODIFIER'
  | 'SHOP_ITEM_DISCOUNT'
  | 'GAIN_REPUTATION'
  | 'GAIN_BOTH_REPUTATION'
  | 'GRANT_RANDOM_BASIC_ITEM'
  | 'DISCARD_OTHER_FOR_CASH'
  | 'UPGRADE_DISCOUNT'
  | 'UPGRADE_REPUTATION_BONUS';

export type ItemEffectParams =
  | { deltas: readonly number[] }
  | { diceCount: number }
  | { allowedValues: readonly number[] }
  | { maxReduction: number; sources: readonly ('TILE' | 'CARD')[] }
  | { modifierKey: 'incomeTileCashBonus' | 'incomeTileReputationBonus' | 'startPassBonus'; amount: number }
  | { discountAmount: number }
  | { reputationAmount: number }
  | { pool: readonly ItemId[] }
  | { cashGain: number }
  | { empty?: true };

export interface ItemDefinition {
  id: ItemId;
  name: string;
  description: string;
  price: number;
  category: ItemCategory;
  allowedPhases: readonly ItemUsagePhase[];
  usageWindowLabel: string;
  effectType: ItemEffectType;
  effectParams: ItemEffectParams;
  assetKey: string;
  availability: ItemAvailability;
  isConsumable: boolean;
}

export type ItemUseChoice =
  | { targetDiceValue: number }
  | { targetInstanceId: string };

export interface ItemUsabilityResult {
  usable: boolean;
  reason: string | null;
}
