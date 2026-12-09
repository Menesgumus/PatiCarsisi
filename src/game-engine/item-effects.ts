import { ECONOMY_CONFIG } from '@/game-data/economy';
import { GIFT_PACKAGE_POOL, ITEMS_BY_ID } from '@/game-data/items';
import type {
  ExpenseCalculation,
  ExpenseSource,
  GameState,
  InventoryItemInstance,
  ItemId,
  ItemUsabilityResult,
  ItemUseChoice,
  PlayerId,
} from '@/types';
import { computeMovementPlan } from './board-geometry';
import { applyCashDelta, applyReputationDelta } from './economy';
import { pickRngIndex, type RngProvider } from './rng';
import {
  doesCouponProvideExtraBenefit,
  doesUpgradeCouponProvideExtraBenefit,
} from './shop';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import { computeBusinessPassives } from './upgrade-effects';

export function calculateExpenseWithDefense(params: {
  baseAmount: number;
  currentCash: number;
  maxReduction: number;
}): ExpenseCalculation {
  const baseAmount = Math.max(0, Math.floor(params.baseAmount));
  const currentCash = Math.max(0, Math.floor(params.currentCash));
  const maxReduction = Math.max(0, Math.floor(params.maxReduction));

  const payableWithoutDefense = Math.min(currentCash, baseAmount);
  const reducedAmount = Math.max(0, baseAmount - maxReduction);
  const finalPayable = Math.min(currentCash, reducedAmount);
  const actualSavings = Math.max(0, payableWithoutDefense - finalPayable);

  return {
    baseAmount,
    currentCash,
    payableWithoutDefense,
    maxReduction,
    reducedAmount,
    finalPayable,
    actualSavings,
    cashWithoutDefense: Math.max(0, currentCash - payableWithoutDefense),
    cashAfterDefense: Math.max(0, currentCash - finalPayable),
  };
}

export function getValidDiceModificationTargets(
  itemId: ItemId,
  currentRoll: number | null,
): number[] {
  if (currentRoll === null) return [];
  const def = ITEMS_BY_ID[itemId];
  const results = new Set<number>();

  if (
    (def.effectType === 'ADJUST_DICE_DELTA' ||
      def.effectType === 'ADJUST_DICE_RANGE') &&
    'deltas' in def.effectParams
  ) {
    const deltas = def.effectParams.deltas as readonly number[];
    for (const delta of deltas) {
      const candidate: number = currentRoll + delta;
      if (
        candidate >= ECONOMY_CONFIG.diceMin &&
        candidate <= ECONOMY_CONFIG.diceMax &&
        candidate !== currentRoll
      ) {
        results.add(candidate);
      }
    }
  } else if (
    def.effectType === 'SET_DICE_VALUE' &&
    'allowedValues' in def.effectParams
  ) {
    const allowedValues = def.effectParams.allowedValues as readonly number[];
    for (const val of allowedValues) {
      if (
        val >= ECONOMY_CONFIG.diceMin &&
        val <= ECONOMY_CONFIG.diceMax &&
        val !== currentRoll
      ) {
        results.add(val);
      }
    }
  }

  return Array.from(results).sort((a, b) => a - b);
}

