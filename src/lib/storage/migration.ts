import { createInitialBusinessAbilityState } from '@/game-data/business-abilities';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import { ITEMS_BY_ID } from '@/game-data/items';
import { createUninitializedDecks } from '@/game-engine/decks';
import { createInitialRoundSupportState } from '@/game-engine/round-support';
import { generateShopOffers } from '@/game-engine/shop';
import {
  createEmptyDiceState,
  createEmptyTurnModifiers,
} from '@/game-engine/state-factory';
import type {
  GameLogEntry,
  InventoryItemInstance,
  ItemId,
  PlayerId,
  SaveEnvelope,
} from '@/types';
import { SAVE_SCHEMA_VERSION } from './keys';
import {
  isNonNegativeInt,
  isRecord,
  isValidDie,
  validateSaveEnvelope,
} from './validator';

export type MigrationOutcome =
  | { ok: true; envelope: SaveEnvelope; migrated: boolean }
  | { ok: false; isLegacyMigrationError: boolean; message: string };

const LEGACY_PHASE3_VARIANTS = new Set(['S14', 'S27', 'R07', 'R12']);

function migrateLegacyInventory(
  rawInventory: unknown,
  seenIds: Set<string>,
): (InventoryItemInstance | null)[] | null {
  if (
    !Array.isArray(rawInventory) ||
    rawInventory.length !== ECONOMY_CONFIG.inventorySlotCount
  ) {
    return null;
  }

  const migrated: (InventoryItemInstance | null)[] = [];
  for (const slot of rawInventory) {
    if (slot === null) {
      migrated.push(null);
      continue;
    }
    if (!isRecord(slot)) return null;
    if (typeof slot.instanceId !== 'string' || slot.instanceId.length === 0) {
      return null;
    }
    if (seenIds.has(slot.instanceId)) {
      return null;
    }
    seenIds.add(slot.instanceId);

    if (typeof slot.itemId !== 'string' || !(slot.itemId in ITEMS_BY_ID)) {
      return null;
    }

    migrated.push({
      instanceId: slot.instanceId,
      itemId: slot.itemId as ItemId,
      acquiredAtRound: isNonNegativeInt(slot.acquiredAtRound)
        ? Math.max(1, slot.acquiredAtRound)
        : 1,
      acquiredAtTurnNumber: isNonNegativeInt(slot.acquiredAtTurnNumber)
        ? slot.acquiredAtTurnNumber
        : 0,
      acquiredSource:
        slot.acquiredSource === 'SHOP' || slot.acquiredSource === 'REWARD'
          ? slot.acquiredSource
          : 'STARTER',
    });
  }

  return migrated;
}

function migrateLegacyHistory(rawHistory: unknown): GameLogEntry[] {
  if (!Array.isArray(rawHistory)) return [];
  const entries: GameLogEntry[] = [];

  for (let i = 0; i < rawHistory.length; i += 1) {
    const item = rawHistory[i];
    if (!isRecord(item)) continue;
    if (typeof item.message !== 'string') continue;

    const actorId: PlayerId | null =
      item.actorId === 'mones' || item.actorId === 'pril' ? item.actorId : null;

    entries.push({
      id:
        typeof item.id === 'string' && item.id.length > 0
          ? item.id
          : `migrated-log-${i + 1}`,
      round: isNonNegativeInt(item.round) ? Math.max(1, item.round) : 1,
      turnNumber: isNonNegativeInt(item.turnNumber) ? item.turnNumber : 0,
      actorId,
      message: item.message,
      visibility: item.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      ...(item.privateOwnerId === 'mones' || item.privateOwnerId === 'pril'
        ? { privateOwnerId: item.privateOwnerId }
        : {}),
    });
  }

  return entries.slice(-ECONOMY_CONFIG.maxHistoryEntries);
}

function shouldEnableMidTurnLegacyCompat(
  phase: unknown,
  turnNumber: unknown,
): boolean {
  if (!isNonNegativeInt(turnNumber) || turnNumber === 0) return false;
  return (
    phase === 'ROLLING' ||
    phase === 'POST_ROLL' ||
    phase === 'MOVING' ||
    phase === 'RESOLVING_TILE'
  );
}

