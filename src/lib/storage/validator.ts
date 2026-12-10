import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { CHARACTERS_BY_ID } from '@/game-data/characters';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import { GAME_MODES_BY_ID } from '@/game-data/game-modes';
import { ITEMS_BY_ID } from '@/game-data/items';
import { ALL_CARDS_BY_ID } from '@/game-data/reward-cards';
import { isUpgradeId } from '@/game-data/upgrades';
import {
  getMaxAllowedPersonalTurn,
  validateBusinessUpgradeIntegrity,
} from '@/game-engine/business-progression';
import { validateDeckIntegrity } from '@/game-engine/decks';
import type {
  DeckState,
  GameSettings,
  GameState,
  PendingCard,
  PlayerId,
  PlayerState,
  SaveEnvelope,
  TurnPhase,
} from '@/types';
import { SAVE_SCHEMA_VERSION } from './keys';
import { DEFAULT_GAME_SETTINGS, normalizeVolume } from './settings-defaults';

export const VALID_PHASES = new Set<TurnPhase>([
  'SETUP',
  'STARTING_ROLL',
  'TURN_HANDOVER',
  'TURN_START',
  'PRE_ROLL',
  'ROLLING',
  'AWAITING_DICE_CHOICE',
  'POST_ROLL',
  'MOVING',
  'RESOLVING_TILE',
  'CARD_REVEAL',
  'AWAITING_REWARD_INVENTORY',
  'AWAITING_EXPENSE_RESPONSE',
  'AWAITING_CHOICE',
  'SHOPPING',
  'TURN_END',
  'GAME_OVER',
]);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function isValidDie(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= ECONOMY_CONFIG.diceMin &&
    value <= ECONOMY_CONFIG.diceMax
  );
}

export function isValidPlayerId(value: unknown): value is PlayerId {
  return value === 'mones' || value === 'pril';
}

function isValidInventorySlot(
  slot: unknown,
  seenInstanceIds: Set<string>,
): boolean {
  if (slot === null) return true;
  if (!isRecord(slot)) return false;
  if (typeof slot.instanceId !== 'string' || slot.instanceId.length === 0) {
    return false;
  }
  if (seenInstanceIds.has(slot.instanceId)) {
    return false;
  }
  seenInstanceIds.add(slot.instanceId);

  if (typeof slot.itemId !== 'string' || !(slot.itemId in ITEMS_BY_ID)) {
    return false;
  }
  if (!isNonNegativeInt(slot.acquiredAtRound) || slot.acquiredAtRound < 1) {
    return false;
  }
  if (!isNonNegativeInt(slot.acquiredAtTurnNumber)) {
    return false;
  }
  if (
    slot.acquiredSource !== 'STARTER' &&
    slot.acquiredSource !== 'SHOP' &&
    slot.acquiredSource !== 'REWARD'
  ) {
    return false;
  }
  return true;
}

function isValidPlayerState(
  value: unknown,
  expectedId: PlayerId,
  seenInstanceIds: Set<string>,
): value is PlayerState {
  if (!isRecord(value)) return false;
  if (value.id !== expectedId) return false;
  if (typeof value.name !== 'string' || value.name.trim().length === 0) return false;
  if (typeof value.characterId !== 'string' || !(value.characterId in CHARACTERS_BY_ID)) {
    return false;
  }
  if (!isRecord(value.business)) return false;
  if (
    typeof value.business.id !== 'string' ||
    !(value.business.id in BUSINESSES_BY_ID)
  ) {
    return false;
  }
  if (!isNonNegativeInt(value.business.level) || value.business.level < 1) return false;
  if (!Array.isArray(value.business.purchasedUpgrades)) return false;
  if (!Array.isArray(value.business.purchasedUpgradeIds)) return false;
  if (!isNonNegativeInt(value.business.totalUpgradeInvestment)) return false;
  if (!Array.isArray(value.business.activePassiveIds)) return false;
  if (!isRecord(value.business.signatureAbility)) return false;
  if (!isNonNegativeInt(value.cash)) return false;
  if (!isNonNegativeInt(value.reputation)) return false;
  if (
    !isNonNegativeInt(value.position) ||
    value.position >= ECONOMY_CONFIG.boardSize
  ) {
    return false;
  }
  if (
    !Array.isArray(value.inventory) ||
    value.inventory.length !== ECONOMY_CONFIG.inventorySlotCount
  ) {
    return false;
  }
  for (const slot of value.inventory) {
    if (!isValidInventorySlot(slot, seenInstanceIds)) return false;
  }
  if (!isNonNegativeInt(value.turnsCompleted)) return false;

  return true;
}

