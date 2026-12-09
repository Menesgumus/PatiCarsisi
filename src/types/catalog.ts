import type { BusinessId, CharacterId } from './player';

export type GameModeId = 'quick' | 'classic' | 'grand' | 'endless';

export interface GameModeDefinition {
  id: GameModeId;
  title: string;
  subtitle: string;
  maxRounds: number | null;
  description: string;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  visualIdentity: string;
  description: string;
  accentColor: string;
}

export interface BusinessDefinition {
  id: BusinessId;
  name: string;
  description: string;
  specialAbilityName: string;
  specialAbilityDescription: string;
  baseLevel: number;
  initialPurchasedUpgrades: string[];
  initialPassiveBonuses: string[];
  accentColor: string;
}

export interface BusinessLevelThreshold {
  level: number;
  name: string;
  minUpgrades: number;
  maxUpgrades: number | null;
}

export interface BusinessLevelInfo {
  level: number;
  levelName: string;
  currentUpgrades: number;
  minUpgrades: number;
  nextLevelThreshold: number | null;
  remainingForNextLevel: number;
  progressPercent: number;
  isMaxLevel: boolean;
  totalCatalogUpgrades: number;
  isAllUpgradesCompleted: boolean;
}