function migrateLegacyBusiness(rawBusiness: unknown): Record<string, unknown> | null {
  if (!isRecord(rawBusiness)) return null;
  if (
    typeof rawBusiness.id !== 'string' ||
    !(rawBusiness.id in BUSINESSES_BY_ID)
  ) {
    return null;
  }

  const signatureAbility =
    rawBusiness.signatureAbility !== undefined
      ? rawBusiness.signatureAbility
      : createInitialBusinessAbilityState();

  // v4+ already stores purchasedUpgrades as single source of truth
  if (Array.isArray(rawBusiness.purchasedUpgrades)) {
    return {
      ...rawBusiness,
      signatureAbility,
    };
  }

  // v1/v2/v3 never sold upgrades; reject contradictory non-zero/non-empty upgrade fields rather than guessing
  const hasLegacyIds =
    Array.isArray(rawBusiness.purchasedUpgradeIds) &&
    rawBusiness.purchasedUpgradeIds.length > 0;
  const hasLegacyPassives =
    Array.isArray(rawBusiness.activePassiveIds) &&
    rawBusiness.activePassiveIds.length > 0;
  const hasLegacyInvestment =
    typeof rawBusiness.totalUpgradeInvestment === 'number' &&
    rawBusiness.totalUpgradeInvestment !== 0;
  const hasElevatedLevel =
    typeof rawBusiness.level === 'number' && rawBusiness.level !== 1;

  if (
    hasLegacyIds ||
    hasLegacyPassives ||
    hasLegacyInvestment ||
    hasElevatedLevel
  ) {
    return null;
  }

  return {
    id: rawBusiness.id,
    level: 1,
    purchasedUpgrades: [],
    purchasedUpgradeIds: [],
    totalUpgradeInvestment: 0,
    activePassiveIds: [],
    signatureAbility,
  };
}

function attachReliableUpgradePaidPrices(
  rawUpgradeOffers: unknown[],
  ownerBusiness: Record<string, unknown>,
): unknown[] {
  const purchasedUpgrades = Array.isArray(ownerBusiness.purchasedUpgrades)
    ? ownerBusiness.purchasedUpgrades
    : [];
  const paidPriceById = new Map<string, number>();
  for (const record of purchasedUpgrades) {
    if (
      isRecord(record) &&
      typeof record.upgradeId === 'string' &&
      isNonNegativeInt(record.paidPrice)
    ) {
      paidPriceById.set(record.upgradeId, record.paidPrice);
    }
  }

  return rawUpgradeOffers.map((offer) => {
    if (!isRecord(offer)) return offer;
    if (
      offer.purchased === true &&
      offer.paidPrice === undefined &&
      typeof offer.upgradeId === 'string' &&
      paidPriceById.has(offer.upgradeId)
    ) {
      return {
        ...offer,
        paidPrice: paidPriceById.get(offer.upgradeId),
      };
    }
    return offer;
  });
}

/**
 * Migrates schemaVersion 1, 2, 3, and 4 saves safely to schemaVersion 5 without RNG.
 * Never alters past cash, reputation, positions, inventories, completed upgrades,
 * ongoing pending card variants, or triggers retroactive round support.
 */
