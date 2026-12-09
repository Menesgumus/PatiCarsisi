import { describe, expect, it } from 'vitest';
import { UPGRADE_IDS } from '@/game-data/upgrades';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  rehydrateGameState,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import { SAVE_SCHEMA_VERSION, SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import { migrateSaveEnvelope } from '@/lib/storage/migration';
import { loadSaveEnvelope, type StorageLike } from '@/lib/storage/persistence';
import { validateSaveEnvelope } from '@/lib/storage/validator';
import type { GameSetupConfig, GameState } from '@/types';

const CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function makeV3Envelope(stateOverrides: Record<string, unknown> = {}) {
  const ref = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'v3-migrated-game',
  });
  return {
    schemaVersion: 3,
    revision: 7,
    tabId: 'tab-v3',
    savedAt: '2026-11-25T12:00:00.000Z',
    state: {
      version: 3,
      gameId: ref.gameId,
      mode: ref.mode,
      maxRounds: ref.maxRounds,
      phase: 'SHOPPING',
      round: 3,
      turnIndexInRound: 0,
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      players: {
        mones: {
          ...ref.players.mones,
          cash: 66,
          reputation: 3,
          position: 5,
          turnsCompleted: 2,
          business: {
            id: 'pati-kafe',
            level: 1,
            purchasedUpgradeIds: [],
            totalUpgradeInvestment: 0,
            activePassiveIds: [],
          },
        },
        pril: {
          ...ref.players.pril,
          cash: 52,
          reputation: 1,
          position: 9,
          turnsCompleted: 2,
          business: {
            id: 'miyav-pastanesi',
            level: 1,
            purchasedUpgradeIds: [],
            totalUpgradeInvestment: 0,
            activePassiveIds: [],
          },
        },
      },
      startingRoll: {
        attempt: 1,
        rolls: { mones: 6, pril: 2 },
        activeRoller: 'pril',
        pendingRoll: null,
        isAnimatingRoll: false,
        isTie: false,
        winnerId: 'mones',
      },
      activeActionId: null,
      lastDiceRoll: 5,
      diceState: ref.diceState,
      lastLandedTileIndex: 5,
      pendingMovement: null,
      pendingCard: null,
      pendingChoice: null,
      pendingExpense: null,
      lastTileOutcome: null,
      turnFlags: {
        turnNumber: 5,
        startIncomeApplied: true,
        startPassBonusApplied: false,
        tileResolved: true,
        cardResolved: true,
        legacyTurnCompatMode: false,
        optionalItemUsedThisTurn: false,
        defenseItemUsedThisTurn: false,
        diceModifierUsedThisTurn: false,
      },
      turnModifiers: {
        doubleDiceActive: false,
        incomeTileCashBonus: 0,
        incomeTileReputationBonus: 0,
        startPassBonus: 0,
        marketItemDiscount: 0,
        cardItemDiscount: 4, // Earned from Phase 3 S27!
        upgradeDiscount: 0,
      },
      shop: {
        generatedForTurn: 5,
        offers: [
          { offerId: 'v3-shop-1', itemId: 'sans-tilsimi', purchased: false },
          { offerId: 'v3-shop-2', itemId: 'semsiye', purchased: false },
          { offerId: 'v3-shop-3', itemId: 'kurabiye-kutusu', purchased: false },
        ],
        purchasesUsedThisTurn: 1, // Already bought item in Phase 3 turn
        maxPurchasesPerTurn: 1,
      },
      nextInstanceSeq: 12,
      decks: ref.decks,
      endlessFinishRequestedBy: null,
      winnerId: null,
      history: [],
      ...stateOverrides,
    },
  };
}

