import { GIFT_PACKAGE_POOL, ITEMS_BY_ID } from '@/game-data/items';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import type {
  CardChoiceOption,
  CardEffect,
  GameLogEntry,
  GameState,
  InventoryItemInstance,
  ItemId,
  PendingCard,
  PendingExpense,
  PendingRewardItem,
  PlayerId,
  PlayerState,
} from '@/types';
import { discardResolvedCard } from './decks';
import { applyCashDelta, applyReputationDelta } from './economy';
import { getUsableDefenseItems } from './item-effects';
import { pickRngIndex, type RngProvider } from './rng';
import { ensureShopOffersForTurn } from './shop';

export interface CardExecutionResult {
  ok: true;
  state: GameState;
}

export interface CardChoiceAvailability {
  available: boolean;
  disabledReason: string | null;
}

export function getCardChoiceAvailability(
  option: CardChoiceOption,
  player: PlayerState,
): CardChoiceAvailability {
  if (
    option.requiresMinReputation !== undefined &&
    player.reputation < option.requiresMinReputation
  ) {
    return {
      available: false,
      disabledReason: `Bu seçenek için en az ${option.requiresMinReputation} İtibar gerekir.`,
    };
  }
  return { available: true, disabledReason: null };
}

function getOtherPlayerId(playerId: PlayerId): PlayerId {
  return playerId === 'mones' ? 'pril' : 'mones';
}

function findEmptyInventorySlot(inventory: readonly (InventoryItemInstance | null)[]): number {
  return inventory.findIndex((slot) => slot === null);
}

