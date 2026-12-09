import { describe, expect, it } from 'vitest';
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
import type { GameSetupConfig, PurchasedUpgradeRecord } from '@/types';

const CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'minik-kitapci' },
  },
};

function makeV4Envelope(stateOverrides: Record<string, unknown> = {}) {
  const ref = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'v4-to-v5-game',
  });
  const upgradedMones = syncBusinessFromUpgrades(ref.players.mones.business, [
    {
      upgradeId: 'U01',
      paidPrice: 8,
      acquiredTurnNumber: 1,
      acquiredPersonalTurn: 1,
      lastTriggeredPersonalTurn: 1,
    } as PurchasedUpgradeRecord,
  ]);
  const { signatureAbility: _discardMones, ...legacyMonesBiz } = upgradedMones;
  const { signatureAbility: _discardPril, ...legacyPrilBiz } = ref.players.pril.business;
  void _discardMones;
  void _discardPril;

  const { roundSupport: _dropRoundSupport, ...refWithoutV5 } = ref;
  void _dropRoundSupport;

  return {
    schemaVersion: 4,
    revision: 9,
    tabId: 'tab-v4',
    savedAt: '2026-11-26T10:00:00.000Z',
    state: {
      ...refWithoutV5,
      version: 4,
      phase: 'SHOPPING',
      round: 5,
      turnIndexInRound: 0,
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      players: {
        mones: {
          ...ref.players.mones,
          cash: 72,
          reputation: 4,
          position: 9,
          turnsCompleted: 4,
          business: legacyMonesBiz,
        },
        pril: {
          ...ref.players.pril,
          cash: 15,
          reputation: 2,
          position: 4,
          turnsCompleted: 4,
          business: legacyPrilBiz,
        },
      },
      turnFlags: {
        ...ref.turnFlags,
        turnNumber: 9,
        startIncomeApplied: true,
        tileResolved: true,
      },
      shop: {
        generatedForTurn: 9,
        offers: [
          { offerId: 'legacy-s1', itemId: 'pazar-kuponu', purchased: false },
          { offerId: 'legacy-s2', itemId: 'semsiye', purchased: false },
          { offerId: 'legacy-s3', itemId: 'tamir-cantasi', purchased: false },
        ],
        upgradeOffers: [
          { offerId: 'legacy-u1', upgradeId: 'U01', purchased: true }, // Reliably resolved from purchasedUpgrades (paidPrice: 8)!
          { offerId: 'legacy-u2', upgradeId: 'U02', purchased: false },
          { offerId: 'legacy-u3', upgradeId: 'U03', purchased: false },
        ],
        upgradeOffersInitialized: true,
        upgradeOffersOwnerId: 'mones',
        purchasesUsedThisTurn: 1,
        maxPurchasesPerTurn: 1,
      },
      history: [],
      ...stateOverrides,
    },
  };
}