export function migrateSaveEnvelope(raw: unknown): MigrationOutcome {
  if (!isRecord(raw)) {
    return {
      ok: false,
      isLegacyMigrationError: false,
      message: 'Uyumsuz veya eksik kayıt verisi doğrulanamadı; mevcut kayıt korundu.',
    };
  }

  if (raw.schemaVersion === SAVE_SCHEMA_VERSION) {
    const validated = validateSaveEnvelope(raw);
    if (!validated) {
      return {
        ok: false,
        isLegacyMigrationError: false,
        message: 'Uyumsuz veya eksik kayıt verisi doğrulanamadı; mevcut kayıt korundu.',
      };
    }
    return { ok: true, envelope: validated, migrated: false };
  }

  if (
    raw.schemaVersion !== 1 &&
    raw.schemaVersion !== 2 &&
    raw.schemaVersion !== 3 &&
    raw.schemaVersion !== 4
  ) {
    return {
      ok: false,
      isLegacyMigrationError: false,
      message: 'Uyumsuz veya eksik kayıt verisi doğrulanamadı; mevcut kayıt korundu.',
    };
  }

  if (
    !isNonNegativeInt(raw.revision) ||
    typeof raw.tabId !== 'string' ||
    raw.tabId.length === 0 ||
    typeof raw.savedAt !== 'string' ||
    raw.savedAt.length === 0 ||
    !isRecord(raw.state)
  ) {
    return {
      ok: false,
      isLegacyMigrationError: true,
      message:
        'Eski sürüm oyun kaydı okunamadı. Güvenlik amacıyla eski kayıt silinmedi.',
    };
  }

  const s = raw.state;
  const expectedStateVersion = raw.schemaVersion;
  if (
    s.version !== expectedStateVersion ||
    !isRecord(s.players) ||
    !isRecord(s.players.mones) ||
    !isRecord(s.players.pril) ||
    !isRecord(s.turnFlags)
  ) {
    return {
      ok: false,
      isLegacyMigrationError: true,
      message:
        'Eski sürüm oyun kaydı Faz 5 yapısına aktarılamadı; mevcut kayıt korundu.',
    };
  }

  const monesBusiness = migrateLegacyBusiness(s.players.mones.business);
  const prilBusiness = migrateLegacyBusiness(s.players.pril.business);
  if (!monesBusiness || !prilBusiness) {
    return {
      ok: false,
      isLegacyMigrationError: true,
      message:
        'Eski kayıttaki işletme verisi çelişkili olduğu için migrasyon durduruldu; kayıt korundu.',
    };
  }

  const seenIds = new Set<string>();
  const monesInv = migrateLegacyInventory(s.players.mones.inventory, seenIds);
  const prilInv = migrateLegacyInventory(s.players.pril.inventory, seenIds);

  if (!monesInv || !prilInv) {
    return {
      ok: false,
      isLegacyMigrationError: true,
      message:
        'Eski kayıttaki envanter verisi doğrulanamadı; eski kayıt korundu.',
    };
  }

  const lastDiceRoll =
    s.lastDiceRoll === null || s.lastDiceRoll === undefined
      ? null
      : isValidDie(s.lastDiceRoll)
        ? s.lastDiceRoll
        : null;

  if (
    s.lastDiceRoll !== null &&
    s.lastDiceRoll !== undefined &&
    lastDiceRoll === null
  ) {
    return {
      ok: false,
      isLegacyMigrationError: true,
      message:
        'Eski kayıttaki zar değeri geçersiz olduğu için migrasyon durduruldu.',
    };
  }

  const isV3Plus = raw.schemaVersion === 3 || raw.schemaVersion === 4;
  const isV2Plus = raw.schemaVersion >= 2;

  const emptyDice = createEmptyDiceState();
  const baseModifiers = createEmptyTurnModifiers();
  const rawModifiers = isRecord(s.turnModifiers) ? s.turnModifiers : null;
  const migratedTurnModifiers = rawModifiers
    ? {
        ...baseModifiers,
        doubleDiceActive: Boolean(rawModifiers.doubleDiceActive),
        incomeTileCashBonus: isNonNegativeInt(rawModifiers.incomeTileCashBonus)
          ? rawModifiers.incomeTileCashBonus
          : 0,
        incomeTileReputationBonus: isNonNegativeInt(
          rawModifiers.incomeTileReputationBonus,
        )
          ? rawModifiers.incomeTileReputationBonus
          : 0,
        startPassBonus: isNonNegativeInt(rawModifiers.startPassBonus)
          ? rawModifiers.startPassBonus
          : 0,
        marketItemDiscount: isNonNegativeInt(rawModifiers.marketItemDiscount)
          ? rawModifiers.marketItemDiscount
          : 0,
        cardItemDiscount:
          isV3Plus && isNonNegativeInt(rawModifiers.cardItemDiscount)
            ? rawModifiers.cardItemDiscount
            : 0,
        upgradeDiscount:
          isV3Plus && isNonNegativeInt(rawModifiers.upgradeDiscount)
            ? rawModifiers.upgradeDiscount
            : 0,
        investmentUpgradeDiscount:
          raw.schemaVersion === 4 &&
          isNonNegativeInt(rawModifiers.investmentUpgradeDiscount)
            ? rawModifiers.investmentUpgradeDiscount
            : 0,
      }
    : baseModifiers;

  const migratedDiceState =
    isV2Plus && isRecord(s.diceState)
      ? s.diceState
      : lastDiceRoll !== null
        ? {
            ...emptyDice,
            originalRoll: lastDiceRoll,
            effectiveRoll: lastDiceRoll,
          }
        : emptyDice;

  const gameId =
    typeof s.gameId === 'string' && s.gameId.trim().length > 0
      ? s.gameId
      : `migrated-v${raw.schemaVersion}-r${raw.revision}`;

  let migratedPendingCard: Record<string, unknown> | null = null;
  if (raw.schemaVersion === 3 && isRecord(s.pendingCard)) {
    const cardId = s.pendingCard.cardId;
    migratedPendingCard = {
      ...s.pendingCard,
      ...(typeof cardId === 'string' && LEGACY_PHASE3_VARIANTS.has(cardId)
        ? { usesLegacyPhase3Variant: true }
        : {}),
    };
  } else if (raw.schemaVersion === 4 && isRecord(s.pendingCard)) {
    migratedPendingCard = { ...s.pendingCard };
  }

  const rawShop = isV2Plus && isRecord(s.shop) ? s.shop : null;
  const shopTurnNumber = isNonNegativeInt(s.turnFlags.turnNumber)
    ? s.turnFlags.turnNumber
    : 0;
  const migratedItemOffers =
    rawShop && Array.isArray(rawShop.offers) ? rawShop.offers : [];

  const deterministicItemOffers =
    s.phase === 'SHOPPING' && migratedItemOffers.length === 0
      ? generateShopOffers(shopTurnNumber, {
          rollDie: () => 1,
          pickIndex: (len) => (shopTurnNumber + len) % len,
        })
      : migratedItemOffers;

  const ownerBusinessForOffers =
    rawShop?.upgradeOffersOwnerId === 'pril' ? prilBusiness : monesBusiness;
  const migratedUpgradeOffers =
    raw.schemaVersion === 4 &&
    rawShop &&
    Array.isArray(rawShop.upgradeOffers)
      ? attachReliableUpgradePaidPrices(
          rawShop.upgradeOffers,
          ownerBusinessForOffers,
        )
      : [];

  const migratedShop = rawShop
    ? {
        generatedForTurn: isNonNegativeInt(rawShop.generatedForTurn)
          ? rawShop.generatedForTurn
          : s.phase === 'SHOPPING'
            ? shopTurnNumber
            : -1,
        offers: deterministicItemOffers,
        upgradeOffers: migratedUpgradeOffers,
        upgradeOffersInitialized:
          raw.schemaVersion === 4 &&
          typeof rawShop.upgradeOffersInitialized === 'boolean'
            ? rawShop.upgradeOffersInitialized
            : false,
        upgradeOffersOwnerId:
          raw.schemaVersion === 4 &&
          (rawShop.upgradeOffersOwnerId === 'mones' ||
            rawShop.upgradeOffersOwnerId === 'pril' ||
            rawShop.upgradeOffersOwnerId === null)
            ? rawShop.upgradeOffersOwnerId
            : null,
        purchasesUsedThisTurn: isNonNegativeInt(rawShop.purchasesUsedThisTurn)
          ? rawShop.purchasesUsedThisTurn
          : 0,
        maxPurchasesPerTurn: isNonNegativeInt(rawShop.maxPurchasesPerTurn)
          ? rawShop.maxPurchasesPerTurn
          : ECONOMY_CONFIG.maxPurchasesPerTurn,
      }
    : {
        generatedForTurn: s.phase === 'SHOPPING' ? shopTurnNumber : -1,
        offers: deterministicItemOffers,
        upgradeOffers: [],
        upgradeOffersInitialized: false,
        upgradeOffersOwnerId: null,
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: ECONOMY_CONFIG.maxPurchasesPerTurn,
      };

  const currentRound = isNonNegativeInt(s.round) ? Math.max(1, s.round) : 1;
  const migratedRoundSupport =
    s.roundSupport !== undefined
      ? s.roundSupport
      : createInitialRoundSupportState(currentRound);

  const candidateState: Record<string, unknown> = {
    ...s,
    version: 5,
    gameId,
    lastDiceRoll,
    diceState: migratedDiceState,
    pendingCard: migratedPendingCard,
    pendingExpense: isV2Plus ? (s.pendingExpense ?? null) : null,
    players: {
      mones: {
        ...s.players.mones,
        business: monesBusiness,
        inventory: monesInv,
      },
      pril: {
        ...s.players.pril,
        business: prilBusiness,
        inventory: prilInv,
      },
    },
    turnFlags: {
      ...s.turnFlags,
      cardResolved: isV3Plus ? Boolean(s.turnFlags.cardResolved) : false,
      legacyTurnCompatMode:
        (isV3Plus && Boolean(s.turnFlags.legacyTurnCompatMode)) ||
        shouldEnableMidTurnLegacyCompat(s.phase, s.turnFlags.turnNumber),
      optionalItemUsedThisTurn: isV2Plus
        ? Boolean(s.turnFlags.optionalItemUsedThisTurn)
        : false,
      defenseItemUsedThisTurn: isV2Plus
        ? Boolean(s.turnFlags.defenseItemUsedThisTurn)
        : false,
      diceModifierUsedThisTurn: isV2Plus
        ? Boolean(s.turnFlags.diceModifierUsedThisTurn)
        : false,
    },
    turnModifiers: migratedTurnModifiers,
    shop: migratedShop,
    roundSupport: migratedRoundSupport,
    nextInstanceSeq:
      isV2Plus && isNonNegativeInt(s.nextInstanceSeq)
        ? s.nextInstanceSeq
        : 20,
    decks:
      isV3Plus && isRecord(s.decks) ? s.decks : createUninitializedDecks(),
    history: migrateLegacyHistory(s.history),
  };

  const envelope = validateSaveEnvelope({
    schemaVersion: SAVE_SCHEMA_VERSION,
    revision: raw.revision,
    tabId: raw.tabId,
    savedAt: raw.savedAt,
    state: candidateState,
  });

  if (!envelope) {
    return {
      ok: false,
      isLegacyMigrationError: true,
      message:
        'Eski sürüm oyun kaydı Faz 5 doğrulamasından geçemedi; kayıt korundu.',
    };
  }

  return { ok: true, envelope, migrated: true };
}