export function isValidGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  if (value.version !== 5) return false;
  if (typeof value.gameId !== 'string' || value.gameId.trim().length === 0) {
    return false;
  }
  if (typeof value.mode !== 'string' || !(value.mode in GAME_MODES_BY_ID)) return false;
  if (value.maxRounds !== null && !isNonNegativeInt(value.maxRounds)) return false;
  if (typeof value.phase !== 'string' || !VALID_PHASES.has(value.phase as TurnPhase)) {
    return false;
  }
  if (!isNonNegativeInt(value.round) || value.round < 1) return false;
  if (value.turnIndexInRound !== 0 && value.turnIndexInRound !== 1) return false;
  if (value.firstPlayerId !== null && !isValidPlayerId(value.firstPlayerId)) {
    return false;
  }
  if (!isValidPlayerId(value.activePlayerId)) return false;

  if (!isRecord(value.players)) return false;
  const seenInstanceIds = new Set<string>();
  if (!isValidPlayerState(value.players.mones, 'mones', seenInstanceIds)) return false;
  if (!isValidPlayerState(value.players.pril, 'pril', seenInstanceIds)) return false;

  if (!isRecord(value.startingRoll)) return false;
  if (!isNonNegativeInt(value.startingRoll.attempt) || value.startingRoll.attempt < 1) {
    return false;
  }
  if (!isValidPlayerId(value.startingRoll.activeRoller)) return false;
  if (!isRecord(value.startingRoll.rolls)) return false;
  if (typeof value.startingRoll.isAnimatingRoll !== 'boolean') return false;
  if (typeof value.startingRoll.isTie !== 'boolean') return false;

  if (value.lastDiceRoll !== null && !isValidDie(value.lastDiceRoll)) return false;

  if (!isRecord(value.diceState)) return false;
  if (
    value.diceState.originalRoll !== null &&
    !isValidDie(value.diceState.originalRoll)
  ) {
    return false;
  }
  if (
    value.diceState.effectiveRoll !== null &&
    !isValidDie(value.diceState.effectiveRoll)
  ) {
    return false;
  }
  if (value.diceState.doubleDiceOptions !== null) {
    if (
      !Array.isArray(value.diceState.doubleDiceOptions) ||
      value.diceState.doubleDiceOptions.length !== 2 ||
      !isValidDie(value.diceState.doubleDiceOptions[0]) ||
      !isValidDie(value.diceState.doubleDiceOptions[1])
    ) {
      return false;
    }
  }

  if (!isRecord(value.turnFlags)) return false;
  if (!isNonNegativeInt(value.turnFlags.turnNumber)) return false;
  if (typeof value.turnFlags.startIncomeApplied !== 'boolean') return false;
  if (typeof value.turnFlags.startPassBonusApplied !== 'boolean') return false;
  if (typeof value.turnFlags.tileResolved !== 'boolean') return false;
  if (typeof value.turnFlags.cardResolved !== 'boolean') return false;
  if (typeof value.turnFlags.legacyTurnCompatMode !== 'boolean') return false;
  if (typeof value.turnFlags.optionalItemUsedThisTurn !== 'boolean') return false;
  if (typeof value.turnFlags.defenseItemUsedThisTurn !== 'boolean') return false;
  if (typeof value.turnFlags.diceModifierUsedThisTurn !== 'boolean') return false;

  const typedPlayers = value.players as unknown as GameState['players'];
  const typedContext = {
    phase: value.phase as TurnPhase,
    activePlayerId: value.activePlayerId as PlayerId,
    players: typedPlayers,
  };
  for (const pid of ['mones', 'pril'] as const) {
    const integrity = validateBusinessUpgradeIntegrity(
      typedPlayers[pid].business,
      value.turnFlags.turnNumber,
      getMaxAllowedPersonalTurn(typedContext, pid),
    );
    if (!integrity.valid) return false;
  }

  if (!isRecord(value.turnModifiers)) return false;
  if (typeof value.turnModifiers.doubleDiceActive !== 'boolean') return false;
  if (!isNonNegativeInt(value.turnModifiers.incomeTileCashBonus)) return false;
  if (!isNonNegativeInt(value.turnModifiers.incomeTileReputationBonus)) return false;
  if (!isNonNegativeInt(value.turnModifiers.startPassBonus)) return false;
  if (!isNonNegativeInt(value.turnModifiers.marketItemDiscount)) return false;
  if (!isNonNegativeInt(value.turnModifiers.cardItemDiscount)) return false;
  if (!isNonNegativeInt(value.turnModifiers.upgradeDiscount)) return false;
  if (!isNonNegativeInt(value.turnModifiers.investmentUpgradeDiscount)) return false;

  let validatedPendingCard: PendingCard | null = null;
  if (value.pendingCard !== null) {
    if (!isRecord(value.pendingCard)) return false;
    const pc = value.pendingCard;
    if (typeof pc.cardId !== 'string' || !(pc.cardId in ALL_CARDS_BY_ID)) {
      return false;
    }
    if (pc.deckType !== 'CHANCE' && pc.deckType !== 'REWARD') return false;
    if (typeof pc.gameId !== 'string' || pc.gameId !== value.gameId) return false;
    if (!isValidPlayerId(pc.actorId)) return false;
    if (!isNonNegativeInt(pc.turnNumber)) return false;
    if (typeof pc.resolutionId !== 'string' || pc.resolutionId.length === 0) return false;
    if (pc.revealState !== 'FACE_DOWN' && pc.revealState !== 'REVEALED') return false;
    if (typeof pc.applied !== 'boolean') return false;
    if (
      pc.usesLegacyPhase3Variant !== undefined &&
      typeof pc.usesLegacyPhase3Variant !== 'boolean'
    ) {
      return false;
    }
    if (!Array.isArray(pc.appliedEffects)) return false;
    if (pc.pendingReward !== null) {
      if (!isRecord(pc.pendingReward)) return false;
      if (
        typeof pc.pendingReward.itemId !== 'string' ||
        !(pc.pendingReward.itemId in ITEMS_BY_ID)
      ) {
        return false;
      }
      if (
        typeof pc.pendingReward.sourceCardId !== 'string' ||
        !(pc.pendingReward.sourceCardId in ALL_CARDS_BY_ID)
      ) {
        return false;
      }
      if (
        typeof pc.pendingReward.resolutionId !== 'string' ||
        pc.pendingReward.resolutionId.length === 0
      ) {
        return false;
      }
    }
    validatedPendingCard = value.pendingCard as unknown as PendingCard;
  }

  if (value.pendingExpense !== null) {
    if (!isRecord(value.pendingExpense)) return false;
    if (typeof value.pendingExpense.id !== 'string') return false;
    if (
      value.pendingExpense.source !== 'TILE' &&
      value.pendingExpense.source !== 'CARD'
    ) {
      return false;
    }
    if (!isNonNegativeInt(value.pendingExpense.baseAmount)) return false;
  }

  if (!isRecord(value.shop)) return false;
  if (!Array.isArray(value.shop.offers)) return false;
  for (const offer of value.shop.offers) {
    if (!isRecord(offer)) return false;
    if (typeof offer.offerId !== 'string' || offer.offerId.length === 0) return false;
    if (typeof offer.itemId !== 'string' || !(offer.itemId in ITEMS_BY_ID)) {
      return false;
    }
    if (typeof offer.purchased !== 'boolean') return false;
    if (offer.paidPrice !== undefined && !isNonNegativeInt(offer.paidPrice)) {
      return false;
    }
  }

  if (
    !Array.isArray(value.shop.upgradeOffers) ||
    value.shop.upgradeOffers.length > ECONOMY_CONFIG.shopOfferCount
  ) {
    return false;
  }
  if (typeof value.shop.upgradeOffersInitialized !== 'boolean') return false;
  if (
    value.shop.upgradeOffersOwnerId !== null &&
    !isValidPlayerId(value.shop.upgradeOffersOwnerId)
  ) {
    return false;
  }

  if (!value.shop.upgradeOffersInitialized) {
    if (
      value.shop.upgradeOffers.length > 0 ||
      value.shop.upgradeOffersOwnerId !== null
    ) {
      return false;
    }
  } else {
    if (!isValidPlayerId(value.shop.upgradeOffersOwnerId)) return false;
    if (
      value.phase === 'SHOPPING' &&
      value.shop.upgradeOffersOwnerId !== value.activePlayerId
    ) {
      return false;
    }
    const ownerBusiness = typedPlayers[value.shop.upgradeOffersOwnerId].business;
    const ownerOwnedSet = new Set(ownerBusiness.purchasedUpgradeIds);
    const seenUpgradeOfferIds = new Set<string>();

    for (const uOffer of value.shop.upgradeOffers) {
      if (!isRecord(uOffer)) return false;
      if (typeof uOffer.offerId !== 'string' || uOffer.offerId.length === 0) return false;
      if (typeof uOffer.upgradeId !== 'string' || !isUpgradeId(uOffer.upgradeId)) {
        return false;
      }
      if (typeof uOffer.purchased !== 'boolean') return false;
      if (
        uOffer.paidPrice !== undefined &&
        !isNonNegativeInt(uOffer.paidPrice)
      ) {
        return false;
      }
      if (seenUpgradeOfferIds.has(uOffer.upgradeId)) return false;
      seenUpgradeOfferIds.add(uOffer.upgradeId);

      if (!uOffer.purchased && ownerOwnedSet.has(uOffer.upgradeId)) {
        return false;
      }
      if (uOffer.purchased && !ownerOwnedSet.has(uOffer.upgradeId)) {
        return false;
      }
    }
  }

  if (!isNonNegativeInt(value.shop.purchasesUsedThisTurn)) return false;
  if (!isNonNegativeInt(value.shop.maxPurchasesPerTurn)) return false;
  const purchasedItemCount = value.shop.offers.filter(
    (offer) => isRecord(offer) && offer.purchased === true,
  ).length;
  const purchasedUpgradeCount = value.shop.upgradeOffers.filter(
    (offer) => isRecord(offer) && offer.purchased === true,
  ).length;
  const totalPurchasedThisTurn = purchasedItemCount + purchasedUpgradeCount;
  if (
    value.shop.purchasesUsedThisTurn < totalPurchasedThisTurn ||
    value.shop.purchasesUsedThisTurn > value.shop.maxPurchasesPerTurn
  ) {
    return false;
  }
  if (!isNonNegativeInt(value.nextInstanceSeq)) return false;

  if (!isRecord(value.decks)) return false;
  if (
    typeof value.decks.chanceInitialized !== 'boolean' ||
    typeof value.decks.rewardInitialized !== 'boolean' ||
    !Array.isArray(value.decks.chanceDrawPile) ||
    !Array.isArray(value.decks.chanceDiscardPile) ||
    !Array.isArray(value.decks.rewardDrawPile) ||
    !Array.isArray(value.decks.rewardDiscardPile)
  ) {
    return false;
  }
  const deckCheck = validateDeckIntegrity(
    value.decks as unknown as DeckState,
    validatedPendingCard,
  );
  if (!deckCheck.valid) return false;

  if (!isRecord(value.roundSupport)) return false;
  if (
    !isNonNegativeInt(value.roundSupport.lastSupportEvaluatedRound) ||
    value.roundSupport.lastSupportEvaluatedRound > value.round
  ) {
    return false;
  }
  if (
    value.roundSupport.supportedPlayerId !== null &&
    !isValidPlayerId(value.roundSupport.supportedPlayerId)
  ) {
    return false;
  }
  if (!isNonNegativeInt(value.roundSupport.supportAmount)) return false;
  if (
    value.roundSupport.supportedPlayerId === null &&
    value.roundSupport.supportAmount !== 0
  ) {
    return false;
  }
  if (
    value.roundSupport.supportedPlayerId !== null &&
    value.roundSupport.supportAmount <= 0
  ) {
    return false;
  }
  if (!isNonNegativeInt(value.roundSupport.scoreDifferenceBeforeSupport)) {
    return false;
  }

  if (!Array.isArray(value.history)) return false;

  return true;
}

