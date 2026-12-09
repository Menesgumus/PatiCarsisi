import { describe, expect, it } from 'vitest';
import { BUSINESS_ABILITY_CATALOG, BUSINESS_ABILITIES_BY_BUSINESS_ID } from '@/game-data/business-abilities';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
  ensureShopOffersForTurn,
  getScoreBreakdown,
} from '@/game-engine';
import type { BusinessId, GameSetupConfig, GameState } from '@/types';

function createConfig(monesBiz: BusinessId, prilBiz: BusinessId): GameSetupConfig {
  return {
    mode: 'classic',
    players: {
      mones: { name: 'Mönes', characterId: 'tarcin', businessId: monesBiz },
      pril: { name: 'Pril', characterId: 'pamuk', businessId: prilBiz },
    },
  };
}

function makeShoppingState(
  monesBiz: BusinessId,
  prilBiz: BusinessId,
  overrides: Partial<GameState> = {},
): GameState {
  const base = createInitialGameState(
    createConfig(monesBiz, prilBiz),
    createSequenceRng([1, 2, 3]),
    { gameId: 'ability-test-game' },
  );
  const seeded: GameState = {
    ...base,
    phase: 'SHOPPING',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
      tileResolved: true,
    },
    ...overrides,
  };
  return ensureShopOffersForTurn(seeded, createSequenceRng([1, 2, 3]));
}

