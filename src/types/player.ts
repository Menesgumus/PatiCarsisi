import type { BusinessAbilityUsageState } from './business-abilities';
import type { ItemId } from './items';
import type { PurchasedUpgradeRecord } from './upgrades';

export type PlayerId = 'mones' | 'pril';

export type CharacterId =
  | 'tarcin'
  | 'pamuk'
  | 'zeytin'
  | 'misket'
  | 'karamel'
  | 'gece';

export type BusinessId =
  | 'pati-kafe'
  | 'miyav-pastanesi'
  | 'cicekli-pati'
  | 'minik-kitapci'
  | 'balikci-tezgahi'
  | 'pati-butik';

export interface BusinessState {
  id: BusinessId;
  level: number;
  purchasedUpgrades: PurchasedUpgradeRecord[];
  purchasedUpgradeIds: string[];
  totalUpgradeInvestment: number;
  activePassiveIds: string[];
  signatureAbility: BusinessAbilityUsageState;
}

export type ItemAcquireSource = 'STARTER' | 'SHOP' | 'REWARD';

export interface InventoryItemInstance {
  instanceId: string;
  itemId: ItemId;
  acquiredAtRound: number;
  acquiredAtTurnNumber: number;
  acquiredSource: ItemAcquireSource;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  characterId: CharacterId;
  business: BusinessState;
  cash: number;
  reputation: number;
  position: number;
  inventory: (InventoryItemInstance | null)[];
  turnsCompleted: number;
}

export interface ScoreBreakdown {
  cash: number;
  reputation: number;
  reputationScore: number;
  totalUpgradeInvestment: number;
  businessValue: number;
  totalScore: number;
}
