import { BUSINESS_ABILITIES_BY_BUSINESS_ID } from '@/game-data/business-abilities';
import type {
  BusinessAbilityDefinition,
  BusinessAbilityUsageState,
  GameState,
  PlayerId,
  PlayerState,
} from '@/types';

export function getPlayerBusinessAbility(
  player: Pick<PlayerState, 'business'>,
): BusinessAbilityDefinition {
  return BUSINESS_ABILITIES_BY_BUSINESS_ID[player.business.id];
}

export function evaluateResourceAbilityUsability(
  state: GameState,
  actorId: PlayerId,
): { usable: boolean; reason: string | null } {
  if (actorId !== state.activePlayerId) {
    return {
      usable: false,
      reason: 'Yalnızca sıradaki oyuncu kendi işletme yeteneğini kullanabilir.',
    };
  }

  const player = state.players[actorId];
  const abilityDef = getPlayerBusinessAbility(player);

  if (abilityDef.effectType !== 'GAIN_RESOURCES') {
    const storeLabel =
      abilityDef.effectType === 'UPGRADE_DISCOUNT'
        ? 'Geliştirme Mağazasında'
        : 'Eşya Mağazasında';
    return {
      usable: false,
      reason: `${abilityDef.name} yeteneğini ${storeLabel} satın alma sırasında seçerek kullanabilirsiniz.`,
    };
  }

  if (player.business.signatureAbility.abilityUsed) {
    return {
      usable: false,
      reason: 'Bu işletme yeteneği bu maçta zaten kullanıldı.',
    };
  }

  if (state.phase !== 'SHOPPING') {
    return {
      usable: false,
      reason: 'İşletme yeteneği yalnızca alışveriş aşamasında kullanılabilir.',
    };
  }

  if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
    return {
      usable: false,
      reason: 'Bu tur satın alma hakkı kullanıldığı için yetenek bir sonraki uygun turda açılır.',
    };
  }

  return { usable: true, reason: null };
}

export function canUseDiscountAbilityForStore(
  player: Pick<PlayerState, 'business'>,
  storeKind: 'SHOP' | 'UPGRADE',
): boolean {
  if (player.business.signatureAbility.abilityUsed) {
    return false;
  }
  const abilityDef = getPlayerBusinessAbility(player);
  return storeKind === 'SHOP'
    ? abilityDef.effectType === 'SHOP_ITEM_DISCOUNT'
    : abilityDef.effectType === 'UPGRADE_DISCOUNT';
}

export function validateSignatureAbilityState(
  usage: BusinessAbilityUsageState,
  currentTurnNumber: number,
  maxAllowedPersonalTurn: number,
): { valid: boolean; reason?: string } {
  if (!usage || typeof usage !== 'object') {
    return { valid: false, reason: 'signatureAbility alanı eksik.' };
  }
  if (typeof usage.abilityUsed !== 'boolean') {
    return { valid: false, reason: 'abilityUsed boolean olmalıdır.' };
  }

  if (!usage.abilityUsed) {
    if (
      usage.usedAtTurnNumber !== null ||
      usage.usedAtPersonalTurn !== null ||
      usage.appliedEffectSummary !== null
    ) {
      return {
        valid: false,
        reason: 'Kullanılmamış işletme yeteneğinde kullanım turu veya özet bulunamaz.',
      };
    }
    return { valid: true };
  }

  if (
    usage.usedAtTurnNumber === null ||
    !Number.isInteger(usage.usedAtTurnNumber) ||
    usage.usedAtTurnNumber < 0 ||
    usage.usedAtTurnNumber > currentTurnNumber
  ) {
    return {
      valid: false,
      reason: 'Kullanılmış işletme yeteneğinin tur numarası geçersiz.',
    };
  }

  if (
    usage.usedAtPersonalTurn === null ||
    !Number.isInteger(usage.usedAtPersonalTurn) ||
    usage.usedAtPersonalTurn < 1 ||
    usage.usedAtPersonalTurn > maxAllowedPersonalTurn
  ) {
    return {
      valid: false,
      reason: 'Kullanılmış işletme yeteneğinin kişisel tur numarası geçersiz.',
    };
  }

  if (
    typeof usage.appliedEffectSummary !== 'string' ||
    usage.appliedEffectSummary.trim().length === 0
  ) {
    return {
      valid: false,
      reason: 'Kullanılmış işletme yeteneğinin etki özeti eksik.',
    };
  }

  return { valid: true };
}