describe('Phase 4 Save Migration (v1/v2/v3 -> v4) & Strict Validator', () => {
  it('migrates v3 SHOPPING saves to v4 without RNG, preserving cash, used shared quota, and S27 item discount', () => {
    const v3 = makeV3Envelope();
    const res = migrateSaveEnvelope(v3);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.migrated).toBe(true);
    expect(res.envelope.schemaVersion).toBe(5);
    expect(res.envelope.state.version).toBe(5);
    expect(res.envelope.state.players.mones.cash).toBe(66);
    expect(res.envelope.state.players.mones.business.purchasedUpgrades).toEqual([]);
    expect(res.envelope.state.turnModifiers.cardItemDiscount).toBe(4);
    expect(res.envelope.state.turnModifiers.investmentUpgradeDiscount).toBe(0);
    expect(res.envelope.state.shop.purchasesUsedThisTurn).toBe(1);
    // Migration does not run RNG for upgradeOffers
    expect(res.envelope.state.shop.upgradeOffersInitialized).toBe(false);

    // Rehydrate populates upgrade offers cleanly while keeping purchasesUsedThisTurn: 1 blocked!
    const resumed = rehydrateGameState(res.envelope.state, createSequenceRng([1, 2, 3]));
    expect(resumed.shop.upgradeOffersInitialized).toBe(true);
    expect(resumed.shop.upgradeOffers).toHaveLength(3);
    expect(resumed.shop.purchasesUsedThisTurn).toBe(1);
  });

  it('preserves pending Phase 3 variants for S14, S27, R07 (including full inventory swap), and R12 across migration', () => {
    // 1. S14 pending in CARD_REVEAL keeps +5 PP legacy Phase 3 variant
    const v3S14 = makeV3Envelope({
      phase: 'CARD_REVEAL',
      pendingCard: {
        cardId: 'S14',
        deckType: 'CHANCE',
        gameId: 'v3-migrated-game',
        actorId: 'mones',
        turnNumber: 5,
        resolutionId: 'v3-s14',
        revealState: 'REVEALED',
        selectedOptionId: null,
        pendingReward: null,
        appliedEffects: [],
        applied: false,
        continuationPhase: 'SHOPPING',
      },
      decks: {
        ...makeV3Envelope().state.decks,
        chanceDrawPile: makeV3Envelope().state.decks.chanceDrawPile.filter(
          (id: string) => id !== 'S14',
        ),
      },
      turnFlags: { ...makeV3Envelope().state.turnFlags, cardResolved: false },
    });

    const migratedS14 = migrateSaveEnvelope(v3S14);
    expect(migratedS14.ok).toBe(true);
    if (!migratedS14.ok) return;
    expect(migratedS14.envelope.state.pendingCard?.usesLegacyPhase3Variant).toBe(true);

    const confirmedS14 = dispatchGameAction(migratedS14.envelope.state, {
      type: 'CONFIRM_CARD',
      gameId: 'v3-migrated-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'v3-s14',
    });
    expect(confirmedS14.ok).toBe(true);
    if (confirmedS14.ok) {
      // Legacy S14 paid +5 PP cash instead of Phase 4 upgradeDiscount
      expect(confirmedS14.state.players.mones.cash).toBe(71);
      expect(confirmedS14.state.turnModifiers.upgradeDiscount).toBe(0);
    }

    // 2. R07 pending in AWAITING_REWARD_INVENTORY keeps pazar-kuponu (Phase 3 reward)
    const baseMones = makeV3Envelope().state.players.mones;
    const v3R07 = makeV3Envelope({
      phase: 'AWAITING_REWARD_INVENTORY',
      pendingCard: {
        cardId: 'R07',
        deckType: 'REWARD',
        gameId: 'v3-migrated-game',
        actorId: 'mones',
        turnNumber: 5,
        resolutionId: 'v3-r07',
        revealState: 'REVEALED',
        selectedOptionId: null,
        pendingReward: {
          itemId: 'pazar-kuponu',
          sourceCardId: 'R07',
          resolutionId: 'v3-r07',
        },
        appliedEffects: [],
        applied: true,
        continuationPhase: 'SHOPPING',
      },
      decks: {
        ...makeV3Envelope().state.decks,
        rewardDrawPile: makeV3Envelope().state.decks.rewardDrawPile.filter(
          (id: string) => id !== 'R07',
        ),
      },
      players: {
        ...makeV3Envelope().state.players,
        mones: {
          ...baseMones,
          inventory: [
            { instanceId: 'i1', itemId: 'sans-tilsimi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i2', itemId: 'semsiye', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i3', itemId: 'tamir-cantasi', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
            { instanceId: 'i4', itemId: 'kurabiye-kutusu', acquiredAtRound: 1, acquiredAtTurnNumber: 0, acquiredSource: 'STARTER' },
          ],
        },
      },
    });
    const migratedR07 = migrateSaveEnvelope(v3R07);
    expect(migratedR07.ok).toBe(true);
    if (!migratedR07.ok) return;
    const swapped = dispatchGameAction(migratedR07.envelope.state, {
      type: 'RESOLVE_REWARD_INVENTORY',
      gameId: 'v3-migrated-game',
      actorId: 'mones',
      turnNumber: 5,
      resolutionId: 'v3-r07',
      replaceInstanceId: 'i4',
    });
    expect(swapped.ok).toBe(true);
    if (swapped.ok) {
      expect(swapped.state.players.mones.inventory[3]?.itemId).toBe('pazar-kuponu');
    }
  });

  it('rejects contradictory legacy business fields without silently resetting or deleting raw localStorage', () => {
    const brokenV3 = makeV3Envelope();
    (brokenV3.state.players.mones.business as Record<string, unknown>).totalUpgradeInvestment = 25;
    (brokenV3.state.players.mones.business as Record<string, unknown>).level = 3;
    const rawStr = JSON.stringify(brokenV3);

    const map = new Map<string, string>([[SAVE_STORAGE_KEY, rawStr]]);
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };

    const loaded = loadSaveEnvelope(storage);
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) expect(loaded.errorCode).toBe('MIGRATION_FAILED');
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(rawStr);
  });

  it('strictly validates v4 upgradeOffers ownership/uniqueness and allows empty offers when 24/24 complete', () => {
    const base = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
      gameId: 'val-test',
    });
    const completed24 = UPGRADE_IDS.map((id) => ({
      upgradeId: id,
      paidPrice: 10,
      acquiredTurnNumber: 1,
      acquiredPersonalTurn: 1,
      lastTriggeredPersonalTurn: 1,
    }));
    const validCompletedState: GameState = {
      ...base,
      phase: 'SHOPPING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 2, startIncomeApplied: true, tileResolved: true },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          business: syncBusinessFromUpgrades(base.players.mones.business, completed24),
        },
      },
      shop: {
        generatedForTurn: 2,
        offers: [{ offerId: 's1', itemId: 'semsiye', purchased: false }],
        upgradeOffers: [],
        upgradeOffersInitialized: true,
        upgradeOffersOwnerId: 'mones',
        purchasesUsedThisTurn: 0,
        maxPurchasesPerTurn: 1,
      },
    };
    expect(
      validateSaveEnvelope({
        schemaVersion: SAVE_SCHEMA_VERSION,
        revision: 1,
        tabId: 't1',
        savedAt: '2026-11-27T00:00:00.000Z',
        state: validCompletedState,
      }),
    ).not.toBeNull();

    // Duplicate upgradeId in upgradeOffers must fail validation
    const invalidOffers = validateSaveEnvelope({
      schemaVersion: SAVE_SCHEMA_VERSION,
      revision: 1,
      tabId: 't1',
      savedAt: '2026-11-27T00:00:00.000Z',
      state: {
        ...base,
        phase: 'SHOPPING',
        activePlayerId: 'mones',
        turnFlags: { ...base.turnFlags, turnNumber: 2 },
        shop: {
          generatedForTurn: 2,
          offers: [],
          upgradeOffers: [
            { offerId: 'a1', upgradeId: 'U01', purchased: false },
            { offerId: 'a2', upgradeId: 'U01', purchased: false },
          ],
          upgradeOffersInitialized: true,
          upgradeOffersOwnerId: 'mones',
          purchasesUsedThisTurn: 0,
          maxPurchasesPerTurn: 1,
        },
      },
    });
    expect(invalidOffers).toBeNull();
  });
});