export function evaluateItemUsability(
  state: GameState,
  playerId: PlayerId,
  instance: InventoryItemInstance,
): ItemUsabilityResult {
  if (playerId !== state.activePlayerId) {
    return { usable: false, reason: 'Yalnızca sıradaki oyuncu kendi eşyasını kullanabilir.' };
  }

  const def = ITEMS_BY_ID[instance.itemId];
  if (!def) {
    return { usable: false, reason: 'Bilinmeyen eşya.' };
  }

  if (def.availability === 'DEFERRED_UPGRADES') {
    return {
      usable: false,
      reason: 'Dükkân geliştirmeleri sonraki fazda etkinleşecektir.',
    };
  }

  if (
    instance.acquiredSource === 'SHOP' &&
    instance.acquiredAtTurnNumber === state.turnFlags.turnNumber
  ) {
    return {
      usable: false,
      reason: 'Yeni satın alınan eşya en erken bir sonraki kişisel turunuzda kullanılabilir.',
    };
  }

  const currentPhaseAsUsage =
    state.phase === 'AWAITING_EXPENSE_RESPONSE' ? 'EXPENSE_RESPONSE' : state.phase;

  if (!def.allowedPhases.includes(currentPhaseAsUsage as never)) {
    return {
      usable: false,
      reason: `Bu eşya yalnızca "${def.usageWindowLabel}" aşamasında kullanılabilir.`,
    };
  }

  const player = state.players[playerId];

  if (def.effectType === 'REDUCE_EXPENSE') {
    if (state.turnFlags.defenseItemUsedThisTurn) {
      return { usable: false, reason: 'Bu tur savunma hakkınız zaten kullanıldı.' };
    }
    if (!state.pendingExpense) {
      return { usable: false, reason: 'Bekleyen bir masraf bulunmuyor.' };
    }
    if (!('sources' in def.effectParams) || !def.effectParams.sources.includes(state.pendingExpense.source)) {
      return { usable: false, reason: 'Bu eşya bu masraf türünü karşılamıyor.' };
    }
    const calc = calculateExpenseWithDefense({
      baseAmount: state.pendingExpense.baseAmount,
      currentCash: player.cash,
      maxReduction: def.effectParams.maxReduction,
    });
    if (calc.actualSavings <= 0) {
      return {
        usable: false,
        reason: 'Bu masrafta gerçek bir tasarruf sağlamadığı için kullanılamaz.',
      };
    }
    return { usable: true, reason: null };
  }

  if (state.turnFlags.optionalItemUsedThisTurn) {
    return {
      usable: false,
      reason: 'Bu tur isteğe bağlı eşya kullanım hakkınızı zaten kullandınız.',
    };
  }

  if (def.allowedPhases.includes('POST_ROLL') && state.turnFlags.diceModifierUsedThisTurn) {
    return {
      usable: false,
      reason: 'Bu tur zar düzenleme hakkınızı zaten kullandınız.',
    };
  }

  if (def.effectType === 'ACTIVATE_DOUBLE_DICE' && state.turnModifiers.doubleDiceActive) {
    return { usable: false, reason: 'Çifte Zar bu tur zaten etkinleştirildi.' };
  }

  if (def.effectType === 'DISCARD_OTHER_FOR_CASH') {
    const hasOther = player.inventory.some(
      (slot) => slot !== null && slot.instanceId !== instance.instanceId,
    );
    if (!hasOther) {
      return {
        usable: false,
        reason: 'Takas etmek için envanterinizde başka bir eşya bulunmalıdır.',
      };
    }
  }

  if (
    def.effectType === 'ADJUST_DICE_DELTA' ||
    def.effectType === 'SET_DICE_VALUE' ||
    def.effectType === 'ADJUST_DICE_RANGE'
  ) {
    const targets = getValidDiceModificationTargets(
      def.id,
      state.diceState.effectiveRoll ?? state.lastDiceRoll,
    );
    if (targets.length === 0) {
      return {
        usable: false,
        reason: 'Mevcut zar sonucu için geçerli bir değiştirme seçeneği yok.',
      };
    }
  }

  if (def.effectType === 'SHOP_ITEM_DISCOUNT') {
    if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
      return { usable: false, reason: 'Bu tur satın alma hakkınız dolmuştur.' };
    }
    const passives = computeBusinessPassives(
      player.business,
      player.turnsCompleted + 1,
    );
    const hasUsefulOffer = state.shop.offers.some(
      (offer) =>
        !offer.purchased &&
        doesCouponProvideExtraBenefit(
          ITEMS_BY_ID[offer.itemId].price,
          state.turnModifiers.marketItemDiscount,
          state.turnModifiers.cardItemDiscount,
          passives.shopItemDiscount,
        ),
    );
    if (!hasUsefulOffer) {
      return {
        usable: false,
        reason: 'Mevcut tekliflerde Pazar Kuponu ek indirim sağlamıyor.',
      };
    }
  }

  if (def.effectType === 'UPGRADE_DISCOUNT') {
    if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
      return { usable: false, reason: 'Bu tur satın alma hakkınız dolmuştur.' };
    }
    const hasUsefulUpgradeOffer = state.shop.upgradeOffers.some(
      (offer) =>
        !offer.purchased &&
        doesUpgradeCouponProvideExtraBenefit(
          UPGRADES_BY_ID[offer.upgradeId].basePrice,
          state.turnModifiers.investmentUpgradeDiscount,
          state.turnModifiers.upgradeDiscount,
        ),
    );
    if (!hasUsefulUpgradeOffer) {
      return {
        usable: false,
        reason: 'Mevcut geliştirme tekliflerinde İndirim Kuponu ek indirim sağlamıyor.',
      };
    }
  }

  if (def.effectType === 'UPGRADE_REPUTATION_BONUS') {
    if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
      return { usable: false, reason: 'Bu tur satın alma hakkınız dolmuştur.' };
    }
    const hasAvailableUpgrade = state.shop.upgradeOffers.some(
      (offer) => !offer.purchased,
    );
    if (!hasAvailableUpgrade) {
      return {
        usable: false,
        reason: 'Bu tur satın alınabilecek geliştirme teklifi bulunmuyor.',
      };
    }
  }

  return { usable: true, reason: null };
}

