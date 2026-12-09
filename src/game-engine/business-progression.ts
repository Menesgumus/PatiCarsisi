import { isUpgradeId, UPGRADES_BY_ID } from '@/game-data/upgrades';
import type {
  BusinessState,
  GameState,
  PlayerId,
  PurchasedUpgradeRecord,
  UpgradeId,
} from '@/types';
import { getBusinessLevelInfo } from './economy';
import { validateSignatureAbilityState } from './business-ability-effects';

/**
 * Synchronizes all derived business fields from `purchasedUpgrades`, which is
 * the single source of truth for owned upgrades and their paid prices.
 */
export function syncBusinessFromUpgrades(
  business: BusinessState,
  purchasedUpgrades: readonly PurchasedUpgradeRecord[],
): BusinessState {
  const normalizedRecords: PurchasedUpgradeRecord[] = purchasedUpgrades.map(
    (record) => ({ ...record }),
  );
  const purchasedUpgradeIds = normalizedRecords.map(
    (record) => record.upgradeId,
  );
  const totalUpgradeInvestment = normalizedRecords.reduce(
    (sum, record) => sum + record.paidPrice,
    0,
  );
  const levelInfo = getBusinessLevelInfo(normalizedRecords.length);
  const activePassiveIds = normalizedRecords
    .filter((record) => {
      const def = UPGRADES_BY_ID[record.upgradeId];
      return Boolean(def && def.passiveEffects.length > 0);
    })
    .map((record) => record.upgradeId);

  return {
    ...business,
    level: levelInfo.level,
    purchasedUpgrades: normalizedRecords,
    purchasedUpgradeIds,
    totalUpgradeInvestment,
    activePassiveIds,
  };
}

export function getMaxAllowedPersonalTurn(
  state: Pick<GameState, 'phase' | 'activePlayerId' | 'players'>,
  playerId: PlayerId,
): number {
  const player = state.players[playerId];
  const isActivelyTakingTurn =
    playerId === state.activePlayerId &&
    state.phase !== 'STARTING_ROLL' &&
    state.phase !== 'TURN_HANDOVER' &&
    state.phase !== 'GAME_OVER';
  return isActivelyTakingTurn ? player.turnsCompleted + 1 : player.turnsCompleted;
}

export function validateBusinessUpgradeIntegrity(
  business: BusinessState,
  currentTurnNumber: number,
  maxAllowedPersonalTurn: number,
): { valid: boolean; reason?: string } {
  if (!Array.isArray(business.purchasedUpgrades)) {
    return { valid: false, reason: 'purchasedUpgrades dizisi eksik.' };
  }

  const seenIds = new Set<UpgradeId>();
  let computedInvestment = 0;
  const expectedPassiveIds: string[] = [];
  const expectedIds: string[] = [];

  for (const record of business.purchasedUpgrades) {
    if (!record || typeof record !== 'object') {
      return { valid: false, reason: 'Geçersiz geliştirme kaydı.' };
    }
    if (!isUpgradeId(record.upgradeId)) {
      return {
        valid: false,
        reason: `Bilinmeyen geliştirme ID: ${String(record.upgradeId)}.`,
      };
    }
    if (seenIds.has(record.upgradeId)) {
      return {
        valid: false,
        reason: `Aynı geliştirme (${record.upgradeId}) birden fazla kez kaydedilmiş.`,
      };
    }
    seenIds.add(record.upgradeId);

    const def = UPGRADES_BY_ID[record.upgradeId];
    if (
      !Number.isInteger(record.paidPrice) ||
      record.paidPrice < 0 ||
      record.paidPrice > def.basePrice
    ) {
      return {
        valid: false,
        reason: `Geçersiz paidPrice (${record.paidPrice}) for ${record.upgradeId}.`,
      };
    }
    if (
      !Number.isInteger(record.acquiredTurnNumber) ||
      record.acquiredTurnNumber < 0 ||
      record.acquiredTurnNumber > currentTurnNumber
    ) {
      return {
        valid: false,
        reason: `Gelecek veya geçersiz tur numarası (${record.acquiredTurnNumber}) for ${record.upgradeId}.`,
      };
    }
    if (
      !Number.isInteger(record.acquiredPersonalTurn) ||
      record.acquiredPersonalTurn < 1 ||
      record.acquiredPersonalTurn > maxAllowedPersonalTurn
    ) {
      return {
        valid: false,
        reason: `Geçersiz kişisel satın alma turu (${record.acquiredPersonalTurn}) for ${record.upgradeId}.`,
      };
    }
    if (
      !Number.isInteger(record.lastTriggeredPersonalTurn) ||
      record.lastTriggeredPersonalTurn < record.acquiredPersonalTurn ||
      record.lastTriggeredPersonalTurn > maxAllowedPersonalTurn
    ) {
      return {
        valid: false,
        reason: `Geçersiz tetikleme turu (${record.lastTriggeredPersonalTurn}) for ${record.upgradeId}.`,
      };
    }

    computedInvestment += record.paidPrice;
    expectedIds.push(record.upgradeId);
    if (def.passiveEffects.length > 0) {
      expectedPassiveIds.push(record.upgradeId);
    }
  }

  if (
    !Array.isArray(business.purchasedUpgradeIds) ||
    business.purchasedUpgradeIds.length !== expectedIds.length ||
    business.purchasedUpgradeIds.some((id, idx) => id !== expectedIds[idx])
  ) {
    return {
      valid: false,
      reason: 'purchasedUpgradeIds listesi purchasedUpgrades ile eşleşmiyor.',
    };
  }

  if (business.totalUpgradeInvestment !== computedInvestment) {
    return {
      valid: false,
      reason: 'totalUpgradeInvestment toplam gerçek yatırım tutarıyla eşleşmiyor.',
    };
  }

  const expectedLevel = getBusinessLevelInfo(business.purchasedUpgrades.length).level;
  if (business.level !== expectedLevel) {
    return {
      valid: false,
      reason: `İşletme seviyesi (${business.level}) geliştirme sayısıyla (${business.purchasedUpgrades.length}) uyuşmuyor.`,
    };
  }

  if (
    !Array.isArray(business.activePassiveIds) ||
    business.activePassiveIds.length !== expectedPassiveIds.length ||
    business.activePassiveIds.some((id, idx) => id !== expectedPassiveIds[idx])
  ) {
    return {
      valid: false,
      reason: 'activePassiveIds yalnızca sahip olunan pasif geliştirmelerden türetilmelidir.',
    };
  }

  return validateSignatureAbilityState(
    business.signatureAbility,
    currentTurnNumber,
    maxAllowedPersonalTurn,
  );
}
