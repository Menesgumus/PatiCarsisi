import { describe, expect, it } from 'vitest';
import { CHANCE_CARD_ASSETS, EVENT_ASSETS, REWARD_CARD_ASSETS } from '@/game-data/assets';
import { CHANCE_CARDS, CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { SPECIAL_EVENTS } from '@/game-data/events';
import { ALL_CARDS_BY_ID, REWARD_CARDS, REWARD_CARD_IDS } from '@/game-data/reward-cards';
import {
  createInitialGameState,
  createSequenceRng,
  createShuffledDecks,
  discardResolvedCard,
  dispatchGameAction,
  drawCardFromDeck,
  validateDeckIntegrity,
} from '@/game-engine';
import type { GameSetupConfig, GameState } from '@/types';

const TEST_CONFIG: GameSetupConfig = {
  mode: 'endless',
  players: {
    mones: { name: 'Mönes', characterId: 'tarcin', businessId: 'pati-kafe' },
    pril: { name: 'Pril', characterId: 'pamuk', businessId: 'miyav-pastanesi' },
  },
};

describe('Phase 3 Card Catalogs & Shared Independent Decks', () => {
  it('defines 40 unique CHANCE cards and 12 unique REWARD cards (zero negative rewards) with manifest paths', () => {
    expect(CHANCE_CARDS).toHaveLength(40);
    expect(new Set(CHANCE_CARD_IDS).size).toBe(40);
    expect(REWARD_CARDS).toHaveLength(12);
    expect(new Set(REWARD_CARD_IDS).size).toBe(12);
    expect(SPECIAL_EVENTS).toHaveLength(2);

    for (const card of CHANCE_CARDS) {
      expect(card.deckType).toBe('CHANCE');
      expect(CHANCE_CARD_ASSETS[card.id as keyof typeof CHANCE_CARD_ASSETS]?.path).toBe(
        `/assets/chance-cards/${card.assetKey}.webp`,
      );
      expect(ALL_CARDS_BY_ID[card.id]).toBeDefined();
    }

    for (const card of REWARD_CARDS) {
      expect(card.deckType).toBe('REWARD');
      expect(card.category).toBe('REWARD');
      expect(
        card.effects.some(
          (e) => e.type === 'LOSE_CASH' || e.type === 'LOSE_REPUTATION',
        ),
      ).toBe(false);
      expect(REWARD_CARD_ASSETS[card.id as keyof typeof REWARD_CARD_ASSETS]?.path).toBe(
        `/assets/reward-cards/${card.assetKey}.webp`,
      );
    }

    expect(EVENT_ASSETS['flower-festival'].path).toBe('/assets/events/flower-festival.webp');
    expect(EVENT_ASSETS['night-market'].path).toBe('/assets/events/night-market.webp');
  });

  it('draws all 40 CHANCE cards and all 12 REWARD cards without repeats before reshuffling discards', () => {
    const rng = createSequenceRng([1, 2, 3, 4, 5, 6]);
    let decks = createShuffledDecks(rng);
    expect(validateDeckIntegrity(decks, null).valid).toBe(true);

    // Draw & discard all 40 CHANCE cards independently
    const seenChance = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      const drawn = drawCardFromDeck(decks, 'CHANCE', rng, null);
      expect(drawn.ok).toBe(true);
      if (!drawn.ok) return;
      expect(seenChance.has(drawn.cardId)).toBe(false);
      seenChance.add(drawn.cardId);

      // Before discard, integrity with simulated pendingCard still equals 40!
      const simulatedPending = {
        cardId: drawn.cardId,
        deckType: 'CHANCE' as const,
        gameId: 'g1',
        actorId: 'mones' as const,
        turnNumber: i + 1,
        resolutionId: `r-${i}`,
        revealState: 'FACE_DOWN' as const,
        selectedOptionId: null,
        pendingReward: null,
        appliedEffects: [],
        applied: false,
        continuationPhase: 'SHOPPING' as const,
      };
      expect(validateDeckIntegrity(drawn.nextDecks, simulatedPending).valid).toBe(true);
      decks = discardResolvedCard(drawn.nextDecks, 'CHANCE', drawn.cardId);
    }
    expect(seenChance.size).toBe(40);
    expect(decks.chanceDrawPile).toHaveLength(0);
    expect(decks.chanceDiscardPile).toHaveLength(40);

    // Reward deck stayed completely untouched (all 12 still in drawPile)
    expect(decks.rewardDrawPile).toHaveLength(12);
    expect(decks.rewardDiscardPile).toHaveLength(0);

    // 41st CHANCE draw reshuffles discardPile into drawPile cleanly
    const cycle2 = drawCardFromDeck(decks, 'CHANCE', rng, null);
    expect(cycle2.ok).toBe(true);
    if (!cycle2.ok) return;
    expect(cycle2.nextDecks.chanceDrawPile).toHaveLength(39);
    expect(cycle2.nextDecks.chanceDiscardPile).toHaveLength(0);

    // Draw all 12 REWARD cards across shared cycles (50+ draws test)
    let rewardDecks = decks;
    const cycleSeen = new Set<string>();
    for (let i = 0; i < 36; i += 1) {
      const d = drawCardFromDeck(rewardDecks, 'REWARD', rng, null);
      expect(d.ok).toBe(true);
      if (!d.ok) return;
      cycleSeen.add(d.cardId);
      rewardDecks = discardResolvedCard(d.nextDecks, 'REWARD', d.cardId);
      if ((i + 1) % 12 === 0) {
        expect(cycleSeen.size).toBe(12);
        cycleSeen.clear();
      }
    }
  });

  it('rejects corrupted decks rather than silently resetting and isolates new games cleanly', () => {
    const rng = createSequenceRng([2, 5, 1]);
    const g1 = createInitialGameState(TEST_CONFIG, rng, { gameId: 'game-one' });
    const g2 = createInitialGameState(TEST_CONFIG, createSequenceRng([6, 3, 4]), {
      gameId: 'game-two',
    });

    expect(g1.gameId).toBe('game-one');
    expect(g2.gameId).toBe('game-two');
    expect(g1.pendingCard).toBeNull();
    expect(g1.decks.chanceDrawPile).not.toEqual(g2.decks.chanceDrawPile);

    // Corrupt deck: duplicate card + missing card -> DECK_CORRUPTED
    const corrupted: GameState = {
      ...g1,
      phase: 'MOVING',
      firstPlayerId: 'mones',
      activePlayerId: 'mones',
      activeActionId: 'move-t1',
      pendingMovement: {
        diceValue: 2,
        fromPosition: 0,
        toPosition: 2, // CHANCE tile
        steps: [1, 2],
        passedOrLandedStart: false,
      },
      turnFlags: { ...g1.turnFlags, turnNumber: 1, startIncomeApplied: true },
      decks: {
        ...g1.decks,
        chanceDrawPile: ['S01', 'S01', ...g1.decks.chanceDrawPile.slice(2)],
      },
    };

    const res = dispatchGameAction(corrupted, {
      type: 'COMPLETE_MOVEMENT',
      gameId: 'game-one',
      actorId: 'mones',
      turnNumber: 1,
      actionId: 'move-t1',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errorCode).toBe('DECK_CORRUPTED');
  });
});