export function getUsablePostRollItems(
  state: GameState,
  playerId: PlayerId,
): InventoryItemInstance[] {
  if (state.phase !== 'POST_ROLL' || playerId !== state.activePlayerId) {
    return [];
  }
  const player = state.players[playerId];
  return player.inventory.filter((slot): slot is InventoryItemInstance => {
    if (!slot) return false;
    const def = ITEMS_BY_ID[slot.itemId];
    if (!def.allowedPhases.includes('POST_ROLL')) return false;
    return evaluateItemUsability(state, playerId, slot).usable;
  });
}

export function getUsableDefenseItems(
  state: GameState,
  playerId: PlayerId,
  source: ExpenseSource,
  baseAmount: number,
): InventoryItemInstance[] {
  if (state.turnFlags.defenseItemUsedThisTurn) return [];
  const player = state.players[playerId];
  if (Math.min(player.cash, baseAmount) <= 0) return [];

  return player.inventory.filter((slot): slot is InventoryItemInstance => {
    if (!slot) return false;
    const def = ITEMS_BY_ID[slot.itemId];
    if (def.effectType !== 'REDUCE_EXPENSE' || !('sources' in def.effectParams)) {
      return false;
    }
    if (!def.effectParams.sources.includes(source)) return false;
    const calc = calculateExpenseWithDefense({
      baseAmount,
      currentCash: player.cash,
      maxReduction: def.effectParams.maxReduction,
    });
    return calc.actualSavings > 0;
  });
}

export interface ItemUseResolution {
  ok: true;
  state: GameState;
  logMessage: string;
  isPrivateLog: boolean;
}