describe('Phase 5 Save Schema v5 Migration & Strict Validation', () => {
  it('migrates v4 saves to v5 with ZERO RNG, unused signatureAbility, roundSupport at migrated round, and never guesses item paidPrice', () => {
    const mathRandomSpy = Math.random;
    let rngCalled = false;
    Math.random = () => {
      rngCalled = true;
      return 0.5;
    };

    try {
      const res = migrateSaveEnvelope(makeV4Envelope());
      expect(rngCalled).toBe(false);
      if (!res.ok) throw new Error(`Migration failed: ${res.message}`);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.envelope.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
      expect(res.envelope.state.version).toBe(SAVE_SCHEMA_VERSION);

      // Zero retroactive support or resource alteration even though Mones >> Pril on migrated round 5
      expect(res.envelope.state.players.mones.cash).toBe(72);
      expect(res.envelope.state.players.pril.cash).toBe(15);
      expect(res.envelope.state.roundSupport).toEqual({
        lastSupportEvaluatedRound: 5,
        supportedPlayerId: null,
        supportAmount: 0,
        scoreDifferenceBeforeSupport: 0,
      });

      // Unused signatureAbility created cleanly for each player's business
      expect(res.envelope.state.players.mones.business.signatureAbility).toEqual({
        abilityUsed: false,
        usedAtTurnNumber: null,
        usedAtPersonalTurn: null,
        appliedEffectSummary: null,
      });
      expect(res.envelope.state.players.pril.business.signatureAbility).toEqual({
        abilityUsed: false,
        usedAtTurnNumber: null,
        usedAtPersonalTurn: null,
        appliedEffectSummary: null,
      });

      // Reliable upgrade paidPrice restored from purchasedUpgrades
      expect(res.envelope.state.shop.upgradeOffers[0]?.paidPrice).toBe(8);

      // Legacy v4 save with purchased shop offer (no upgrade bought) never guesses item paidPrice
      const itemPurchaseV4 = makeV4Envelope({
        shop: {
          generatedForTurn: 9,
          offers: [
            { offerId: 'legacy-s1', itemId: 'pazar-kuponu', purchased: true },
            { offerId: 'legacy-s2', itemId: 'semsiye', purchased: false },
            { offerId: 'legacy-s3', itemId: 'tamir-cantasi', purchased: false },
          ],
          upgradeOffers: [
            { offerId: 'legacy-u2', upgradeId: 'U02', purchased: false },
            { offerId: 'legacy-u3', upgradeId: 'U03', purchased: false },
            { offerId: 'legacy-u4', upgradeId: 'U04', purchased: false },
          ],
          upgradeOffersInitialized: true,
          upgradeOffersOwnerId: 'mones',
          purchasesUsedThisTurn: 1,
          maxPurchasesPerTurn: 1,
        },
      });
      const itemMigrated = migrateSaveEnvelope(itemPurchaseV4);
      expect(itemMigrated.ok).toBe(true);
      if (itemMigrated.ok) {
        expect(itemMigrated.envelope.state.shop.offers[0]?.paidPrice).toBeUndefined();
      }

      // Rehydrates and resumes seamlessly (e.g. Mones uses Sıcak İkram after setting remaining purchase quota)
      const resumed = rehydrateGameState(res.envelope.state);
      const canUseInTurn = dispatchGameAction(
        {
          ...resumed,
          shop: { ...resumed.shop, purchasesUsedThisTurn: 0 },
        },
        {
          type: 'USE_BUSINESS_ABILITY',
          gameId: resumed.gameId,
          actorId: 'mones',
          turnNumber: 9,
        },
      );
      expect(canUseInTurn.ok).toBe(true);
    } finally {
      Math.random = mathRandomSpy;
    }
  });

  it('rejects corrupted v5 saves without deleting raw localStorage', () => {
    const base = createInitialGameState(CONFIG, createSequenceRng([1, 2, 3]), {
      gameId: 'strict-v5',
    });

    // Corrupted signatureAbility & negative roundSupport must fail strict validation
    const badAbility = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      revision: 1,
      tabId: 't1',
      savedAt: '2026-11-27T00:00:00.000Z',
      state: {
        ...base,
        roundSupport: {
          lastSupportEvaluatedRound: 0,
          supportedPlayerId: 'mones',
          supportAmount: -3,
          scoreDifferenceBeforeSupport: 10,
        },
        players: {
          ...base.players,
          mones: {
            ...base.players.mones,
            business: {
              ...base.players.mones.business,
              signatureAbility: {
                abilityUsed: true,
                usedAtTurnNumber: null, // Invalid: used without turn number
                usedAtPersonalTurn: null,
                appliedEffectSummary: null,
              },
            },
          },
        },
      },
    };
    expect(validateSaveEnvelope(badAbility)).toBeNull();

    // Corrupted legacy v4 save fails with MIGRATION_FAILED while preserving raw localStorage intact
    const brokenV4 = makeV4Envelope();
    (brokenV4.state as Record<string, unknown>).players = {
      ...(brokenV4.state.players as Record<string, unknown>),
      mones: {
        ...(brokenV4.state.players as { mones: Record<string, unknown> }).mones,
        business: { invalidBusiness: true },
      },
    };
    const rawPayload = JSON.stringify(brokenV4);
    const storeMap = new Map<string, string>([[SAVE_STORAGE_KEY, rawPayload]]);
    let removed = false;
    const mockStorage: StorageLike = {
      getItem: (k) => storeMap.get(k) ?? null,
      setItem: (k, v) => {
        storeMap.set(k, v);
      },
      removeItem: (k) => {
        removed = true;
        storeMap.delete(k);
      },
    };

    const loadRes = loadSaveEnvelope(mockStorage);
    expect(loadRes.ok).toBe(false);
    if (!loadRes.ok) {
      expect(loadRes.errorCode).toBe('MIGRATION_FAILED');
    }
    expect(removed).toBe(false);
    expect(storeMap.get(SAVE_STORAGE_KEY)).toBe(rawPayload);

    // Rejects inconsistent v5 shop state (purchased: true while purchasesUsedThisTurn: 0) & preserves raw storage
    const inconsistentItemShop = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      revision: 2,
      tabId: 't-inconsistent-item',
      savedAt: '2026-11-27T00:00:00.000Z',
      state: {
        ...base,
        phase: 'SHOPPING',
        activePlayerId: 'mones',
        turnFlags: { ...base.turnFlags, turnNumber: 2, startIncomeApplied: true, tileResolved: true },
        shop: {
          generatedForTurn: 2,
          offers: [
            { offerId: 'o1', itemId: 'semsiye', purchased: true },
            { offerId: 'o2', itemId: 'sans-tilsimi', purchased: false },
          ],
          upgradeOffers: [],
          upgradeOffersInitialized: false,
          upgradeOffersOwnerId: null,
          purchasesUsedThisTurn: 0,
          maxPurchasesPerTurn: 1,
        },
      },
    };
    expect(validateSaveEnvelope(inconsistentItemShop)).toBeNull();

    const rawInconsistent = JSON.stringify(inconsistentItemShop);
    storeMap.set(SAVE_STORAGE_KEY, rawInconsistent);
    removed = false;
    const loadedInconsistent = loadSaveEnvelope(mockStorage);
    expect(loadedInconsistent.ok).toBe(false);
    if (!loadedInconsistent.ok) {
      expect(loadedInconsistent.errorCode).toBe('INVALID_SCHEMA');
    }
    expect(removed).toBe(false);
    expect(storeMap.get(SAVE_STORAGE_KEY)).toBe(rawInconsistent);
  });
});
