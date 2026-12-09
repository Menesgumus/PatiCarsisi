import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  rehydrateGameState,
} from '@/game-engine';
import { SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import {
  loadSaveEnvelope,
  saveGameState,
  type StorageLike,
} from '@/lib/storage/persistence';
import type { GameSetupConfig } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function createMemoryStorage(options?: { failWrite?: boolean }): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      if (options?.failWrite) {
        throw new Error('QuotaExceededError');
      }
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('Auto-Save Persistence & Rehydrate Safety', () => {
  it('saves and reloads full game state accurately', () => {
    const storage = createMemoryStorage();
    const state = createInitialGameState(TEST_CONFIG);

    const saved = saveGameState(state, 1, 'tab-1', storage);
    expect(saved.ok).toBe(true);

    const loaded = loadSaveEnvelope(storage);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.data?.revision).toBe(1);
    expect(loaded.data?.state.players.mones.cash).toBe(45);
  });

  it('rejects corrupted JSON and mismatched schema versions without throwing or silently deleting raw storage', () => {
    const storage = createMemoryStorage();
    const corruptedJson = '{broken-json';
    storage.setItem(SAVE_STORAGE_KEY, corruptedJson);

    const badJson = loadSaveEnvelope(storage);
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) expect(badJson.errorCode).toBe('INVALID_JSON');
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(corruptedJson);

    const mismatchedSchema = JSON.stringify({
      schemaVersion: 99,
      revision: 1,
      tabId: 't',
      savedAt: 'x',
      state: {},
    });
    storage.setItem(SAVE_STORAGE_KEY, mismatchedSchema);
    const badSchema = loadSaveEnvelope(storage);
    expect(badSchema.ok).toBe(false);
    if (!badSchema.ok) expect(badSchema.errorCode).toBe('INVALID_SCHEMA');
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(mismatchedSchema);
  });

  it('returns an explicit error when localStorage write fails', () => {
    const storage = createMemoryStorage({ failWrite: true });
    const state = createInitialGameState(TEST_CONFIG);
    const res = saveGameState(state, 1, 'tab-1', storage);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('QUOTA_EXCEEDED');
    }
  });

  it('rehydrates TURN_START, ROLLING, and MOVING without double-applying income or re-rolling dice', () => {
    // 1. TURN_START rehydrate applies +3 PP only once
    const base = createInitialGameState(TEST_CONFIG);
    const turnStartState = {
      ...base,
      phase: 'TURN_START' as const,
      firstPlayerId: 'mones' as const,
      activePlayerId: 'mones' as const,
      turnFlags: {
        ...base.turnFlags,
        turnNumber: 1,
        startIncomeApplied: false,
        startPassBonusApplied: false,
        tileResolved: false,
      },
    };
    const rehydratedTurnStart = rehydrateGameState(turnStartState);
    expect(rehydratedTurnStart.phase).toBe('PRE_ROLL');
    expect(rehydratedTurnStart.players.mones.cash).toBe(48);
    expect(rehydrateGameState(rehydratedTurnStart).players.mones.cash).toBe(48);

    // 2. ROLLING rehydrate moves to POST_ROLL with same pending dice
    const rolled = dispatchGameAction(
      rehydratedTurnStart,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([6]),
    );
    if (!rolled.ok) throw new Error(rolled.reason);
    const rehydratedRolling = rehydrateGameState(rolled.state);
    expect(rehydratedRolling.phase).toBe('POST_ROLL');
    expect(rehydratedRolling.lastDiceRoll).toBe(6);

    // 3. MOVING rehydrate from pos 26 with dice 2 -> lands on 0 and gives +12 PP ONCE
    const movingState = {
      ...rehydratedRolling,
      phase: 'MOVING' as const,
      activeActionId: 'move-t1',
      players: {
        ...rehydratedRolling.players,
        mones: { ...rehydratedRolling.players.mones, position: 26, cash: 48 },
      },
      pendingMovement: {
        diceValue: 2,
        fromPosition: 26,
        toPosition: 0,
        steps: [27, 0],
        passedOrLandedStart: true,
      },
    };
    const rehydratedMoving = rehydrateGameState(movingState);
    expect(rehydratedMoving.phase).toBe('RESOLVING_TILE');
    expect(rehydratedMoving.players.mones.position).toBe(0);
    expect(rehydratedMoving.players.mones.cash).toBe(60);
    // Second rehydrate does not add +12 PP again
    expect(rehydrateGameState(rehydratedMoving).players.mones.cash).toBe(60);
  });
});