export function applyItemEffect(params: {
  state: GameState;
  actorId: PlayerId;
  instance: InventoryItemInstance;
  slotIndex: number;
  choice?: ItemUseChoice;
  rng: RngProvider;
}):
  | ItemUseResolution
  | { ok: false; errorCode: 'INVALID_CHOICE' | 'INVALID_TARGET' | 'ITEM_UNUSABLE'; reason: string } {
  const { state, actorId, instance, slotIndex, choice, rng } = params;
  const def = ITEMS_BY_ID[instance.itemId];
  const player = state.players[actorId];

  // Helper to consume the item slot cleanly
  const removeSlot = (inv: (InventoryItemInstance | null)[], idx: number) => {
    const next = [...inv];
    next[idx] = null;
    return next;
  };

  switch (def.effectType) {
    case 'ACTIVATE_DOUBLE_DICE': {
      const nextInventory = removeSlot(player.inventory, slotIndex);
      return {
        ok: true,
        isPrivateLog: false,
        logMessage: `${player.name} Çifte Zar etkinleştirdi.`,
        state: {
          ...state,
          players: {
            ...state.players,
            [actorId]: { ...player, inventory: nextInventory },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
            diceModifierUsedThisTurn: true,
          },
          turnModifiers: {
            ...state.turnModifiers,
            doubleDiceActive: true,
          },
        },
      };
    }

    case 'ADD_TURN_MODIFIER': {
      if (!('modifierKey' in def.effectParams)) {
        return { ok: false, errorCode: 'ITEM_UNUSABLE', reason: 'Eşya parametresi eksik.' };
      }
      const nextInventory = removeSlot(player.inventory, slotIndex);
      const { modifierKey, amount } = def.effectParams;
      const nextTurnModifiers = { ...state.turnModifiers };
      if (modifierKey === 'incomeTileCashBonus') {
        nextTurnModifiers.incomeTileCashBonus += amount;
      } else if (modifierKey === 'incomeTileReputationBonus') {
        nextTurnModifiers.incomeTileReputationBonus += amount;
      } else if (modifierKey === 'startPassBonus') {
        nextTurnModifiers.startPassBonus += amount;
      }
      return {
        ok: true,
        isPrivateLog: false,
        logMessage: `${player.name} ${def.name} kullandı.`,
        state: {
          ...state,
          players: {
            ...state.players,
            [actorId]: { ...player, inventory: nextInventory },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
          },
          turnModifiers: nextTurnModifiers,
        },
      };
    }

    case 'ADJUST_DICE_DELTA':
    case 'SET_DICE_VALUE':
    case 'ADJUST_DICE_RANGE': {
      const currentRoll = state.diceState.effectiveRoll ?? state.lastDiceRoll;
      if (currentRoll === null || !choice || !('targetDiceValue' in choice)) {
        return {
          ok: false,
          errorCode: 'INVALID_CHOICE',
          reason: 'Geçerli bir hedef zar değeri seçilmelidir.',
        };
      }
      const validTargets = getValidDiceModificationTargets(def.id, currentRoll);
      if (!validTargets.includes(choice.targetDiceValue)) {
        return {
          ok: false,
          errorCode: 'INVALID_CHOICE',
          reason: 'Seçilen zar değeri bu eşya için geçerli değil.',
        };
      }

      const newRoll = choice.targetDiceValue;
      const nextMovement = computeMovementPlan(player.position, newRoll);
      const nextInventory = removeSlot(player.inventory, slotIndex);

      return {
        ok: true,
        isPrivateLog: false,
        logMessage: `${def.name} kullanıldı: ${currentRoll} → ${newRoll}.`,
        state: {
          ...state,
          lastDiceRoll: newRoll,
          pendingMovement: nextMovement,
          diceState: {
            ...state.diceState,
            effectiveRoll: newRoll,
            modifiedByItemId: def.id,
          },
          players: {
            ...state.players,
            [actorId]: { ...player, inventory: nextInventory },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
            diceModifierUsedThisTurn: true,
          },
        },
      };
    }

    case 'REROLL_DICE_MANDATORY': {
      const prevRoll = state.diceState.effectiveRoll ?? state.lastDiceRoll ?? 1;
      const newRoll = rng.rollDie();
      const nextMovement = computeMovementPlan(player.position, newRoll);
      const nextInventory = removeSlot(player.inventory, slotIndex);

      return {
        ok: true,
        isPrivateLog: false,
        logMessage: `Tekrar Şansı kullanıldı: ${prevRoll} → ${newRoll}.`,
        state: {
          ...state,
          lastDiceRoll: newRoll,
          pendingMovement: nextMovement,
          diceState: {
            ...state.diceState,
            effectiveRoll: newRoll,
            modifiedByItemId: def.id,
          },
          players: {
            ...state.players,
            [actorId]: { ...player, inventory: nextInventory },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
            diceModifierUsedThisTurn: true,
          },
        },
      };
    }

    case 'GAIN_REPUTATION': {
      if (!('reputationAmount' in def.effectParams)) {
        return { ok: false, errorCode: 'ITEM_UNUSABLE', reason: 'Eşya parametresi eksik.' };
      }
      const { nextReputation, appliedDelta } = applyReputationDelta(
        player.reputation,
        def.effectParams.reputationAmount,
      );
      const nextInventory = removeSlot(player.inventory, slotIndex);

      return {
        ok: true,
        isPrivateLog: false,
        logMessage: `${player.name} ${def.name} kullandı: +${appliedDelta} İtibar.`,
        state: {
          ...state,
          players: {
            ...state.players,
            [actorId]: {
              ...player,
              reputation: nextReputation,
              inventory: nextInventory,
            },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
          },
        },
      };
    }

    case 'GAIN_BOTH_REPUTATION': {
      if (!('reputationAmount' in def.effectParams)) {
        return { ok: false, errorCode: 'ITEM_UNUSABLE', reason: 'Eşya parametresi eksik.' };
      }
      const otherId: PlayerId = actorId === 'mones' ? 'pril' : 'mones';
      const other = state.players[otherId];
      const amt = def.effectParams.reputationAmount;
      const nextInventory = removeSlot(player.inventory, slotIndex);

      return {
        ok: true,
        isPrivateLog: false,
        logMessage: `${player.name} Ortak İkram kullandı: iki oyuncuya da +${amt} İtibar.`,
        state: {
          ...state,
          players: {
            ...state.players,
            [actorId]: {
              ...player,
              reputation: applyReputationDelta(player.reputation, amt).nextReputation,
              inventory: nextInventory,
            },
            [otherId]: {
              ...other,
              reputation: applyReputationDelta(other.reputation, amt).nextReputation,
            },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
          },
        },
      };
    }

    case 'GRANT_RANDOM_BASIC_ITEM': {
      const pool =
        'pool' in def.effectParams && def.effectParams.pool.length > 0
          ? def.effectParams.pool
          : GIFT_PACKAGE_POOL;
      const pickedIdx = pickRngIndex(rng, pool.length);
      const grantedItemId = pool[pickedIdx] ?? pool[0]!;
      const grantedDef = ITEMS_BY_ID[grantedItemId];
      const nextSeq = state.nextInstanceSeq + 1;

      // Consuming Hediye Paketi frees slotIndex so the granted item fits safely even when 4/4 full
      const nextInventory = removeSlot(player.inventory, slotIndex);
      nextInventory[slotIndex] = {
        instanceId: `${actorId}-reward-${nextSeq}`,
        itemId: grantedItemId,
        acquiredAtRound: state.round,
        acquiredAtTurnNumber: state.turnFlags.turnNumber,
        acquiredSource: 'REWARD',
      };

      return {
        ok: true,
        isPrivateLog: true,
        logMessage: `${player.name} Hediye Paketi açtı ve ücretsiz ${grantedDef.name} kazandı.`,
        state: {
          ...state,
          nextInstanceSeq: nextSeq,
          players: {
            ...state.players,
            [actorId]: { ...player, inventory: nextInventory },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
          },
        },
      };
    }

    case 'DISCARD_OTHER_FOR_CASH': {
      if (!('cashGain' in def.effectParams)) {
        return { ok: false, errorCode: 'ITEM_UNUSABLE', reason: 'Eşya parametresi eksik.' };
      }
      if (!choice || !('targetInstanceId' in choice)) {
        return {
          ok: false,
          errorCode: 'INVALID_TARGET',
          reason: 'Takas edilecek başka bir envanter eşyası seçilmelidir.',
        };
      }
      if (choice.targetInstanceId === instance.instanceId) {
        return {
          ok: false,
          errorCode: 'INVALID_TARGET',
          reason: 'Takas Fişi kendisini hedefleyemez.',
        };
      }
      const targetIndex = player.inventory.findIndex(
        (s) => s !== null && s.instanceId === choice.targetInstanceId,
      );
      if (targetIndex === -1) {
        return {
          ok: false,
          errorCode: 'INVALID_TARGET',
          reason: 'Seçilen hedef eşya envanterde bulunamadı.',
        };
      }

      const targetName = ITEMS_BY_ID[player.inventory[targetIndex]!.itemId].name;
      const nextInventory = [...player.inventory];
      nextInventory[slotIndex] = null;
      nextInventory[targetIndex] = null;

      const { nextCash, appliedDelta } = applyCashDelta(
        player.cash,
        def.effectParams.cashGain,
      );

      return {
        ok: true,
        isPrivateLog: true,
        logMessage: `${player.name} Takas Fişi ile ${targetName} bıraktı: +${appliedDelta} PP.`,
        state: {
          ...state,
          players: {
            ...state.players,
            [actorId]: {
              ...player,
              cash: nextCash,
              inventory: nextInventory,
            },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn: true,
          },
        },
      };
    }

    case 'SHOP_ITEM_DISCOUNT':
      return {
        ok: false,
        errorCode: 'ITEM_UNUSABLE',
        reason: 'Pazar Kuponu mağazadan eşya satın alırken uygulanır.',
      };

    case 'REDUCE_EXPENSE':
      return {
        ok: false,
        errorCode: 'ITEM_UNUSABLE',
        reason: 'Savunma eşyaları masraf seçim ekranında kullanılır.',
      };

    case 'UPGRADE_DISCOUNT':
    case 'UPGRADE_REPUTATION_BONUS':
      return {
        ok: false,
        errorCode: 'ITEM_UNUSABLE',
        reason: 'Geliştirme Mağazasında satın alma sırasında seçerek kullanabilirsiniz.',
      };
  }
}
