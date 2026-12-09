import { describe, expect, it } from 'vitest';
import { ITEM_ASSETS } from '@/game-data/assets';
import { ITEMS_BY_ID, ITEM_CATALOG } from '@/game-data/items';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  evaluateItemUsability,
} from '@/game-engine';
import type { GameSetupConfig, GameState, InventoryItemInstance, ItemId } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'quick',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function makeItem(instanceId: string, itemId: ItemId): InventoryItemInstance {
  return {
    instanceId,
    itemId,
    acquiredAtRound: 1,
    acquiredAtTurnNumber: 0,
    acquiredSource: 'STARTER',
  };
}

function setupPhase(phase: 'PRE_ROLL' | 'SHOPPING'): GameState {
  const base = createInitialGameState(TEST_CONFIG);
  return {
    ...base,
    phase,
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
      startPassBonusApplied: false,
      tileResolved: phase === 'SHOPPING',
    },
  };
}

describe('Phase 2 Item Catalog & Effects', () => {
  it('defines 20 unique ACTIVE items with asset manifest paths', () => {
    expect(ITEM_CATALOG).toHaveLength(20);
    const activeItems = ITEM_CATALOG.filter((item) => item.availability === 'ACTIVE');
    const deferredItems = ITEM_CATALOG.filter(
      (item) => item.availability === 'DEFERRED_UPGRADES',
    );
    expect(activeItems).toHaveLength(20);
    expect(deferredItems).toHaveLength(0);

    for (const item of ITEM_CATALOG) {
      expect(ITEM_ASSETS[item.id]?.path).toBe(`/assets/items/${item.id}.webp`);
      expect(ITEMS_BY_ID[item.id].price).toBeGreaterThan(0);
    }
  });

  it('routes active upgrade items (indirim-kuponu, vitrin-cilasi) through Upgrade Shop rather than standalone USE_ITEM', () => {
    const state = setupPhase('SHOPPING');
    const coupon = state.players.mones.inventory[1]!;
    expect(coupon.itemId).toBe('indirim-kuponu');

    const checkNoOffers = evaluateItemUsability(state, 'mones', coupon);
    expect(checkNoOffers.usable).toBe(false);

    const res = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: coupon.instanceId,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errorCode).toBe('ITEM_UNUSABLE');
  });

  it('enforces single optional item limit per turn and blocks unauthorized actors', () => {
    let state = setupPhase('SHOPPING');
    state = {
      ...state,
      players: {
        ...state.players,
        mones: {
          ...state.players.mones,
          inventory: [
            makeItem('i1', 'kurabiye-kutusu'),
            makeItem('i2', 'altin-kurdele'),
            null,
            null,
          ],
        },
      },
    };

    const wrongActor = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'pril',
      turnNumber: 1,
      instanceId: 'i1',
    });
    expect(wrongActor.ok).toBe(false);
    if (!wrongActor.ok) expect(wrongActor.errorCode).toBe('UNAUTHORIZED_PLAYER');

    const firstUse = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'i1',
    });
    expect(firstUse.ok).toBe(true);
    if (!firstUse.ok) return;
    expect(firstUse.state.players.mones.reputation).toBe(1);
    expect(firstUse.state.turnFlags.optionalItemUsedThisTurn).toBe(true);

    const secondUse = dispatchGameAction(firstUse.state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'i2',
    });
    expect(secondUse.ok).toBe(false);
    if (!secondUse.ok) expect(secondUse.errorCode).toBe('ITEM_UNUSABLE');
  });

  it('applies preparation modifiers on INCOME tiles and START pass while consuming the optional slot', () => {
    let state = setupPhase('PRE_ROLL');
    state = {
      ...state,
      players: {
        ...state.players,
        mones: {
          ...state.players.mones,
          position: 0,
          inventory: [
            makeItem('prep-1', 'reklam-brosuru'),
            makeItem('extra-1', 'sans-tilsimi'),
            null,
            null,
          ],
        },
      },
    };

    // Use Reklam Broşürü (+8 PP on INCOME tile)
    const afterPrep = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'prep-1',
    });
    expect(afterPrep.ok).toBe(true);
    if (!afterPrep.ok) return;
    expect(afterPrep.state.turnModifiers.incomeTileCashBonus).toBe(8);
    expect(afterPrep.state.turnFlags.optionalItemUsedThisTurn).toBe(true);

    // Roll 1 -> land on Tile 1 (INCOME +8 PP), base 45 + 8 + 8 = 61 PP
    const rolled = dispatchGameAction(
      afterPrep.state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([1]),
    );
    expect(rolled.ok).toBe(true);
    if (!rolled.ok) return;

    const animDone = dispatchGameAction(rolled.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: rolled.state.activeActionId!,
    });
    expect(animDone.ok).toBe(true);
    if (!animDone.ok) return;

    // Cannot also use Şans Tılsımı after a preparation item
    const blockedDiceItem = dispatchGameAction(animDone.state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'extra-1',
      choice: { targetDiceValue: 2 },
    });
    expect(blockedDiceItem.ok).toBe(false);
    if (!blockedDiceItem.ok) expect(blockedDiceItem.errorCode).toBe('ITEM_UNUSABLE');

    const moved = dispatchGameAction(animDone.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;

    const landed = dispatchGameAction(moved.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: moved.state.activeActionId!,
    });
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;
    expect(landed.state.players.mones.cash).toBe(61);
  });

  it('applies Müşteri Çanı (+1 rep on INCOME) and Çarşı Pasaportu (+6 PP on START pass)', () => {
    // 1. Müşteri Çanı
    let repState = setupPhase('PRE_ROLL');
    repState = {
      ...repState,
      players: {
        ...repState.players,
        mones: {
          ...repState.players.mones,
          position: 0,
          inventory: [makeItem('bell', 'musteri-cani'), null, null, null],
        },
      },
    };
    const afterBell = dispatchGameAction(repState, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'bell',
    });
    expect(afterBell.ok).toBe(true);
    if (!afterBell.ok) return;

    const r1 = dispatchGameAction(
      afterBell.state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([1]),
    );
    if (!r1.ok) return;
    const a1 = dispatchGameAction(r1.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: r1.state.activeActionId!,
    });
    if (!a1.ok) return;
    const m1 = dispatchGameAction(a1.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    if (!m1.ok) return;
    const c1 = dispatchGameAction(m1.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: m1.state.activeActionId!,
    });
    expect(c1.ok).toBe(true);
    if (c1.ok) {
      expect(c1.state.players.mones.reputation).toBe(1);
    }

    // 2. Çarşı Pasaportu
    let passState = setupPhase('PRE_ROLL');
    passState = {
      ...passState,
      players: {
        ...passState.players,
        mones: {
          ...passState.players.mones,
          cash: 45,
          position: 26,
          inventory: [makeItem('passport', 'carsi-pasaportu'), null, null, null],
        },
      },
    };
    const afterPass = dispatchGameAction(passState, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 'passport',
    });
    expect(afterPass.ok).toBe(true);
    if (!afterPass.ok) return;

    const r2 = dispatchGameAction(
      afterPass.state,
      { type: 'ROLL_DICE', actorId: 'mones', turnNumber: 1 },
      createSequenceRng([3]),
    );
    if (!r2.ok) return;
    const a2 = dispatchGameAction(r2.state, {
      type: 'COMPLETE_ROLL_ANIMATION',
      actorId: 'mones',
      turnNumber: 1,
      actionId: r2.state.activeActionId!,
    });
    if (!a2.ok) return;
    const m2 = dispatchGameAction(a2.state, {
      type: 'BEGIN_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(m2.ok).toBe(true);
    if (!m2.ok) return;
    const c2 = dispatchGameAction(m2.state, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 1,
      actionId: m2.state.activeActionId!,
    });
    expect(c2.ok).toBe(true);
    if (c2.ok) {
      // +12 START pass + 6 Çarşı Pasaportu + 8 Tile 1 INCOME = +26 -> 71 PP
      expect(c2.state.players.mones.cash).toBe(71);
      expect(c2.state.turnFlags.startPassBonusApplied).toBe(true);
    }
  });

  it('supports Ortak İkram, Hediye Paketi (even on 4/4 inventory), and Takas Fişi', () => {
    let state = setupPhase('SHOPPING');
    state = {
      ...state,
      players: {
        ...state.players,
        mones: {
          ...state.players.mones,
          cash: 20,
          inventory: [
            makeItem('s1', 'ortak-ikram'),
            makeItem('s2', 'hediye-paketi'),
            makeItem('s3', 'takas-fisi'),
            makeItem('s4', 'kurabiye-kutusu'),
          ],
        },
      },
    };

    // Ortak İkram grants +1 reputation to both players
    const shared = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 's1',
    });
    expect(shared.ok).toBe(true);
    if (shared.ok) {
      expect(shared.state.players.mones.reputation).toBe(1);
      expect(shared.state.players.pril.reputation).toBe(1);
    }

    // Hediye Paketi frees its own slot even when 4/4 full
    const gifted = dispatchGameAction(
      state,
      {
        type: 'USE_ITEM',
        actorId: 'mones',
        turnNumber: 1,
        instanceId: 's2',
      },
      createSequenceRng([1]),
    );
    expect(gifted.ok).toBe(true);
    if (gifted.ok) {
      expect(gifted.state.players.mones.inventory[1]?.itemId).toBe('pazar-kuponu');
    }

    // Takas Fişi cannot discard itself, requires another item, and grants +5 PP
    const selfTrade = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 's3',
      choice: { targetInstanceId: 's3' },
    });
    expect(selfTrade.ok).toBe(false);

    const validTrade = dispatchGameAction(state, {
      type: 'USE_ITEM',
      actorId: 'mones',
      turnNumber: 1,
      instanceId: 's3',
      choice: { targetInstanceId: 's4' },
    });
    expect(validTrade.ok).toBe(true);
    if (validTrade.ok) {
      expect(validTrade.state.players.mones.cash).toBe(25);
      expect(validTrade.state.players.mones.inventory[2]).toBeNull();
      expect(validTrade.state.players.mones.inventory[3]).toBeNull();
    }
  });
});
