import { ECONOMY_CONFIG } from '@/game-data/economy';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import type {
  BusinessPassiveSummary,
  BusinessState,
  PlayerState,
  PurchasedUpgradeRecord,
  UpgradeEffectiveGainPreview,
  UpgradeId,
} from '@/types';

export function computeBusinessPassives(
  business: BusinessState,
  currentPersonalTurn: number,
): BusinessPassiveSummary {
  let rawIncomeTileBonus = 0;
  let rawStartPassBonus = 0;
  let expenseTileReduction = 0;
  let shopItemDiscount = 0;
  let turnStartCashBonus = 0;
  let hasCashAutomation = false;
  let hasLoyaltySystem = false;
  let loyaltyNextTriggerInTurns: number | null = null;
  let specialEventCashBonus = 0;

  for (const record of business.purchasedUpgrades) {
    const def = UPGRADES_BY_ID[record.upgradeId];
    if (!def) continue;

    for (const effect of def.passiveEffects) {
      switch (effect.type) {
        case 'INCOME_TILE_CASH_BONUS':
          rawIncomeTileBonus += effect.amount;
          break;
        case 'START_PASS_CASH_BONUS':
          rawStartPassBonus += effect.amount;
          break;
        case 'EXPENSE_TILE_REDUCTION':
          expenseTileReduction += effect.amount;
          break;
        case 'SHOP_ITEM_DISCOUNT':
          shopItemDiscount += effect.amount;
          break;
        case 'TURN_START_CASH_BONUS':
          hasCashAutomation = true;
          if (currentPersonalTurn > record.acquiredPersonalTurn) {
            turnStartCashBonus += effect.amount;
          }
          break;
        case 'PERIODIC_REPUTATION': {
          hasLoyaltySystem = true;
          const nextTriggerTurn =
            record.lastTriggeredPersonalTurn + effect.everyPersonalTurns;
          const remaining = Math.max(1, nextTriggerTurn - currentPersonalTurn);
          loyaltyNextTriggerInTurns =
            loyaltyNextTriggerInTurns === null
              ? remaining
              : Math.min(loyaltyNextTriggerInTurns, remaining);
          break;
        }
        case 'SPECIAL_EVENT_CASH_BONUS':
          specialEventCashBonus += effect.amount;
          break;
      }
    }
  }

  const effectiveIncomeTileBonus = Math.min(
    ECONOMY_CONFIG.maxPermanentIncomeBonus,
    rawIncomeTileBonus,
  );
  const effectiveStartPassBonus = Math.min(
    ECONOMY_CONFIG.maxPermanentStartPassBonus,
    rawStartPassBonus,
  );

  return {
    rawIncomeTileBonus,
    effectiveIncomeTileBonus,
    incomeBonusCapped: rawIncomeTileBonus >= ECONOMY_CONFIG.maxPermanentIncomeBonus,
    rawStartPassBonus,
    effectiveStartPassBonus,
    startPassBonusCapped:
      rawStartPassBonus >= ECONOMY_CONFIG.maxPermanentStartPassBonus,
    expenseTileReduction,
    shopItemDiscount,
    turnStartCashBonus,
    hasCashAutomation,
    hasLoyaltySystem,
    loyaltyNextTriggerInTurns,
    specialEventCashBonus,
  };
}

export function evaluateTurnStartUpgradeBonuses(
  player: PlayerState,
  currentPersonalTurn: number,
): {
  extraCash: number;
  extraReputation: number;
  updatedUpgrades: PurchasedUpgradeRecord[];
  notes: string[];
} {
  let extraCash = 0;
  let extraReputation = 0;
  const notes: string[] = [];

  const updatedUpgrades: PurchasedUpgradeRecord[] =
    player.business.purchasedUpgrades.map((record) => {
      const def = UPGRADES_BY_ID[record.upgradeId];
      if (!def) return { ...record };

      let nextLastTriggered = record.lastTriggeredPersonalTurn;

      for (const effect of def.passiveEffects) {
        if (
          effect.type === 'TURN_START_CASH_BONUS' &&
          record.acquiredPersonalTurn < currentPersonalTurn
        ) {
          extraCash += effect.amount;
          notes.push(`${def.name} (+${effect.amount} PP)`);
        } else if (effect.type === 'PERIODIC_REPUTATION') {
          const elapsed = currentPersonalTurn - record.acquiredPersonalTurn;
          if (
            elapsed > 0 &&
            elapsed % effect.everyPersonalTurns === 0 &&
            record.lastTriggeredPersonalTurn < currentPersonalTurn
          ) {
            extraReputation += effect.amount;
            nextLastTriggered = currentPersonalTurn;
            notes.push(`${def.name} (+${effect.amount} İtibar)`);
          }
        }
      }

      if (nextLastTriggered !== record.lastTriggeredPersonalTurn) {
        return {
          ...record,
          lastTriggeredPersonalTurn: nextLastTriggered,
        };
      }

      return { ...record };
    });

  return {
    extraCash,
    extraReputation,
    updatedUpgrades,
    notes,
  };
}

