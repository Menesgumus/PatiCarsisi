import { describe, expect, it } from 'vitest';
import { createInitialGameState, getVisibleHistory } from '@/game-engine';
import { SAVE_STORAGE_KEY } from '@/lib/storage/keys';
import { migrateSaveEnvelope } from '@/lib/storage/migration';
import { loadSaveEnvelope, type StorageLike } from '@/lib/storage/persistence';
import type { GameLogEntry, GameSetupConfig, TurnPhase } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function buildLegacyV1Envelope(phase: TurnPhase) {
  const v2 = createInitialGameState(TEST_CONFIG);
  return {
    schemaVersion: 1,
    revision: 4,
    tabId: 'legacy-tab',
    savedAt: '2026-10-01T10:00:00.000Z',
    state: {
      version: 1,
      mode: 'classic',
      phase,
      round: 3,
      maxRounds: 15,
      firstPlayerId: 'mones',
      activePlayerId: 'pril',
      turnIndexInRound: 1,
      endlessFinishRequestedBy: null,
      endlessTargetRound: null,
      lastDiceRoll: phase === 'POST_ROLL' || phase === 'MOVING' ? 4 : null,
      activeActionId: phase === 'ROLLING' || phase === 'MOVING' ? 'act-1' : null,
      pendingMovement:
        phase === 'MOVING'
          ? { fromPosition: 2, toPosition: 6, steps: [3, 4, 5, 6], passedOrLandedStart: false }
          : null,
      pendingChoice:
        phase === 'AWAITING_CHOICE'
          ? {
              sourceTileIndex: 7,
              title: 'Kahve Molası',
              description: 'Seçim yap',
              options: [
                { id: 'cash', label: '+4 PP', cashDelta: 4, reputationDelta: 0 },
                { id: 'rep', label: '+1 İtibar', cashDelta: 0, reputationDelta: 1 },
              ],
            }
          : null,
      lastTileOutcome:
        phase === 'RESOLVING_TILE'
          ? {
              tileIndex: 1,
              tileType: 'INCOME',
              title: 'Gelir',
              description: 'Kazanç',
              cashDelta: 5,
              reputationDelta: 0,
              choiceLabel: null,
            }
          : null,
      startingRoll: v2.startingRoll,
      decks: v2.decks,
      lastLandedTileIndex: null,
      winnerId: null,
      turnFlags: {
        turnNumber: 6,
        startIncomeApplied: true,
        startPassBonusApplied: false,
        tileResolved: phase === 'SHOPPING',
      },
      players: {
        mones: {
          ...v2.players.mones,
          cash: 72,
          reputation: 3,
          position: 11,
          inventory: [
            { instanceId: 'legacy-m1', itemId: 'sans-tilsimi', acquiredAtRound: 1 },
            { instanceId: 'legacy-m2', itemId: 'indirim-kuponu', acquiredAtRound: 1 },
            null,
            null,
          ],
        },
        pril: {
          ...v2.players.pril,
          cash: 61,
          reputation: 2,
          position: 5,
          inventory: [
            { instanceId: 'legacy-p1', itemId: 'sans-tilsimi', acquiredAtRound: 1 },
            null,
            null,
            null,
          ],
        },
      },
      history: [
        {
          id: 'log-1',
          round: 2,
          turnNumber: 4,
          actorId: 'mones',
          message: 'Mönes turunu tamamladı.',
        },
      ],
    },
  };
}

describe('Schema v1 -> v2 Save Migration & Privacy', () => {
  const LEGACY_PHASES: TurnPhase[] = [
    'STARTING_ROLL',
    'TURN_HANDOVER',
    'TURN_START',
    'PRE_ROLL',
    'ROLLING',
    'POST_ROLL',
    'MOVING',
    'RESOLVING_TILE',
    'AWAITING_CHOICE',
    'SHOPPING',
    'GAME_OVER',
  ];

  it('migrates all legacy v1 phases safely to v2 without modifying cash, reputation, or positions', () => {
    for (const phase of LEGACY_PHASES) {
      const legacy = buildLegacyV1Envelope(phase);
      const outcome = migrateSaveEnvelope(legacy);
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) continue;

      expect(outcome.migrated).toBe(true);
      expect(outcome.envelope.schemaVersion).toBe(5);
      expect(outcome.envelope.state.version).toBe(5);
      expect(outcome.envelope.state.phase).toBe(phase);
      expect(outcome.envelope.state.players.mones.cash).toBe(72);
      expect(outcome.envelope.state.players.pril.cash).toBe(61);
      expect(outcome.envelope.state.players.mones.position).toBe(11);
      expect(outcome.envelope.state.players.mones.inventory[0]?.acquiredSource).toBe('STARTER');

      if (phase === 'SHOPPING') {
        expect(outcome.envelope.state.shop.generatedForTurn).toBe(6);
        expect(outcome.envelope.state.shop.offers).toHaveLength(3);
      }
    }
  });

  it('preserves raw localStorage v1 save when migration fails (never silently deletes legacy save)', () => {
    const legacy = buildLegacyV1Envelope('PRE_ROLL');
    // Inject duplicate instanceId across players to trigger migration validation error
    legacy.state.players.pril.inventory[0]!.instanceId = 'legacy-m1';
    const rawString = JSON.stringify(legacy);

    const map = new Map<string, string>([[SAVE_STORAGE_KEY, rawString]]);
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };

    const res = loadSaveEnvelope(storage);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('MIGRATION_FAILED');
    }
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(rawString);
  });

  it('filters PRIVATE history entries per active player', () => {
    const entries: GameLogEntry[] = [
      {
        id: '1',
        round: 1,
        turnNumber: 1,
        actorId: 'mones',
        message: 'Public log',
        visibility: 'PUBLIC',
      },
      {
        id: '2',
        round: 1,
        turnNumber: 1,
        actorId: 'mones',
        message: 'Mönes shopped secretly',
        visibility: 'PRIVATE',
        privateOwnerId: 'mones',
      },
      {
        id: '3',
        round: 1,
        turnNumber: 2,
        actorId: 'pril',
        message: 'Pril shopped secretly',
        visibility: 'PRIVATE',
        privateOwnerId: 'pril',
      },
    ];

    expect(getVisibleHistory(entries, 'mones').map((e) => e.id)).toEqual(['1', '2']);
    expect(getVisibleHistory(entries, 'pril').map((e) => e.id)).toEqual(['1', '3']);
  });
});