describe('Phase 5 Business Signature Abilities — Catalog, Rules & Lifecycle', () => {
  it('defines exact 6 signature abilities matching the Phase 5 specification', () => {
    expect(BUSINESS_ABILITY_CATALOG).toHaveLength(6);
    expect(BUSINESS_ABILITIES_BY_BUSINESS_ID['pati-kafe']).toMatchObject({
      id: 'sicak-ikram',
      name: 'Sıcak İkram',
      effectType: 'GAIN_RESOURCES',
      effectParams: { cash: 7, reputation: 0 },
    });
    expect(BUSINESS_ABILITIES_BY_BUSINESS_ID['miyav-pastanesi']).toMatchObject({
      id: 'gunun-tatlisi',
      name: 'Günün Tatlısı',
      effectType: 'GAIN_RESOURCES',
      effectParams: { cash: 2, reputation: 1 },
    });
    expect(BUSINESS_ABILITIES_BY_BUSINESS_ID['cicekli-pati']).toMatchObject({
      id: 'bahar-buketi',
      name: 'Bahar Buketi',
      effectType: 'GAIN_RESOURCES',
      effectParams: { cash: 2, reputation: 1 },
    });
    expect(BUSINESS_ABILITIES_BY_BUSINESS_ID['minik-kitapci']).toMatchObject({
      id: 'okuma-kulubu',
      name: 'Okuma Kulübü',
      effectType: 'UPGRADE_DISCOUNT',
      effectParams: { discountAmount: 7 },
    });
    expect(BUSINESS_ABILITIES_BY_BUSINESS_ID['balikci-tezgahi']).toMatchObject({
      id: 'sabah-bereketi',
      name: 'Sabah Bereketi',
      effectType: 'GAIN_RESOURCES',
      effectParams: { cash: 7, reputation: 0 },
    });
    expect(BUSINESS_ABILITIES_BY_BUSINESS_ID['pati-butik']).toMatchObject({
      id: 'ozel-tasarim',
      name: 'Özel Tasarım',
      effectType: 'SHOP_ITEM_DISCOUNT',
      effectParams: { discountAmount: 7 },
    });
  });

  it('activates all 4 resource abilities properly in SHOPPING, updates resources immediately, and allows spending or ending turn without buying', () => {
    const resourceCases: Array<{
      biz: BusinessId;
      cashGain: number;
      repGain: number;
    }> = [
      { biz: 'pati-kafe', cashGain: 7, repGain: 0 },
      { biz: 'balikci-tezgahi', cashGain: 7, repGain: 0 },
      { biz: 'miyav-pastanesi', cashGain: 2, repGain: 1 },
      { biz: 'cicekli-pati', cashGain: 2, repGain: 1 },
    ];

    for (const c of resourceCases) {
      const s = makeShoppingState(c.biz, 'pati-butik');
      const res = dispatchGameAction(s, {
        type: 'USE_BUSINESS_ABILITY',
        gameId: s.gameId,
        actorId: 'mones',
        turnNumber: 1,
      });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      const p = res.state.players.mones;
      expect(p.cash).toBe(s.players.mones.cash + c.cashGain);
      expect(p.reputation).toBe(s.players.mones.reputation + c.repGain);
      expect(p.business.signatureAbility.abilityUsed).toBe(true);
      expect(p.business.signatureAbility.usedAtTurnNumber).toBe(1);
      // Does NOT consume optional item, defense, or purchase quota
      expect(res.state.turnFlags.optionalItemUsedThisTurn).toBe(false);
      expect(res.state.turnFlags.defenseItemUsedThisTurn).toBe(false);
      expect(res.state.shop.purchasesUsedThisTurn).toBe(0);

      // Player can immediately end turn without buying anything
      const ended = dispatchGameAction(res.state, {
        type: 'END_TURN',
        actorId: 'mones',
        turnNumber: 1,
      });
      expect(ended.ok).toBe(true);
    }
  });

  it('allows using a resource ability AFTER using an optional item and spending gained cash immediately in the same turn', () => {
    const base = makeShoppingState('pati-kafe', 'minik-kitapci');
    const stateAfterOptional: GameState = {
      ...base,
      turnFlags: { ...base.turnFlags, optionalItemUsedThisTurn: true },
    };

    const res = dispatchGameAction(stateAfterOptional, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: base.gameId,
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players.mones.cash).toBe(stateAfterOptional.players.mones.cash + 7);

    const offer = res.state.shop.offers[0]!;
    const bought = dispatchGameAction(res.state, {
      type: 'BUY_SHOP_ITEM',
      gameId: res.state.gameId,
      actorId: 'mones',
      turnNumber: 1,
      offerId: offer.offerId,
    });
    expect(bought.ok).toBe(true);
  });

  it('enforces gameId, phase, quota, discount-ability restriction, and single-use-per-match rules', () => {
    const s = makeShoppingState('pati-kafe', 'minik-kitapci');

    // Wrong gameId
    const wrongGame = dispatchGameAction(s, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: 'other-game',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(wrongGame.ok).toBe(false);
    if (!wrongGame.ok) expect(wrongGame.errorCode).toBe('STALE_ACTION');

    // Wrong phase (PRE_ROLL)
    const preRoll = dispatchGameAction(
      { ...s, phase: 'PRE_ROLL' },
      {
        type: 'USE_BUSINESS_ABILITY',
        gameId: s.gameId,
        actorId: 'mones',
        turnNumber: 1,
      },
    );
    expect(preRoll.ok).toBe(false);
    if (!preRoll.ok) expect(preRoll.errorCode).toBe('INVALID_PHASE');

    // Purchase quota already exhausted
    const quotaUsed = dispatchGameAction(
      { ...s, shop: { ...s.shop, purchasesUsedThisTurn: 1 } },
      {
        type: 'USE_BUSINESS_ABILITY',
        gameId: s.gameId,
        actorId: 'mones',
        turnNumber: 1,
      },
    );
    expect(quotaUsed.ok).toBe(false);
    if (!quotaUsed.ok) expect(quotaUsed.errorCode).toBe('ABILITY_UNAVAILABLE');

    // Discount-based business rejected for USE_BUSINESS_ABILITY
    const discountState = makeShoppingState('minik-kitapci', 'pati-kafe');
    const badType = dispatchGameAction(discountState, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: discountState.gameId,
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(badType.ok).toBe(false);
    if (!badType.ok) expect(badType.errorCode).toBe('ABILITY_UNAVAILABLE');

    // Single-use enforcement (never renews)
    const usedOnce = dispatchGameAction(s, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: s.gameId,
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(usedOnce.ok).toBe(true);
    if (!usedOnce.ok) return;

    const reuse = dispatchGameAction(usedOnce.state, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: usedOnce.state.gameId,
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(reuse.ok).toBe(false);
    if (!reuse.ok) expect(reuse.errorCode).toBe('ABILITY_ALREADY_USED');
  });

  it('tracks identical businesses independently and awards zero bonus score for unused abilities', () => {
    const s = makeShoppingState('pati-kafe', 'pati-kafe');
    const scoreBefore = getScoreBreakdown(s.players.mones);

    const usedByMones = dispatchGameAction(s, {
      type: 'USE_BUSINESS_ABILITY',
      gameId: s.gameId,
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(usedByMones.ok).toBe(true);
    if (!usedByMones.ok) return;

    // Pril with same business 'pati-kafe' remains unused
    expect(usedByMones.state.players.mones.business.signatureAbility.abilityUsed).toBe(true);
    expect(usedByMones.state.players.pril.business.signatureAbility.abilityUsed).toBe(false);

    // Unused ability adds 0 points to Pril's score
    const prilScore = getScoreBreakdown(usedByMones.state.players.pril);
    expect(prilScore.totalScore).toBe(scoreBefore.totalScore);
  });
});