export function previewUpgradeEffectiveGain(
  business: BusinessState,
  upgradeId: UpgradeId,
): UpgradeEffectiveGainPreview {
  const def = UPGRADES_BY_ID[upgradeId];
  const current = computeBusinessPassives(business, 1);
  const lines: string[] = [];
  let hadCappedEffect = false;
  let positiveGainCount = 0;

  for (const instant of def.instantEffects) {
    if (instant.type === 'GAIN_REPUTATION') {
      lines.push(`Anında +${instant.amount} İtibar (+${instant.amount * ECONOMY_CONFIG.reputationScoreMultiplier} puan)`);
      positiveGainCount += 1;
    }
  }

  for (const passive of def.passiveEffects) {
    switch (passive.type) {
      case 'INCOME_TILE_CASH_BONUS': {
        const room = Math.max(
          0,
          ECONOMY_CONFIG.maxPermanentIncomeBonus - current.effectiveIncomeTileBonus,
        );
        const marginalGain = Math.min(passive.amount, room);
        if (marginalGain <= 0) {
          hadCappedEffect = true;
          lines.push(
            `Gelir bonusu tavanına (+${ECONOMY_CONFIG.maxPermanentIncomeBonus} PP) ulaşıldı; ek gelir artışı 0 PP olur.`,
          );
        } else if (marginalGain < passive.amount) {
          hadCappedEffect = true;
          positiveGainCount += 1;
          lines.push(
            `Tavan nedeniyle gerçek ek gelir: +${marginalGain} PP (Nominal +${passive.amount} PP).`,
          );
        } else {
          positiveGainCount += 1;
          lines.push(`Gelir karelerine kalıcı +${marginalGain} PP`);
        }
        break;
      }
      case 'START_PASS_CASH_BONUS': {
        const room = Math.max(
          0,
          ECONOMY_CONFIG.maxPermanentStartPassBonus - current.effectiveStartPassBonus,
        );
        const marginalGain = Math.min(passive.amount, room);
        if (marginalGain <= 0) {
          hadCappedEffect = true;
          lines.push(
            `Başlangıç bonusu tavanına (+${ECONOMY_CONFIG.maxPermanentStartPassBonus} PP) ulaşıldı; ek geçiş artışı 0 PP olur.`,
          );
        } else if (marginalGain < passive.amount) {
          hadCappedEffect = true;
          positiveGainCount += 1;
          lines.push(
            `Tavan nedeniyle gerçek ek başlangıç bonusu: +${marginalGain} PP (Nominal +${passive.amount} PP).`,
          );
        } else {
          positiveGainCount += 1;
          lines.push(`Başlangıç geçiş/varışına kalıcı +${marginalGain} PP`);
        }
        break;
      }
      case 'EXPENSE_TILE_REDUCTION':
        positiveGainCount += 1;
        lines.push(`Kare masraflarında kalıcı -${passive.amount} PP indirim`);
        break;
      case 'SHOP_ITEM_DISCOUNT':
        positiveGainCount += 1;
        lines.push(`Eşya mağazasında kalıcı -${passive.amount} PP indirim`);
        break;
      case 'TURN_START_CASH_BONUS':
        positiveGainCount += 1;
        lines.push(`Sonraki kişisel turdan itibaren her tur başı +${passive.amount} PP`);
        break;
      case 'PERIODIC_REPUTATION':
        positiveGainCount += 1;
        lines.push(
          `Satın alımdan sonraki her ${passive.everyPersonalTurns}. kişisel turda +${passive.amount} İtibar`,
        );
        break;
      case 'SPECIAL_EVENT_CASH_BONUS':
        positiveGainCount += 1;
        lines.push(`Özel etkinlik karelerinde aktif oyuncuya +${passive.amount} PP`);
        break;
    }
  }

  return {
    lines,
    partiallyCapped: hadCappedEffect && positiveGainCount > 0,
    fullyCappedWithNoOtherEffect: hadCappedEffect && positiveGainCount === 0,
  };
}
