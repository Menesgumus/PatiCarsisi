import type { BusinessLevelThreshold } from '@/types';

export const ECONOMY_CONFIG = {
  boardSize: 28,
  startingCash: 45,
  startingReputation: 0,
  startingBusinessLevel: 1,
  inventorySlotCount: 4,
  turnStartIncome: 3,
  startTilePassBonus: 12,
  restTileCashOption: 6,
  restTileReputationOption: 1,
  marketTileDiscount: 3,
  investmentTileDiscount: 4,
  pazarKuponuDiscount: 4,
  indirimKuponuDiscount: 5,
  businessAbilityDiscountAmount: 7,
  roundSupportMinRound: 2,
  roundSupportScoreDiffThreshold: 25,
  roundSupportCashAmount: 4,
  shopOfferCount: 3,
  maxPurchasesPerTurn: 1,
  maxDiscountRatio: 0.5,
  maxPermanentIncomeBonus: 6,
  maxPermanentStartPassBonus: 6,
  totalUpgradesCount: 24,
  upgradeScoreMultiplier: 0.6,
  reputationScoreMultiplier: 5,
  diceMin: 1,
  diceMax: 6,
  maxHistoryEntries: 100,
} as const;

export const BUSINESS_LEVEL_THRESHOLDS: readonly BusinessLevelThreshold[] = [
  { level: 1, name: 'Minik Dükkân', minUpgrades: 0, maxUpgrades: 1 },
  { level: 2, name: 'Mahalle Dükkânı', minUpgrades: 2, maxUpgrades: 3 },
  { level: 3, name: 'Popüler İşletme', minUpgrades: 4, maxUpgrades: 6 },
  { level: 4, name: 'Çarşının Gözdesi', minUpgrades: 7, maxUpgrades: 9 },
  { level: 5, name: 'Çarşının Yıldızı', minUpgrades: 10, maxUpgrades: null },
] as const;

export const CURRENCY_LABEL = 'PP';
export const CURRENCY_NAME = 'Pati Parası';

export const DEFAULT_PLAYER_NAMES = {
  mones: 'Mönes',
  pril: 'Pril',
} as const;
