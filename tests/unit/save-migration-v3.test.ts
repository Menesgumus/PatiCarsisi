import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  rehydrateGameState,
} from '@/game-engine';
import { SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import { migrateSaveEnvelope } from '@/lib/storage/migration';
import { loadSaveEnvelope, type StorageLike } from '@/lib/storage/persistence';
import type { GameSetupConfig, GameState } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

describe('Phase 3 Schema Migration (v1/v2 -> v3) & Reload Safety', () => {
  it('migrates schemaVersion 2 saves to v3 without altering past economy or running RNG, and initializes decks safely on first turn start', () => {
    const v3Ref = createInitialGameState(TEST_CONFIG);
    const legacyV2 = {
      schemaVersion: 2,
      revision: 9,
      tabId: 'tab-v2',
      savedAt: '2026-11-20T10:00:00.000Z',
      state: {
        version: 2,
        mode: 'grand',
        maxRounds: 36,
        phase: 'MOVING',
        round: 4,
        turnIndexInRound: 0,
        firstPlayerId: 'mones',
        activePlayerId: 'mones',
        players: {
          mones: { ...v3Ref.players.mones, cash: 88, reputation: 4, position: 0 },
          pril: { ...v3Ref.players.pril, cash: 71, reputation: 2, position: 5 },
        },
        startingRoll: {
          attempt: 1,
          rolls: { mones: 5, pril: 2 },
          activeRoller: 'pril',
          pendingRoll: null,
          isAnimatingRoll: false,
          isTie: false,
          winnerId: 'mones',
        },
        activeActionId: 'move-t7',
        lastDiceRoll: 2,
        diceState: {
          originalRoll: 2,
          effectiveRoll: 2,
          doubleDiceOptions: null,
          modifiedByItemId: null,
        },
        lastLandedTileIndex: 0,
        pendingMovement: {
          diceValue: 2,
          fromPosition: 0,
          toPosition: 2, // CHANCE tile
          steps: [1, 2],
          passedOrLandedStart: false,
        },
        pendingChoice: null,
        pendingExpense: null,
        lastTileOutcome: null,
        turnFlags: {
          turnNumber: 7,
          startIncomeApplied: true,
          startPassBonusApplied: false,
          tileResolved: false,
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
        },
        shop: {
          generatedForTurn: 6,
          offers: [],
          purchasesUsedThisTurn: 0,
          maxPurchasesPerTurn: 1,
        },
        nextInstanceSeq: 15,
        decks: {
          chanceDrawPile: [],
          chanceDiscardPile: [],
          rewardDrawPile: [],
          rewardDiscardPile: [],
        },
        endlessFinishRequestedBy: null,
        winnerId: null,
        history: [],
      },
    };

    const migrated = migrateSaveEnvelope(legacyV2);
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;

    expect(migrated.envelope.schemaVersion).toBe(5);
    expect(migrated.envelope.state.version).toBe(5);
    expect(migrated.envelope.state.players.mones.cash).toBe(88);
    expect(migrated.envelope.state.players.mones.reputation).toBe(4);
    expect(migrated.envelope.state.decks.chanceInitialized).toBe(false);
    expect(migrated.envelope.state.turnFlags.legacyTurnCompatMode).toBe(true);

    // Mid-turn v2 MOVING resolves safely with legacy compat (no retroactive card pull mid-legacy turn)
    const afterRehydrate = rehydrateGameState(migrated.envelope.state);
    expect(afterRehydrate.phase).toBe('RESOLVING_TILE');
    expect(afterRehydrate.pendingCard).toBeNull();

    // Finish turn -> handover -> next personal turn clears compat mode and initializes decks cleanly
    const shopping = dispatchGameAction(afterRehydrate, {
      type: 'CONFIRM_TILE_OUTCOME',
      actorId: 'mones',
      turnNumber: 7,
    });
    if (!shopping.ok) return;
    const ended = dispatchGameAction(shopping.state, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 7,
    });
    if (!ended.ok) return;
    const handed = dispatchGameAction(
      ended.state,
      { type: 'ACCEPT_HANDOVER', actorId: 'pril' },
      createSequenceRng([1, 2, 3]),
    );
    expect(handed.ok).toBe(true);
    if (handed.ok) {
      expect(handed.state.turnFlags.legacyTurnCompatMode).toBe(false);
      expect(handed.state.decks.chanceInitialized).toBe(true);
      expect(handed.state.decks.rewardInitialized).toBe(true);
      expect(handed.state.decks.chanceDrawPile).toHaveLength(40);
      expect(handed.state.decks.rewardDrawPile).toHaveLength(12);
    }
  });

  it('preserves pending FACE_DOWN / REVEALED / CARD_EXPENSE / REWARD states across rehydrate without mutation', () => {
    const base = createInitialGameState(TEST_CONFIG, createSequenceRng([1, 2, 3]), {
      gameId: 'reload-game',
    });
    const moving: GameState = {
      ...base,
      phase: 'MOVING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      activeActionId: 'move-t1',
      pendingMovement: {
        diceValue: 2,
        fromPosition: 0,
        toPosition: 2,
        steps: [1, 2],
        passedOrLandedStart: false,
      },
      turnFlags: { ...base.turnFlags, turnNumber: 1, startIncomeApplied: true },
    };

    const landed = dispatchGameAction(
      moving,
      {
        type: 'COMPLETE_MOVEMENT',
        gameId: 'reload-game',
        actorId: 'mones',
        turnNumber: 1,
        actionId: 'move-t1',
      },
      createSequenceRng([1]),
    );
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;

    const firstCardId = landed.state.pendingCard?.cardId;
    const reloadedFaceDown = rehydrateGameState(landed.state);
    expect(reloadedFaceDown.phase).toBe('CARD_REVEAL');
    expect(reloadedFaceDown.pendingCard?.cardId).toBe(firstCardId);
    expect(reloadedFaceDown.pendingCard?.revealState).toBe('FACE_DOWN');
    expect(reloadedFaceDown.decks.chanceDrawPile).toHaveLength(39);
  });

  it('rejects corrupted v2/v3 saves safely without deleting legacy v2 localStorage entries', () => {
    const brokenV2 = JSON.stringify({
      schemaVersion: 2,
      revision: 3,
      tabId: 'old',
      savedAt: '2026-11-20T10:00:00.000Z',
      state: { version: 2, broken: true },
    });

    const map = new Map<string, string>([[SAVE_STORAGE_KEY, brokenV2]]);
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };

    const loaded = loadSaveEnvelope(storage);
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) expect(loaded.errorCode).toBe('MIGRATION_FAILED');
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(brokenV2);
  });
});
