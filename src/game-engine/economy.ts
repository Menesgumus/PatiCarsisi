import { BUSINESS_LEVEL_THRESHOLDS, ECONOMY_CONFIG } from '@/game-data/economy';
import type { BusinessLevelInfo, PlayerState, ScoreBreakdown } from '@/types';

export function clampNonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

export function applyCashDelta(
  currentCash: number,
  delta: number,
): { nextCash: number; appliedDelta: number } {
  const safeCurrent = clampNonNegative(currentCash);
  const nextCash = clampNonNegative(safeCurrent + delta);
  return {
    nextCash,
    appliedDelta: nextCash - safeCurrent,
  };
}

export function applyReputationDelta(
  currentReputation: number,
  delta: number,
): { nextReputation: number; appliedDelta: number } {
  const safeCurrent = clampNonNegative(currentReputation);
  const nextReputation = clampNonNegative(safeCurrent + delta);
  return {
    nextReputation,
    appliedDelta: nextReputation - safeCurrent,
  };
}

export function calculateBusinessValue(totalUpgradeInvestment: number): number {
  return Math.floor(
    clampNonNegative(totalUpgradeInvestment) * ECONOMY_CONFIG.upgradeScoreMultiplier,
  );
}

export function getScoreBreakdown(player: PlayerState): ScoreBreakdown {
  const cash = clampNonNegative(player.cash);
  const reputation = clampNonNegative(player.reputation);
  const reputationScore = reputation * ECONOMY_CONFIG.reputationScoreMultiplier;
  const totalUpgradeInvestment = clampNonNegative(player.business.totalUpgradeInvestment);
  const businessValue = calculateBusinessValue(totalUpgradeInvestment);

  return {
    cash,
    reputation,
    reputationScore,
    totalUpgradeInvestment,
    businessValue,
    totalScore: cash + businessValue + reputationScore,
  };
}

export function calculatePlayerScore(player: PlayerState): number {
  return getScoreBreakdown(player).totalScore;
}

export function getBusinessLevelInfo(upgradeCount: number): BusinessLevelInfo {
  const count = clampNonNegative(upgradeCount);

  const matched =
    BUSINESS_LEVEL_THRESHOLDS.find(
      (tier) =>
        count >= tier.minUpgrades &&
        (tier.maxUpgrades === null || count <= tier.maxUpgrades),
    ) ?? BUSINESS_LEVEL_THRESHOLDS[BUSINESS_LEVEL_THRESHOLDS.length - 1]!;

  if (matched.maxUpgrades === null) {
    return {
      level: matched.level,
      levelName: matched.name,
      currentUpgrades: count,
      minUpgrades: matched.minUpgrades,
      nextLevelThreshold: null,
      remainingForNextLevel: 0,
      progressPercent: 100,
      isMaxLevel: true,
      totalCatalogUpgrades: ECONOMY_CONFIG.totalUpgradesCount,
      isAllUpgradesCompleted: count >= ECONOMY_CONFIG.totalUpgradesCount,
    };
  }

  const nextLevelThreshold = matched.maxUpgrades + 1;
  const tierSpan = nextLevelThreshold - matched.minUpgrades;
  const progressInTier = count - matched.minUpgrades;
  const remainingForNextLevel = Math.max(0, nextLevelThreshold - count);
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((progressInTier / tierSpan) * 100)),
  );

  return {
    level: matched.level,
    levelName: matched.name,
    currentUpgrades: count,
    minUpgrades: matched.minUpgrades,
    nextLevelThreshold,
    remainingForNextLevel,
    progressPercent,
    isMaxLevel: false,
    totalCatalogUpgrades: ECONOMY_CONFIG.totalUpgradesCount,
    isAllUpgradesCompleted: count >= ECONOMY_CONFIG.totalUpgradesCount,
  };
}
