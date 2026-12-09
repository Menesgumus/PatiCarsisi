export type UpgradeId =
  | 'U01'
  | 'U02'
  | 'U03'
  | 'U04'
  | 'U05'
  | 'U06'
  | 'U07'
  | 'U08'
  | 'U09'
  | 'U10'
  | 'U11'
  | 'U12'
  | 'U13'
  | 'U14'
  | 'U15'
  | 'U16'
  | 'U17'
  | 'U18'
  | 'U19'
  | 'U20'
  | 'U21'
  | 'U22'
  | 'U23'
  | 'U24';

export type UpgradeCategory =
  | 'BRAND'
  | 'DECOR'
  | 'COMFORT'
  | 'EFFICIENCY'
  | 'PREMIUM';

export type UpgradeInstantEffect = {
  type: 'GAIN_REPUTATION';
  amount: number;
};

export type UpgradePassiveEffect =
  | { type: 'INCOME_TILE_CASH_BONUS'; amount: number }
  | { type: 'START_PASS_CASH_BONUS'; amount: number }
  | { type: 'EXPENSE_TILE_REDUCTION'; amount: number }
  | { type: 'SHOP_ITEM_DISCOUNT'; amount: number }
  | { type: 'TURN_START_CASH_BONUS'; amount: number }
  | { type: 'PERIODIC_REPUTATION'; everyPersonalTurns: number; amount: number }
  | { type: 'SPECIAL_EVENT_CASH_BONUS'; amount: number };

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  effectSummary: string;
  category: UpgradeCategory;
  basePrice: number;
  instantEffects: readonly UpgradeInstantEffect[];
  passiveEffects: readonly UpgradePassiveEffect[];
  assetKey: string;
}

export interface PurchasedUpgradeRecord {
  upgradeId: UpgradeId;
  paidPrice: number;
  acquiredTurnNumber: number;
  acquiredPersonalTurn: number;
  lastTriggeredPersonalTurn: number;
}

export interface UpgradeOffer {
  offerId: string;
  upgradeId: UpgradeId;
  purchased: boolean;
  paidPrice?: number;
}

export interface BusinessPassiveSummary {
  rawIncomeTileBonus: number;
  effectiveIncomeTileBonus: number;
  incomeBonusCapped: boolean;
  rawStartPassBonus: number;
  effectiveStartPassBonus: number;
  startPassBonusCapped: boolean;
  expenseTileReduction: number;
  shopItemDiscount: number;
  turnStartCashBonus: number;
  hasCashAutomation: boolean;
  hasLoyaltySystem: boolean;
  loyaltyNextTriggerInTurns: number | null;
  specialEventCashBonus: number;
}

export interface UpgradePriceCalculation {
  basePrice: number;
  investmentDiscount: number;
  cardUpgradeDiscount: number;
  abilityDiscount: number;
  couponDiscount: number;
  maxAllowedDiscount: number;
  totalDiscount: number;
  finalPrice: number;
  abilityProvidesExtraBenefit: boolean;
  couponProvidesExtraBenefit: boolean;
}

export interface UpgradeEffectiveGainPreview {
  lines: string[];
  partiallyCapped: boolean;
  fullyCappedWithNoOtherEffect: boolean;
}
