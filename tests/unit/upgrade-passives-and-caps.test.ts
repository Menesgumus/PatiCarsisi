import { describe, expect, it } from 'vitest';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  calculateUpgradePrice,
  computeBusinessPassives,
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  ensureShopOffersForTurn,
  previewUpgradeEffectiveGain,
  rehydrateGameState,
  resolveFlowerFestival,
  resolveTileEffect,
  syncBusinessFromUpgrades,
} from '@/game-engine';
import type { GameSetupConfig, GameState, PurchasedUpgradeRecord, UpgradeId } from '@/types';

const CONFIG: GameSetupConfig = {
  mode: 'grand',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function makeRecords(
  entries: Array<{ id: UpgradeId; turn?: number; pTurn?: number }>,
): PurchasedUpgradeRecord[] {
  return entries.map((entry) => ({
    upgradeId: entry.id,
    paidPrice: UPGRADES_BY_ID[entry.id].basePrice,
    acquiredTurnNumber: entry.turn ?? 1,
    acquiredPersonalTurn: entry.pTurn ?? 1,
    lastTriggeredPersonalTurn: entry.pTurn ?? 1,
  }));
}

describe('Phase 4 Permanent Passives, Independent Caps & Turn Timing', () => {
  it('enforces independent +6 PP income and start-pass caps while stacking temporary item bonuses separately', () => {
    const base = createInitialGameState(CONFIG);
    // U03(+2) + U05(+1) + U06(+2) + U18(+3) = raw +8 -> capped +6 PP income
    // U01(+2) + U09(+3) + U24(+3) = raw +8 -> capped +6 PP start pass
    const monesBiz = syncBusinessFromUpgrades(
      base.players.mones.business,
      makeRecords([
        { id: 'U03' },
        { id: 'U05' },
        { id: 'U06' },
        { id: 'U18' },
        { id: 'U01' },
        { id: 'U09' },
        { id: 'U24' },
      ]),
    );
    const passives = computeBusinessPassives(monesBiz, 2);
    expect(passives.rawIncomeTileBonus).toBe(8);
    expect(passives.effectiveIncomeTileBonus).toBe(6);
    expect(passives.incomeBonusCapped).toBe(true);
    expect(passives.rawStartPassBonus).toBe(8);
    expect(passives.effectiveStartPassBonus).toBe(6);
    expect(passives.startPassBonusCapped).toBe(true);

    // INCOME tile 7 (base +10 PP) + permanent +6 PP + temporary Reklam Broşürü +8 PP + Müşteri Çanı +1 rep = +24 PP!
    const tileRes = resolveTileEffect({
      tileIndex: 7,
      currentCash: 40,
      currentReputation: 1,
      startPassBonusAwarded: 0,
      turnNumber: 3,
      turnModifiers: {
        ...base.turnModifiers,
        incomeTileCashBonus: 8,
        incomeTileReputationBonus: 1,
      },
      businessPassives: passives,
    });
    expect(tileRes.nextCash).toBe(64); // 40 + 10 + 6 + 8
    expect(tileRes.nextReputation).toBe(2);

    // Non-INCOME tile (tile 0 START) does NOT add income bonus; START pass adds 12 + 6 perm + 6 Çarşı Pasaportu = +24 PP ONCE on landing on tile 0!
    const landingOnStart: GameState = {
      ...base,
      phase: 'MOVING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      activeActionId: 'mv-start',
      pendingMovement: {
        diceValue: 3,
        fromPosition: 25,
        toPosition: 0,
        steps: [26, 27, 0],
        passedOrLandedStart: true,
      },
      turnFlags: { ...base.turnFlags, turnNumber: 3, startIncomeApplied: true },
      turnModifiers: { ...base.turnModifiers, startPassBonus: 6 },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          position: 25,
          cash: 30,
          turnsCompleted: 1,
          business: monesBiz,
        },
      },
    };
    const landed = dispatchGameAction(landingOnStart, {
      type: 'COMPLETE_MOVEMENT',
      gameId: base.gameId,
      actorId: 'mones',
      turnNumber: 3,
      actionId: 'mv-start',
    });
    expect(landed.ok).toBe(true);
    if (!landed.ok) return;
    expect(landed.state.players.mones.cash).toBe(54); // 30 + 12 + 6 + 6 once!
    expect(landed.state.lastTileOutcome?.startPassBonusAwarded).toBe(24);
    expect(landed.state.lastTileOutcome?.cashDelta).toBe(0);
  });

  it('orders expense reduction strictly as nominal -> permanent -> defense item -> cash, and skips modal when reduced to 0 PP', () => {
    const base = createInitialGameState(CONFIG);
    // Case A: Fatura / Beklenmedik Masraf (10 PP) with U07(-2) + U14(-2) = -4 PP -> remaining 6 PP -> Şemsiye (-5 PP) -> 1 PP paid
    const bizMinus4 = syncBusinessFromUpgrades(
      base.players.mones.business,
      makeRecords([{ id: 'U07' }, { id: 'U14' }]),
    );
    const moving10: GameState = {
      ...base,
      phase: 'MOVING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      activeActionId: 'mv-19',
      pendingMovement: {
        diceValue: 2,
        fromPosition: 17,
        toPosition: 19, // Beklenmedik Masraf (-10 PP)
        steps: [18, 19],
        passedOrLandedStart: false,
      },
      turnFlags: { ...base.turnFlags, turnNumber: 3, startIncomeApplied: true },
      players: {
        ...base.players,
        mones: {
          ...base.players.mones,
          cash: 30,
          business: bizMinus4,
          inventory: [
            {
              instanceId: 'umb-1',
              itemId: 'semsiye',
              acquiredAtRound: 1,
              acquiredAtTurnNumber: 0,
              acquiredSource: 'STARTER',
            },
            null,
            null,
            null,
          ],
        },
      },
    };
    const atExpenseModal = dispatchGameAction(moving10, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 3,
      actionId: 'mv-19',
    });
    expect(atExpenseModal.ok).toBe(true);
    if (!atExpenseModal.ok) return;
    expect(atExpenseModal.state.phase).toBe('AWAITING_EXPENSE_RESPONSE');
    expect(atExpenseModal.state.pendingExpense?.baseAmount).toBe(6);

    const defended = dispatchGameAction(atExpenseModal.state, {
      type: 'RESOLVE_EXPENSE',
      actorId: 'mones',
      turnNumber: 3,
      defenseItemInstanceId: 'umb-1',
    });
    expect(defended.ok).toBe(true);
    if (!defended.ok) return;
    expect(defended.state.players.mones.cash).toBe(29); // Paid only 1 PP!

    // Case B: 6 PP Fatura (tile 4) with -7 PP permanent (U07+U14+U23) -> 0 PP, skips AWAITING_EXPENSE_RESPONSE!
    const bizMinus7 = syncBusinessFromUpgrades(
      base.players.mones.business,
      makeRecords([{ id: 'U07' }, { id: 'U14' }, { id: 'U23' }]),
    );
    const moving6: GameState = {
      ...moving10,
      pendingMovement: {
        diceValue: 2,
        fromPosition: 2,
        toPosition: 4, // Fatura (-6 PP)
        steps: [3, 4],
        passedOrLandedStart: false,
      },
      players: {
        ...moving10.players,
        mones: { ...moving10.players.mones, cash: 30, business: bizMinus7 },
      },
    };
    const zeroed = dispatchGameAction(moving6, {
      type: 'COMPLETE_MOVEMENT',
      actorId: 'mones',
      turnNumber: 3,
      actionId: 'mv-19',
    });
    expect(zeroed.ok).toBe(true);
    if (!zeroed.ok) return;
    expect(zeroed.state.phase).toBe('RESOLVING_TILE');
    expect(zeroed.state.pendingExpense).toBeNull();
    expect(zeroed.state.players.mones.cash).toBe(30);
  });

  it('activates U15 Kasa Otomasyonu from next personal turn and U16 Sadakat Sistemi every 3rd personal turn safely across reload', () => {
    const base = createInitialGameState(CONFIG);
    // Simulate buying U15 and U16 on personal turn 5 (turnsCompleted = 4 during turn 5)
    const biz = syncBusinessFromUpgrades(
      base.players.mones.business,
      makeRecords([
        { id: 'U15', turn: 9, pTurn: 5 },
        { id: 'U16', turn: 9, pTurn: 5 },
      ]),
    );

    // Same personal turn 5 display: Loyalty countdown is 3, U15 not yet generating turn-start cash
    expect(computeBusinessPassives(biz, 5).loyaltyNextTriggerInTurns).toBe(3);
    expect(computeBusinessPassives(biz, 5).turnStartCashBonus).toBe(0);

    // Personal turn 6 (turnsCompleted = 5 -> +4 PP total: 3 base + 1 U15, 0 rep, countdown becomes 2)
    const turn6Start: GameState = {
      ...base,
      phase: 'TURN_START',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 11, startIncomeApplied: false },
      players: {
        ...base.players,
        mones: { ...base.players.mones, cash: 20, reputation: 1, turnsCompleted: 5, business: biz },
      },
    };
    const afterT6 = dispatchGameAction(turn6Start, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 11,
    });
    expect(afterT6.ok).toBe(true);
    if (!afterT6.ok) return;
    expect(afterT6.state.players.mones.cash).toBe(24);
    expect(afterT6.state.players.mones.reputation).toBe(1);
    expect(computeBusinessPassives(afterT6.state.players.mones.business, 6).loyaltyNextTriggerInTurns).toBe(2);

    // Personal turn 7 (turnsCompleted = 6 -> countdown becomes 1, no rep yet)
    const turn7Start: GameState = {
      ...afterT6.state,
      phase: 'TURN_START',
      turnFlags: { ...afterT6.state.turnFlags, turnNumber: 13, startIncomeApplied: false },
      players: {
        ...afterT6.state.players,
        mones: { ...afterT6.state.players.mones, turnsCompleted: 6 },
      },
    };
    const afterT7 = dispatchGameAction(turn7Start, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 13,
    });
    expect(afterT7.ok).toBe(true);
    if (!afterT7.ok) return;
    expect(afterT7.state.players.mones.reputation).toBe(1);
    expect(computeBusinessPassives(afterT7.state.players.mones.business, 7).loyaltyNextTriggerInTurns).toBe(1);

    // Personal turn 8 (turnsCompleted = 7 -> Loyalty triggers +1 rep -> total 2, countdown resets to 3 — never 0!)
    const turn8Start: GameState = {
      ...afterT7.state,
      phase: 'TURN_START',
      turnFlags: { ...afterT7.state.turnFlags, turnNumber: 15, startIncomeApplied: false },
      players: {
        ...afterT7.state.players,
        mones: { ...afterT7.state.players.mones, turnsCompleted: 7 },
      },
    };
    const afterT8 = dispatchGameAction(turn8Start, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 15,
    });
    expect(afterT8.ok).toBe(true);
    if (!afterT8.ok) return;
    expect(afterT8.state.players.mones.reputation).toBe(2);
    expect(computeBusinessPassives(afterT8.state.players.mones.business, 8).loyaltyNextTriggerInTurns).toBe(3);

    // Reload / rehydrate & duplicate APPLY_TURN_START on turn 8 cannot award reputation again
    const rehydrated = rehydrateGameState(afterT8.state);
    expect(rehydrated.players.mones.reputation).toBe(2);
    const dupApply = dispatchGameAction(afterT8.state, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 15,
    });
    expect(dupApply.ok).toBe(false);

    // Personal turn 11 triggers +1 rep again
    const turn11Start: GameState = {
      ...afterT8.state,
      phase: 'TURN_START',
      turnFlags: { ...afterT8.state.turnFlags, turnNumber: 21, startIncomeApplied: false },
      players: {
        ...afterT8.state.players,
        mones: { ...afterT8.state.players.mones, turnsCompleted: 10 },
      },
    };
    const afterT11 = dispatchGameAction(turn11Start, {
      type: 'APPLY_TURN_START',
      actorId: 'mones',
      turnNumber: 21,
    });
    expect(afterT11.ok).toBe(true);
    if (!afterT11.ok) return;
    expect(afterT11.state.players.mones.reputation).toBe(3);
  });

  it('applies U17 Festival Standı to active player on Çiçek Festivali and both Gece Pazarı choices, and U10 Özel Ambalaj to items only', () => {
    const base = createInitialGameState(CONFIG);
    const bizU17AndU10 = syncBusinessFromUpgrades(
      base.players.mones.business,
      makeRecords([{ id: 'U17' }, { id: 'U10' }]),
    );
    const prilU17 = syncBusinessFromUpgrades(
      base.players.pril.business,
      makeRecords([{ id: 'U17' }]),
    );

    const festState: GameState = {
      ...base,
      players: {
        mones: { ...base.players.mones, cash: 20, business: bizU17AndU10 },
        pril: { ...base.players.pril, cash: 20, business: prilU17 },
      },
    };
    // Flower festival: active gets 6 + 4 = 10; passive opponent does NOT get +4 despite owning U17!
    const fest = resolveFlowerFestival(festState, 'mones', 0);
    expect(fest.nextPlayers.mones.cash).toBe(30);
    expect(fest.nextPlayers.pril.cash).toBe(23);

    // Night Market +1 Reputation option still gives active U17 +4 PP!
    const nightChoice: GameState = {
      ...festState,
      phase: 'AWAITING_CHOICE',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      turnFlags: { ...base.turnFlags, turnNumber: 2 },
      pendingChoice: {
        id: 'event-night-market-t2',
        type: 'EVENT_CHOICE',
        eventId: 'night-market',
        tileIndex: 23,
        title: 'Gece Pazarı',
        description: 'Seçim',
        options: [
          { id: 'cash', label: '+8 PP', effectSummary: '+8 PP' },
          { id: 'reputation', label: '+1 İtibar', effectSummary: '+1 İtibar' },
        ],
      },
    };
    const pickedRep = dispatchGameAction(nightChoice, {
      type: 'SUBMIT_CHOICE',
      actorId: 'mones',
      turnNumber: 2,
      optionId: 'reputation',
    });
    expect(pickedRep.ok).toBe(true);
    if (!pickedRep.ok) return;
    expect(pickedRep.state.players.mones.cash).toBe(24);
    expect(pickedRep.state.players.mones.reputation).toBe(1);

    // U10 Özel Ambalaj discounts shop item (10 - 2 = 8), does NOT discount upgrade price
    const upgradeCalc = calculateUpgradePrice(14, 0, 0, false);
    expect(upgradeCalc.finalPrice).toBe(14);
    const shopState = ensureShopOffersForTurn(
      {
        ...pickedRep.state,
        shop: {
          ...pickedRep.state.shop,
          generatedForTurn: 2,
          offers: [{ offerId: 'o1', itemId: 'hediye-paketi', purchased: false }], // price 10
        },
      },
      createSequenceRng([1]),
    );
    const boughtItem = dispatchGameAction(shopState, {
      type: 'BUY_SHOP_ITEM',
      actorId: 'mones',
      turnNumber: 2,
      offerId: 'o1',
    });
    expect(boughtItem.ok).toBe(true);
    if (!boughtItem.ok) return;
    expect(boughtItem.state.players.mones.cash).toBe(16); // 24 - (10 - 2)
  });

  it('previews partial-cap gains on mixed upgrades (Cam Teras keeps +1 Reputation when income cap reached)', () => {
    const base = createInitialGameState(CONFIG);
    const maxedIncomeBiz = syncBusinessFromUpgrades(
      base.players.mones.business,
      makeRecords([{ id: 'U03' }, { id: 'U05' }, { id: 'U18' }]), // 2+1+3 = 6 PP cap
    );
    const camTeras = previewUpgradeEffectiveGain(maxedIncomeBiz, 'U19');
    expect(camTeras.partiallyCapped).toBe(true);
    expect(camTeras.fullyCappedWithNoOtherEffect).toBe(false);

    const raflar = previewUpgradeEffectiveGain(maxedIncomeBiz, 'U06');
    expect(raflar.fullyCappedWithNoOtherEffect).toBe(true);
  });
});
