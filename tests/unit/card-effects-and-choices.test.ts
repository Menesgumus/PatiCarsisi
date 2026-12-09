import { describe, expect, it } from 'vitest';
import { getResolvedCardVariant, ALL_CARDS_BY_ID } from '@/game-data/reward-cards';
import {
  createInitialGameState,
  createSequenceRng,
  dispatchGameAction,
} from '@/game-engine';
import type { CardId, GameSetupConfig, GameState } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'classic',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

function setupPendingCard(
  cardId: CardId,
  options?: {
    revealState?: 'FACE_DOWN' | 'REVEALED';
    monesCash?: number;
    prilCash?: number;
    monesRep?: number;
  },
): GameState {
  const base = createInitialGameState(TEST_CONFIG, createSequenceRng([1, 2, 3]), {
    gameId: 'game-card-test',
  });
  const card = ALL_CARDS_BY_ID[cardId];
  const decks =
    card.deckType === 'CHANCE'
      ? {
          ...base.decks,
          chanceDrawPile: base.decks.chanceDrawPile.filter((id) => id !== cardId),
        }
      : {
          ...base.decks,
          rewardDrawPile: base.decks.rewardDrawPile.filter((id) => id !== cardId),
        };

  return {
    ...base,
    phase: 'CARD_REVEAL',
    firstPlayerId: 'mones',
    activePlayerId: 'mones',
    decks,
    turnFlags: {
      ...base.turnFlags,
      turnNumber: 1,
      startIncomeApplied: true,
      tileResolved: true,
    },
    pendingCard: {
      cardId,
      deckType: card.deckType,
      gameId: 'game-card-test',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: `card-t1-${cardId}`,
      revealState: options?.revealState ?? 'REVEALED',
      selectedOptionId: null,
      pendingReward: null,
      appliedEffects: [],
      applied: false,
      continuationPhase: 'SHOPPING',
    },
    players: {
      ...base.players,
      mones: {
        ...base.players.mones,
        cash: options?.monesCash ?? 45,
        reputation: options?.monesRep ?? 0,
        inventory: [null, null, null, null],
      },
      pril: {
        ...base.players.pril,
        cash: options?.prilCash ?? 45,
        reputation: 0,
      },
    },
  };
}