export function executeCardEffects(params: {
  state: GameState;
  pendingCard: PendingCard;
  effects: readonly CardEffect[];
  selectedOptionId: string | null;
  chosenOptionLabel?: string;
  rng: RngProvider;
}): CardExecutionResult {
  const { state, pendingCard, effects, selectedOptionId, chosenOptionLabel, rng } = params;
  const card = ALL_CARDS_BY_ID[pendingCard.cardId];
  const actorId = pendingCard.actorId;
  const opponentId = getOtherPlayerId(actorId);

  let activePlayer = state.players[actorId];
  let opponent = state.players[opponentId];
  let turnModifiers = { ...state.turnModifiers };
  let nextInstanceSeq = state.nextInstanceSeq;
  let pendingExpense: PendingExpense | null = null;
  let pendingReward: PendingRewardItem | null = null;

  const effectSummaries: string[] = [];
  const privateLogs: Array<{
    actorId: PlayerId;
    message: string;
    privateOwnerId: PlayerId;
  }> = [];

  for (const effect of effects) {
    switch (effect.type) {
      case 'GAIN_CASH': {
        const res = applyCashDelta(activePlayer.cash, effect.amount);
        activePlayer = { ...activePlayer, cash: res.nextCash };
        effectSummaries.push(`+${res.appliedDelta} PP`);
        break;
      }

      case 'LOSE_CASH': {
        const tempState: GameState = {
          ...state,
          players: { ...state.players, [actorId]: activePlayer, [opponentId]: opponent },
        };
        const usableDefense = getUsableDefenseItems(
          tempState,
          actorId,
          'CARD',
          effect.amount,
        );
        if (usableDefense.length > 0) {
          pendingExpense = {
            id: `card-exp-t${state.turnFlags.turnNumber}-${card.id}`,
            source: 'CARD',
            tileIndex: state.lastLandedTileIndex ?? activePlayer.position,
            tileName: card.name,
            baseAmount: effect.amount,
            startPassBonusAwarded: 0,
            cardId: card.id,
            resolutionId: pendingCard.resolutionId,
          };
          effectSummaries.push(`${effect.amount} PP masraf (savunma bekleniyor)`);
        } else {
          const res = applyCashDelta(activePlayer.cash, -effect.amount);
          activePlayer = { ...activePlayer, cash: res.nextCash };
          effectSummaries.push(`${res.appliedDelta} PP`);
        }
        break;
      }

      case 'GAIN_REPUTATION': {
        const res = applyReputationDelta(activePlayer.reputation, effect.amount);
        activePlayer = { ...activePlayer, reputation: res.nextReputation };
        effectSummaries.push(`+${res.appliedDelta} İtibar`);
        break;
      }

      case 'LOSE_REPUTATION': {
        const res = applyReputationDelta(activePlayer.reputation, -effect.amount);
        activePlayer = { ...activePlayer, reputation: res.nextReputation };
        effectSummaries.push(
          res.appliedDelta === 0
            ? '0 İtibar değişimi (alt sınır)'
            : `${res.appliedDelta} İtibar`,
        );
        break;
      }

      case 'GRANT_SPECIFIC_ITEM':
      case 'GRANT_RANDOM_BASIC_ITEM': {
        const grantedItemId: ItemId =
          effect.type === 'GRANT_SPECIFIC_ITEM'
            ? effect.itemId
            : GIFT_PACKAGE_POOL[pickRngIndex(rng, GIFT_PACKAGE_POOL.length)] ??
              GIFT_PACKAGE_POOL[0]!;
        const grantedDef = ITEMS_BY_ID[grantedItemId];
        const emptySlot = findEmptyInventorySlot(activePlayer.inventory);

        if (emptySlot !== -1) {
          const updatedInventory = [...activePlayer.inventory];
          updatedInventory[emptySlot] = {
            instanceId: `item-${nextInstanceSeq}`,
            itemId: grantedItemId,
            acquiredAtRound: state.round,
            acquiredAtTurnNumber: state.turnFlags.turnNumber,
            acquiredSource: 'REWARD',
          };
          nextInstanceSeq += 1;
          activePlayer = { ...activePlayer, inventory: updatedInventory };
          effectSummaries.push(
            card.hidesSecretItemInPublicLog
              ? 'ücretsiz eşya ödülü'
              : `Ücretsiz ${grantedDef.name}`,
          );
          privateLogs.push({
            actorId,
            message: `${card.name}: Ücretsiz ${grantedDef.name} envanterine eklendi.`,
            privateOwnerId: actorId,
          });
        } else {
          pendingReward = {
            itemId: grantedItemId,
            sourceCardId: card.id,
            resolutionId: pendingCard.resolutionId,
          };
          effectSummaries.push('dolu envanter ödül kararı bekleniyor');
        }
        break;
      }

      case 'GRANT_SHOP_ITEM_DISCOUNT': {
        turnModifiers = {
          ...turnModifiers,
          cardItemDiscount: turnModifiers.cardItemDiscount + effect.amount,
        };
        effectSummaries.push(`Bu tur mağazada -${effect.amount} PP indirim`);
        break;
      }

      case 'GRANT_UPGRADE_DISCOUNT': {
        turnModifiers = {
          ...turnModifiers,
          upgradeDiscount: turnModifiers.upgradeDiscount + effect.amount,
        };
        effectSummaries.push(`Geliştirmeye -${effect.amount} PP indirim`);
        break;
      }

      case 'BOTH_GAIN_CASH': {
        const activeRes = applyCashDelta(activePlayer.cash, effect.amount);
        const oppRes = applyCashDelta(opponent.cash, effect.amount);
        activePlayer = { ...activePlayer, cash: activeRes.nextCash };
        opponent = { ...opponent, cash: oppRes.nextCash };
        effectSummaries.push(
          `${activePlayer.name} +${activeRes.appliedDelta} PP, ${opponent.name} +${oppRes.appliedDelta} PP`,
        );
        break;
      }

      case 'BOTH_GAIN_REPUTATION': {
        const activeRes = applyReputationDelta(activePlayer.reputation, effect.amount);
        const oppRes = applyReputationDelta(opponent.reputation, effect.amount);
        activePlayer = { ...activePlayer, reputation: activeRes.nextReputation };
        opponent = { ...opponent, reputation: oppRes.nextReputation };
        effectSummaries.push(
          `${activePlayer.name} +${activeRes.appliedDelta} İtibar, ${opponent.name} +${oppRes.appliedDelta} İtibar`,
        );
        break;
      }

      case 'SPLIT_GAIN_CASH': {
        const activeRes = applyCashDelta(activePlayer.cash, effect.activeAmount);
        const oppRes = applyCashDelta(opponent.cash, effect.opponentAmount);
        activePlayer = { ...activePlayer, cash: activeRes.nextCash };
        opponent = { ...opponent, cash: oppRes.nextCash };
        effectSummaries.push(
          `${activePlayer.name} +${activeRes.appliedDelta} PP, ${opponent.name} +${oppRes.appliedDelta} PP`,
        );
        break;
      }

      case 'ACTIVE_REP_OPPONENT_CASH': {
        const activeRepRes = applyReputationDelta(
          activePlayer.reputation,
          effect.activeReputation,
        );
        const oppCashRes = applyCashDelta(opponent.cash, effect.opponentCash);
        activePlayer = { ...activePlayer, reputation: activeRepRes.nextReputation };
        opponent = { ...opponent, cash: oppCashRes.nextCash };
        effectSummaries.push(
          `${activePlayer.name} +${activeRepRes.appliedDelta} İtibar, ${opponent.name} +${oppCashRes.appliedDelta} PP`,
        );
        break;
      }

      case 'TRANSFER_CASH_FROM_OPPONENT': {
        const transferAmount = Math.min(effect.maxAmount, opponent.cash);
        const oppRes = applyCashDelta(opponent.cash, -transferAmount);
        const activeRes = applyCashDelta(activePlayer.cash, Math.abs(oppRes.appliedDelta));
        opponent = { ...opponent, cash: oppRes.nextCash };
        activePlayer = { ...activePlayer, cash: activeRes.nextCash };
        effectSummaries.push(
          transferAmount === 0
            ? 'Rakipte nakit olmadığı için 0 PP aktarıldı'
            : `${opponent.name}'den ${activePlayer.name}'e ${activeRes.appliedDelta} PP aktarıldı`,
        );
        break;
      }
    }
  }

  const nextPlayers: GameState['players'] = {
    ...state.players,
    [actorId]: activePlayer,
    [opponentId]: opponent,
  };

  const publicCardLabel = card.hidesSecretItemInPublicLog
    ? `${card.deckType === 'CHANCE' ? 'Şans' : 'Ödül'} kartı`
    : `${card.name} kartı`;
  const choiceNote = chosenOptionLabel ? ` (${chosenOptionLabel})` : '';
  const summaryText = effectSummaries.join(', ');
  const publicMessage = `${activePlayer.name} ${publicCardLabel}${choiceNote}: ${summaryText}.`;

  const nextHistory: GameLogEntry[] = [
    ...state.history,
    {
      id: `log-r${state.round}-t${state.turnFlags.turnNumber}-${state.history.length + 1}`,
      round: state.round,
      turnNumber: state.turnFlags.turnNumber,
      actorId,
      message: publicMessage,
      visibility: 'PUBLIC' as const,
    },
    ...privateLogs.map((entry, idx) => ({
      id: `log-r${state.round}-t${state.turnFlags.turnNumber}-${state.history.length + 2 + idx}`,
      round: state.round,
      turnNumber: state.turnFlags.turnNumber,
      actorId: entry.actorId,
      message: entry.message,
      visibility: 'PRIVATE' as const,
      privateOwnerId: entry.privateOwnerId,
    })),
  ].slice(-100);

  if (pendingExpense !== null) {
    return {
      ok: true,
      state: {
        ...state,
        phase: 'AWAITING_EXPENSE_RESPONSE',
        players: nextPlayers,
        turnModifiers,
        nextInstanceSeq,
        pendingExpense,
        pendingCard: {
          ...pendingCard,
          revealState: 'REVEALED',
          selectedOptionId,
          appliedEffects: effectSummaries,
          applied: true,
        },
        history: nextHistory,
      },
    };
  }

  if (pendingReward !== null) {
    return {
      ok: true,
      state: {
        ...state,
        phase: 'AWAITING_REWARD_INVENTORY',
        players: nextPlayers,
        turnModifiers,
        nextInstanceSeq,
        pendingCard: {
          ...pendingCard,
          revealState: 'REVEALED',
          selectedOptionId,
          pendingReward,
          appliedEffects: effectSummaries,
          applied: true,
        },
        history: nextHistory,
      },
    };
  }

  // Card completely resolved -> move to discard pile and enter SHOPPING
  const nextDecks = discardResolvedCard(
    state.decks,
    pendingCard.deckType,
    pendingCard.cardId,
  );
  const completedState: GameState = {
    ...state,
    phase: 'SHOPPING',
    players: nextPlayers,
    turnModifiers,
    nextInstanceSeq,
    decks: nextDecks,
    pendingCard: null,
    lastTileOutcome: {
      tileIndex: state.lastLandedTileIndex ?? activePlayer.position,
      tileName: card.name,
      tileType: pendingCard.deckType,
      cashDelta: 0,
      reputationDelta: 0,
      startPassBonusAwarded: 0,
      summary: summaryText,
      isPhase2Placeholder: false,
    },
    turnFlags: {
      ...state.turnFlags,
      cardResolved: true,
    },
    history: nextHistory,
  };

  return {
    ok: true,
    state: ensureShopOffersForTurn(completedState, rng),
  };
}

export function getResolvedCardEffectsForConfirm(
  cardId: PendingCard['cardId'],
  usesLegacyPhase3Variant = false,
) {
  const card = ALL_CARDS_BY_ID[cardId];
  return getResolvedCardVariant(card, {
    upgradesEnabled: !usesLegacyPhase3Variant,
  });
}
