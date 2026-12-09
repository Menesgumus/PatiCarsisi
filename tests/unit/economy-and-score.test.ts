import { describe, expect, it } from 'vitest';
import {
  applyCashDelta,
  applyReputationDelta,
  calculatePlayerScore,
  createInitialGameState,
  dispatchGameAction,
  getBusinessLevelInfo,
  getScoreBreakdown,
} from '@/game-engine';
import type { GameSetupConfig } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

describe('Economy, Starter State, Score & Business Level Thresholds', () => {
  it('initializes both players with 45 PP, 0 reputation, level 1 business, and 2 starter items in 4 slots', () => {
    const state = createInitialGameState(TEST_CONFIG);

    for (const id of ['mones', 'pril'] as const) {
      const player = state.players[id];
      expect(player.cash).toBe(45);
      expect(player.reputation).toBe(0);
      expect(player.business.level).toBe(1);
      expect(player.business.purchasedUpgradeIds).toEqual([]);
      expect(player.inventory).toHaveLength(4);
      expect(player.inventory[0]?.itemId).toBe('sans-tilsimi');
      expect(player.inventory[1]?.itemId).toBe('indirim-kuponu');
      expect(player.inventory[2]).toBeNull();
      expect(player.inventory[3]).toBeNull();
    }
  });

  it('applies +3 PP turn start income exactly once', () => {
    let state = createInitialGameState(TEST_CONFIG);
    state = {
      ...state,
      phase: 'TURN_START',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: {
        ...state.turnFlags,
        turnNumber: 1,
        startIncomeApplied: false,
        startPassBonusApplied: false,
        tileResolved: false,
      },
    };

    const res = dispatchGameAction(state, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.players.mones.cash).toBe(48);
    expect(res.state.turnFlags.startIncomeApplied).toBe(true);
    expect(res.state.phase).toBe('PRE_ROLL');

    const duplicate = dispatchGameAction(res.state, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(duplicate.ok).toBe(false);
  });

  it('clamps cash and reputation at 0 (never negative)', () => {
    expect(applyCashDelta(4, -10)).toEqual({ nextCash: 0, appliedDelta: -4 });
    expect(applyReputationDelta(1, -5)).toEqual({
      nextReputation: 0,
      appliedDelta: -1,
    });
  });

  it('computes final score with cash + floor(upgradeInvestment * 0.60) + reputation * 5', () => {
    const base = createInitialGameState(TEST_CONFIG);
    const player = {
      ...base.players.mones,
      cash: 83,
      reputation: 4,
      business: {
        ...base.players.mones.business,
        totalUpgradeInvestment: 35, // floor(35 * 0.60) = 21
      },
    };

    const breakdown = getScoreBreakdown(player);
    expect(breakdown.businessValue).toBe(21);
    expect(breakdown.reputationScore).toBe(20);
    expect(breakdown.totalScore).toBe(124);
    expect(calculatePlayerScore(player)).toBe(124);
  });

  it('evaluates business level thresholds L1..L5 and remaining upgrades accurately', () => {
    expect(getBusinessLevelInfo(0)).toMatchObject({
      level: 1,
      remainingForNextLevel: 2,
      isMaxLevel: false,
    });
    expect(getBusinessLevelInfo(1)).toMatchObject({
      level: 1,
      remainingForNextLevel: 1,
      progressPercent: 50,
    });
    expect(getBusinessLevelInfo(2)).toMatchObject({
      level: 2,
      remainingForNextLevel: 2,
      progressPercent: 0,
    });
    expect(getBusinessLevelInfo(5)).toMatchObject({
      level: 3,
      remainingForNextLevel: 2,
    });
    expect(getBusinessLevelInfo(9)).toMatchObject({
      level: 4,
      remainingForNextLevel: 1,
    });
    expect(getBusinessLevelInfo(10)).toMatchObject({
      level: 5,
      remainingForNextLevel: 0,
      progressPercent: 100,
      isMaxLevel: true,
    });
  });
});