describe('Phase 3 Card Effects, Choices, Security & Multiplayer Interactions', () => {
  it('uses original Phase 4 effects by default and preserves Phase 3 fallback overrides when upgradesEnabled is false', () => {
    // Default Phase 4 active effects (upgradesEnabled: true)
    expect(getResolvedCardVariant(ALL_CARDS_BY_ID.S14).effects[0]?.type).toBe(
      'GRANT_UPGRADE_DISCOUNT',
    );
    expect(getResolvedCardVariant(ALL_CARDS_BY_ID.S27).choices[1]?.effects[0]).toEqual({
      type: 'GRANT_UPGRADE_DISCOUNT',
      amount: 6,
    });
    expect(getResolvedCardVariant(ALL_CARDS_BY_ID.R07).effects[0]).toEqual({
      type: 'GRANT_SPECIFIC_ITEM',
      itemId: 'indirim-kuponu',
    });
    expect(getResolvedCardVariant(ALL_CARDS_BY_ID.R12).effects[0]?.type).toBe(
      'GRANT_UPGRADE_DISCOUNT',
    );

    // Phase 3 fallback preserved for legacy pending cards
    expect(
      getResolvedCardVariant(ALL_CARDS_BY_ID.S14, { upgradesEnabled: false })
        .effectLabel,
    ).toBe('+5 PP');
    expect(
      getResolvedCardVariant(ALL_CARDS_BY_ID.S27, { upgradesEnabled: false })
        .effectLabel,
    ).toBe('+6 PP veya Eşyaya 4 PP İndirim');
    expect(
      getResolvedCardVariant(ALL_CARDS_BY_ID.R07, { upgradesEnabled: false })
        .effectLabel,
    ).toBe('Ücretsiz Pazar Kuponu');
    expect(
      getResolvedCardVariant(ALL_CARDS_BY_ID.R12, { upgradesEnabled: false })
        .effectLabel,
    ).toBe('+5 PP');
  });

  it('keeps REVEAL_CARD side-effect free, blocks double confirm, and rejects cross-game callbacks', () => {
    const faceDown = setupPendingCard('S02', { revealState: 'FACE_DOWN' });

    // Stale gameId rejected
    const wrongGame = dispatchGameAction(faceDown, {
      type: 'REVEAL_CARD',
      gameId: 'old-game-99',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S02',
    });
    expect(wrongGame.ok).toBe(false);
    if (!wrongGame.ok) expect(wrongGame.errorCode).toBe('STALE_ACTION');

    // Cannot end turn or request endless finish while CARD_REVEAL is pending
    const earlyEnd = dispatchGameAction(faceDown, {
      type: 'END_TURN',
      actorId: 'mones',
      turnNumber: 1,
    });
    expect(earlyEnd.ok).toBe(false);
    const earlyEndless = dispatchGameAction(faceDown, {
      type: 'REQUEST_ENDLESS_FINISH',
      actorId: 'mones',
    });
    expect(earlyEndless.ok).toBe(false);

    // Reveal changes NO cash/reputation
    const revealed = dispatchGameAction(faceDown, {
      type: 'REVEAL_CARD',
      gameId: 'game-card-test',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S02',
    });
    expect(revealed.ok).toBe(true);
    if (!revealed.ok) return;
    expect(revealed.state.players.mones.cash).toBe(45);
    expect(revealed.state.pendingCard?.revealState).toBe('REVEALED');

    // Confirm applies +15 PP once and discards S02
    const confirmed = dispatchGameAction(revealed.state, {
      type: 'CONFIRM_CARD',
      gameId: 'game-card-test',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S02',
    });
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.state.players.mones.cash).toBe(60);
    expect(confirmed.state.phase).toBe('SHOPPING');
    expect(confirmed.state.decks.chanceDiscardPile).toContain('S02');

    // Second click rejected
    const doubleConfirm = dispatchGameAction(confirmed.state, {
      type: 'CONFIRM_CARD',
      gameId: 'game-card-test',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S02',
    });
    expect(doubleConfirm.ok).toBe(false);
  });

  it('applies multi-effect card S29 atomically and enforces cash/reputation 0 floor on negatives', () => {
    // S29: +3 PP and +1 Reputation atomically
    const s29 = dispatchGameAction(setupPendingCard('S29'), {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S29',
    });
    expect(s29.ok).toBe(true);
    if (s29.ok) {
      expect(s29.state.players.mones.cash).toBe(48);
      expect(s29.state.players.mones.reputation).toBe(1);
    }

    // S23 Kötü Yorum (-1 rep) at 0 rep stays at 0
    const s23 = dispatchGameAction(setupPendingCard('S23', { monesRep: 0 }), {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S23',
    });
    expect(s23.ok).toBe(true);
    if (s23.ok) {
      expect(s23.state.players.mones.reputation).toBe(0);
    }

    // S16 (-6 PP) with 2 PP cash deducts only 2 PP -> 0 PP and records real delta in history
    const s16 = dispatchGameAction(setupPendingCard('S16', { monesCash: 2 }), {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S16',
    });
    expect(s16.ok).toBe(true);
    if (s16.ok) {
      expect(s16.state.players.mones.cash).toBe(0);
      expect(s16.state.history.at(-1)?.message).toContain('-2 PP');
    }
  });

  it('validates card choices, blocks S26 Müşteri İadesi reputation loss at 0 rep, and applies shared/transfer cards atomically', () => {
    // S26 at 0 reputation -> lose_rep rejected, invalid optionId rejected
    const s26ZeroRep = setupPendingCard('S26', { monesRep: 0 });
    const invalidOpt = dispatchGameAction(s26ZeroRep, {
      type: 'SUBMIT_CARD_CHOICE',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S26',
      optionId: 'non-existent',
    });
    expect(invalidOpt.ok).toBe(false);

    const zeroRepChoice = dispatchGameAction(s26ZeroRep, {
      type: 'SUBMIT_CARD_CHOICE',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S26',
      optionId: 'lose_rep',
    });
    expect(zeroRepChoice.ok).toBe(false);

    // With rep 2, lose_rep succeeds
    const repChoice = dispatchGameAction(setupPendingCard('S26', { monesRep: 2 }), {
      type: 'SUBMIT_CARD_CHOICE',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S26',
      optionId: 'lose_rep',
    });
    expect(repChoice.ok).toBe(true);
    if (repChoice.ok) expect(repChoice.state.players.mones.reputation).toBe(1);

    // S30 Çarşı Dayanışması (+5 PP to BOTH)
    const s30 = dispatchGameAction(setupPendingCard('S30'), {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S30',
    });
    expect(s30.ok).toBe(true);
    if (s30.ok) {
      expect(s30.state.players.mones.cash).toBe(50);
      expect(s30.state.players.pril.cash).toBe(50);
    }

    // S34 İkram Günü (+1 rep active, +3 PP opponent)
    const s34 = dispatchGameAction(setupPendingCard('S34'), {
      type: 'CONFIRM_CARD',
      actorId: 'mones',
      turnNumber: 1,
      resolutionId: 'card-t1-S34',
    });
    expect(s34.ok).toBe(true);
    if (s34.ok) {
      expect(s34.state.players.mones.reputation).toBe(1);
      expect(s34.state.players.pril.cash).toBe(48);
    }

    // S33 Müşteri Kapmaca when Pril only has 2 PP -> transfers only 2 PP directly (never negative, no defense modal)
    const s33 = dispatchGameAction(
      setupPendingCard('S33', { monesCash: 45, prilCash: 2 }),
      {
        type: 'CONFIRM_CARD',
        actorId: 'mones',
        turnNumber: 1,
        resolutionId: 'card-t1-S33',
      },
    );
    expect(s33.ok).toBe(true);
    if (s33.ok) {
      expect(s33.state.phase).toBe('SHOPPING');
      expect(s33.state.players.mones.cash).toBe(47);
      expect(s33.state.players.pril.cash).toBe(0);
    }
  });
});
