import { CHANCE_CARDS_BY_ID, CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { REWARD_CARDS_BY_ID, REWARD_CARD_IDS } from '@/game-data/reward-cards';
import type {
  CardDeckType,
  CardId,
  DeckState,
  PendingCard,
} from '@/types';
import { pickRngIndex, type RngProvider } from './rng';

export function shuffleWithRng<T>(items: readonly T[], rng: RngProvider): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = pickRngIndex(rng, i + 1);
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy;
}

export function createShuffledDecks(rng: RngProvider): DeckState {
  return {
    chanceInitialized: true,
    rewardInitialized: true,
    chanceDrawPile: shuffleWithRng(CHANCE_CARD_IDS, rng),
    chanceDiscardPile: [],
    rewardDrawPile: shuffleWithRng(REWARD_CARD_IDS, rng),
    rewardDiscardPile: [],
  };
}

export function createUninitializedDecks(): DeckState {
  return {
    chanceInitialized: false,
    rewardInitialized: false,
    chanceDrawPile: [],
    chanceDiscardPile: [],
    rewardDrawPile: [],
    rewardDiscardPile: [],
  };
}

export function ensureDecksInitialized(
  decks: DeckState,
  rng: RngProvider,
): DeckState {
  if (decks.chanceInitialized && decks.rewardInitialized) {
    return decks;
  }

  return {
    chanceInitialized: true,
    rewardInitialized: true,
    chanceDrawPile: decks.chanceInitialized
      ? decks.chanceDrawPile
      : shuffleWithRng(CHANCE_CARD_IDS, rng),
    chanceDiscardPile: decks.chanceInitialized ? decks.chanceDiscardPile : [],
    rewardDrawPile: decks.rewardInitialized
      ? decks.rewardDrawPile
      : shuffleWithRng(REWARD_CARD_IDS, rng),
    rewardDiscardPile: decks.rewardInitialized ? decks.rewardDiscardPile : [],
  };
}

function validateSingleDeck(
  initialized: boolean,
  drawPile: readonly string[],
  discardPile: readonly string[],
  pendingCardId: string | null,
  expectedCount: number,
  validCatalog: Record<string, unknown>,
  deckLabel: string,
): { valid: boolean; reason?: string } {
  if (!initialized) {
    if (drawPile.length > 0 || discardPile.length > 0 || pendingCardId !== null) {
      return {
        valid: false,
        reason: `${deckLabel} destesi başlatılmamış görünmesine rağmen kart verisi içeriyor.`,
      };
    }
    return { valid: true };
  }

  const combined = [
    ...drawPile,
    ...discardPile,
    ...(pendingCardId !== null ? [pendingCardId] : []),
  ];

  if (combined.length !== expectedCount) {
    return {
      valid: false,
      reason: `${deckLabel} destesi ${expectedCount} yerine ${combined.length} kart içeriyor.`,
    };
  }

  const seen = new Set<string>();
  for (const id of combined) {
    if (!(id in validCatalog)) {
      return {
        valid: false,
        reason: `${deckLabel} destesinde geçersiz kart kimliği bulundu: ${id}.`,
      };
    }
    if (seen.has(id)) {
      return {
        valid: false,
        reason: `${deckLabel} destesinde yinelenen kart bulundu: ${id}.`,
      };
    }
    seen.add(id);
  }

  return { valid: true };
}

export function validateDeckIntegrity(
  decks: DeckState,
  pendingCard: PendingCard | null,
): { valid: boolean; reason?: string } {
  const chancePending =
    pendingCard?.deckType === 'CHANCE' ? pendingCard.cardId : null;
  const rewardPending =
    pendingCard?.deckType === 'REWARD' ? pendingCard.cardId : null;

  const chanceCheck = validateSingleDeck(
    decks.chanceInitialized,
    decks.chanceDrawPile,
    decks.chanceDiscardPile,
    chancePending,
    CHANCE_CARD_IDS.length,
    CHANCE_CARDS_BY_ID,
    'Şans',
  );
  if (!chanceCheck.valid) return chanceCheck;

  const rewardCheck = validateSingleDeck(
    decks.rewardInitialized,
    decks.rewardDrawPile,
    decks.rewardDiscardPile,
    rewardPending,
    REWARD_CARD_IDS.length,
    REWARD_CARDS_BY_ID,
    'Ödül',
  );
  if (!rewardCheck.valid) return rewardCheck;

  return { valid: true };
}

export function drawCardFromDeck(
  decks: DeckState,
  deckType: CardDeckType,
  rng: RngProvider,
  pendingCard: PendingCard | null = null,
): { ok: true; cardId: CardId; nextDecks: DeckState } | { ok: false; reason: string } {
  const initialized = ensureDecksInitialized(decks, rng);
  const integrity = validateDeckIntegrity(initialized, pendingCard);
  if (!integrity.valid) {
    return { ok: false, reason: integrity.reason ?? 'Deste bütünlüğü doğrulanamadı.' };
  }

  if (deckType === 'CHANCE') {
    const drawPile =
      initialized.chanceDrawPile.length > 0
        ? [...initialized.chanceDrawPile]
        : shuffleWithRng(initialized.chanceDiscardPile, rng);
    const discardPile =
      initialized.chanceDrawPile.length > 0 ? [...initialized.chanceDiscardPile] : [];
    const cardId = drawPile.shift() as CardId | undefined;
    if (!cardId) {
      return { ok: false, reason: 'Şans destesinden kart çekilemedi.' };
    }
    return {
      ok: true,
      cardId,
      nextDecks: {
        ...initialized,
        chanceDrawPile: drawPile,
        chanceDiscardPile: discardPile,
      },
    };
  }

  const drawPile =
    initialized.rewardDrawPile.length > 0
      ? [...initialized.rewardDrawPile]
      : shuffleWithRng(initialized.rewardDiscardPile, rng);
  const discardPile =
    initialized.rewardDrawPile.length > 0 ? [...initialized.rewardDiscardPile] : [];
  const cardId = drawPile.shift() as CardId | undefined;
  if (!cardId) {
    return { ok: false, reason: 'Ödül destesinden kart çekilemedi.' };
  }
  return {
    ok: true,
    cardId,
    nextDecks: {
      ...initialized,
      rewardDrawPile: drawPile,
      rewardDiscardPile: discardPile,
    },
  };
}

export function discardResolvedCard(
  decks: DeckState,
  deckType: CardDeckType,
  cardId: CardId,
): DeckState {
  if (deckType === 'CHANCE') {
    if (decks.chanceDiscardPile.includes(cardId)) return decks;
    return {
      ...decks,
      chanceDiscardPile: [...decks.chanceDiscardPile, cardId],
    };
  }

  if (decks.rewardDiscardPile.includes(cardId)) return decks;
  return {
    ...decks,
    rewardDiscardPile: [...decks.rewardDiscardPile, cardId],
  };
}
