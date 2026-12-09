import type { CardId } from './cards';
import type { ItemId } from './items';
import type { PlayerId } from './player';
import type { UpgradeOffer } from './upgrades';

export type ExpenseSource = 'TILE' | 'CARD';

export interface PendingExpense {
  id: string;
  source: ExpenseSource;
  tileIndex: number;
  tileName: string;
  baseAmount: number;
  startPassBonusAwarded: number;
  cardId?: CardId;
  resolutionId?: string;
}

export interface TurnModifiers {
  doubleDiceActive: boolean;
  incomeTileCashBonus: number;
  incomeTileReputationBonus: number;
  startPassBonus: number;
  marketItemDiscount: number;
  cardItemDiscount: number;
  upgradeDiscount: number;
  investmentUpgradeDiscount: number;
}

export interface DiceRollState {
  originalRoll: number | null;
  effectiveRoll: number | null;
  doubleDiceOptions: [number, number] | null;
  modifiedByItemId: ItemId | null;
}

export interface ShopOffer {
  offerId: string;
  itemId: ItemId;
  purchased: boolean;
  paidPrice?: number;
}

export interface ShopState {
  generatedForTurn: number;
  offers: ShopOffer[];
  upgradeOffers: UpgradeOffer[];
  upgradeOffersInitialized: boolean;
  upgradeOffersOwnerId: PlayerId | null;
  purchasesUsedThisTurn: number;
  maxPurchasesPerTurn: number;
}

export interface PriceCalculation {
  basePrice: number;
  marketDiscount: number;
  cardDiscount: number;
  permanentItemDiscount: number;
  abilityDiscount: number;
  couponDiscount: number;
  maxAllowedDiscount: number;
  totalDiscount: number;
  finalPrice: number;
  abilityProvidesExtraBenefit: boolean;
  couponProvidesExtraBenefit: boolean;
}

export interface ExpenseCalculation {
  baseAmount: number;
  currentCash: number;
  payableWithoutDefense: number;
  maxReduction: number;
  reducedAmount: number;
  finalPayable: number;
  actualSavings: number;
  cashAfterDefense: number;
  cashWithoutDefense: number;
}