export function validateSaveEnvelope(raw: unknown): SaveEnvelope | null {
  if (!isRecord(raw)) return null;
  if (raw.schemaVersion !== SAVE_SCHEMA_VERSION) return null;
  if (!isNonNegativeInt(raw.revision)) return null;
  if (typeof raw.tabId !== 'string' || raw.tabId.length === 0) return null;
  if (typeof raw.savedAt !== 'string' || raw.savedAt.length === 0) return null;
  if (!isValidGameState(raw.state)) return null;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    revision: raw.revision,
    tabId: raw.tabId,
    savedAt: raw.savedAt,
    state: raw.state,
  };
}

export function validateGameSettings(raw: unknown): GameSettings | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.musicEnabled !== 'boolean') return null;
  if (typeof raw.sfxEnabled !== 'boolean') return null;
  if (typeof raw.animationsEnabled !== 'boolean') return null;
  return {
    musicEnabled: raw.musicEnabled,
    sfxEnabled: raw.sfxEnabled,
    animationsEnabled: raw.animationsEnabled,
    musicVolume: normalizeVolume(raw.musicVolume, DEFAULT_GAME_SETTINGS.musicVolume),
    sfxVolume: normalizeVolume(raw.sfxVolume, DEFAULT_GAME_SETTINGS.sfxVolume),
  };
}
