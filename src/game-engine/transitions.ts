import { getTileDefinition } from '@/game-data/board-tiles';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import { ITEMS_BY_ID } from '@/game-data/items';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import type {
  EngineErrorCode,
  EngineResult,
  GameAction,
  GameLogEntry,
  GameState,
  LogVisibility,
  PlayerId,
  PurchasedUpgradeRecord,
} from '@/types';
import { computeMovementPlan } from './board-geometry';
import {
  canUseDiscountAbilityForStore,
  evaluateResourceAbilityUsability,
  getPlayerBusinessAbility,
} from './business-ability-effects';
import { syncBusinessFromUpgrades } from './business-progression';
import { evaluateRoundStartSupport } from './round-support';
import {
  executeCardEffects,
  getCardChoiceAvailability,
} from './card-effects';
import {
  discardResolvedCard,
  drawCardFromDeck,
  ensureDecksInitialized,
  validateDeckIntegrity,
} from './decks';
import {
  applyCashDelta,
  applyReputationDelta,
  calculatePlayerScore,
} from './economy';
import { buildNightMarketChoice, resolveFlowerFestival } from './event-resolver';
import {
  applyItemEffect,
  calculateExpenseWithDefense,
  evaluateItemUsability,
  getUsableDefenseItems,
} from './item-effects';
import type { RngProvider } from './rng';
import { defaultRng } from './rng';
import {
  calculateShopItemPrice,
  calculateUpgradePrice,
  ensureShopOffersForTurn,
} from './shop';
import {
  createEmptyDiceState,
  createEmptyTurnModifiers,
} from './state-factory';
import { resolveTileEffect } from './tile-resolver';
import {
  computeBusinessPassives,
  evaluateTurnStartUpgradeBonuses,
} from './upgrade-effects';

function fail(errorCode: EngineErrorCode, reason: string): EngineResult {
  return { ok: false, errorCode, reason };
}

function getOtherPlayerId(playerId: PlayerId): PlayerId {
  return playerId === 'mones' ? 'pril' : 'mones';
}

function appendHistory(
  history: GameLogEntry[],
  entry: {
    round: number;
    turnNumber: number;
    actorId: PlayerId | null;
    message: string;
    visibility?: LogVisibility;
    privateOwnerId?: PlayerId;
  },
): GameLogEntry[] {
  const nextEntry: GameLogEntry = {
    id: `log-r${entry.round}-t${entry.turnNumber}-${history.length + 1}`,
    round: entry.round,
    turnNumber: entry.turnNumber,
    actorId: entry.actorId,
    message: entry.message,
    visibility: entry.visibility ?? 'PUBLIC',
    ...(entry.privateOwnerId ? { privateOwnerId: entry.privateOwnerId } : {}),
  };
  const updated = [...history, nextEntry];
  if (updated.length > ECONOMY_CONFIG.maxHistoryEntries) {
    return updated.slice(updated.length - ECONOMY_CONFIG.maxHistoryEntries);
  }
  return updated;
}

export function getVisibleHistory(
  history: readonly GameLogEntry[],
  viewerPlayerId: PlayerId | null,
): GameLogEntry[] {
  return history.filter(
    (entry) =>
      entry.visibility === 'PUBLIC' ||
      (viewerPlayerId !== null && entry.privateOwnerId === viewerPlayerId),
  );
}

export function completeMovementTransition(
  state: GameState,
  rng: RngProvider = defaultRng,
): GameState {
  const activePlayer = state.players[state.activePlayerId];
  const movement = state.pendingMovement;
  if (!movement) {
    return state;
  }

  const passives = computeBusinessPassives(
    activePlayer.business,
    activePlayer.turnsCompleted + 1,
  );
  let nextCash = activePlayer.cash;
  let startPassBonusAwarded = 0;
  let startPassBonusApplied = state.turnFlags.startPassBonusApplied;
  let history = state.history;

  if (movement.passedOrLandedStart && !startPassBonusApplied) {
    const startTotal =
      ECONOMY_CONFIG.startTilePassBonus +
      passives.effectiveStartPassBonus +
      state.turnModifiers.startPassBonus;
    const bonusResult = applyCashDelta(nextCash, startTotal);
    nextCash = bonusResult.nextCash;
    startPassBonusAwarded = bonusResult.appliedDelta;
    startPassBonusApplied = true;
    history = appendHistory(history, {
      round: state.round,
      turnNumber: state.turnFlags.turnNumber,
      actorId: state.activePlayerId,
      message: `Başlangıçtan geçildi: +${startPassBonusAwarded} PP.`,
    });
  }

  const landedTile = getTileDefinition(movement.toPosition);

  // Phase 3: CHANCE, REWARD, and active EVENT tiles (skipped when finishing a migrated legacy mid-turn)
  if (!state.turnFlags.legacyTurnCompatMode) {
    if (landedTile.type === 'CHANCE' || landedTile.type === 'REWARD') {
      const drawn = drawCardFromDeck(
        state.decks,
        landedTile.type,
        rng,
        state.pendingCard,
      );
      if (drawn.ok) {
        const deckLabel = landedTile.type === 'CHANCE' ? 'Şans' : 'Ödül';
        const playerWithNewPos = {
          ...activePlayer,
          position: movement.toPosition,
          cash: nextCash,
        };
        return {
          ...state,
          phase: 'CARD_REVEAL',
          activeActionId: null,
          lastLandedTileIndex: movement.toPosition,
          pendingMovement: null,
          pendingChoice: null,
          pendingExpense: null,
          pendingCard: {
            cardId: drawn.cardId,
            deckType: landedTile.type,
            gameId: state.gameId,
            actorId: state.activePlayerId,
            turnNumber: state.turnFlags.turnNumber,
            resolutionId: `card-t${state.turnFlags.turnNumber}-${drawn.cardId}`,
            revealState: 'FACE_DOWN',
            selectedOptionId: null,
            pendingReward: null,
            appliedEffects: [],
            applied: false,
            continuationPhase: 'SHOPPING',
          },
          lastTileOutcome: {
            tileIndex: landedTile.index,
            tileName: landedTile.name,
            tileType: landedTile.type,
            cashDelta: 0,
            reputationDelta: 0,
            startPassBonusAwarded,
            summary: `${deckLabel} kartı çekildi. Açmak için "Kartı Aç" butonuna dokunun.`,
            isPhase2Placeholder: false,
          },
          decks: drawn.nextDecks,
          turnFlags: {
            ...state.turnFlags,
            startPassBonusApplied,
            tileResolved: true,
            cardResolved: false,
          },
          players: {
            ...state.players,
            [state.activePlayerId]: playerWithNewPos,
          },
          history: appendHistory(history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${activePlayer.name} zar ${movement.diceValue} ile ${landedTile.name} karesine geldi ve kapalı bir ${deckLabel.toLowerCase()} kartı çekti.`,
          }),
        };
      }
    }

    if (landedTile.index === 9) {
      const stateWithPos: GameState = {
        ...state,
        players: {
          ...state.players,
          [state.activePlayerId]: {
            ...activePlayer,
            position: movement.toPosition,
            cash: nextCash,
          },
        },
      };
      const festival = resolveFlowerFestival(
        stateWithPos,
        state.activePlayerId,
        startPassBonusAwarded,
      );
      return {
        ...state,
        phase: 'RESOLVING_TILE',
        activeActionId: null,
        lastLandedTileIndex: movement.toPosition,
        pendingMovement: null,
        pendingChoice: null,
        pendingExpense: null,
        pendingCard: null,
        lastTileOutcome: festival.outcome,
        turnFlags: {
          ...state.turnFlags,
          startPassBonusApplied,
          tileResolved: true,
        },
        players: festival.nextPlayers,
        history: appendHistory(history, {
          round: state.round,
          turnNumber: state.turnFlags.turnNumber,
          actorId: state.activePlayerId,
          message: festival.historyMessage,
        }),
      };
    }

    if (landedTile.index === 23) {
      const nightMarketChoice = buildNightMarketChoice(state.turnFlags.turnNumber);
      return {
        ...state,
        phase: 'AWAITING_CHOICE',
        activeActionId: null,
        lastLandedTileIndex: movement.toPosition,
        pendingMovement: null,
        pendingChoice: nightMarketChoice,
        pendingExpense: null,
        pendingCard: null,
        lastTileOutcome: {
          tileIndex: landedTile.index,
          tileName: landedTile.name,
          tileType: landedTile.type,
          cashDelta: 0,
          reputationDelta: 0,
          startPassBonusAwarded,
          summary: 'Gece Pazarı seçimi bekleniyor.',
          isPhase2Placeholder: false,
        },
        turnFlags: {
          ...state.turnFlags,
          startPassBonusApplied,
          tileResolved: true,
        },
        players: {
          ...state.players,
          [state.activePlayerId]: {
            ...activePlayer,
            position: movement.toPosition,
            cash: nextCash,
          },
        },
        history: appendHistory(history, {
          round: state.round,
          turnNumber: state.turnFlags.turnNumber,
          actorId: state.activePlayerId,
          message: `${activePlayer.name} zar ${movement.diceValue} ile Gece Pazarı karesine geldi.`,
        }),
      };
    }
  }

  const resolution = resolveTileEffect({
    tileIndex: movement.toPosition,
    currentCash: nextCash,
    currentReputation: activePlayer.reputation,
    startPassBonusAwarded,
    turnNumber: state.turnFlags.turnNumber,
    turnModifiers: state.turnModifiers,
    businessPassives: passives,
  });

  // Expense tile with usable defense items pauses in AWAITING_EXPENSE_RESPONSE before charging cash
  if (resolution.pendingExpense !== null) {
    const playerWithNewPos = {
      ...activePlayer,
      position: movement.toPosition,
      cash: nextCash,
    };
    const tempState: GameState = {
      ...state,
      players: { ...state.players, [state.activePlayerId]: playerWithNewPos },
    };
    const usableDefense = getUsableDefenseItems(
      tempState,
      state.activePlayerId,
      resolution.pendingExpense.source,
      resolution.pendingExpense.baseAmount,
    );

    if (usableDefense.length > 0) {
      return {
        ...state,
        phase: 'AWAITING_EXPENSE_RESPONSE',
        activeActionId: null,
        lastLandedTileIndex: movement.toPosition,
        pendingMovement: null,
        pendingChoice: null,
        pendingExpense: resolution.pendingExpense,
        lastTileOutcome: resolution.outcome,
        turnFlags: {
          ...state.turnFlags,
          startPassBonusApplied,
          tileResolved: true,
        },
        players: {
          ...state.players,
          [state.activePlayerId]: playerWithNewPos,
        },
        history: appendHistory(history, {
          round: state.round,
          turnNumber: state.turnFlags.turnNumber,
          actorId: state.activePlayerId,
          message: `${activePlayer.name} zar ${movement.diceValue} ile ${resolution.outcome.tileName} karesine geldi (${resolution.pendingExpense.baseAmount} PP masraf).`,
        }),
      };
    }

    // No defense item available -> apply expense immediately in RESOLVING_TILE
    const charge = applyCashDelta(nextCash, -resolution.pendingExpense.baseAmount);
    const nominalTileAmount = Math.abs(landedTile.baseCashDelta);
    const permanentSaved = Math.max(0, nominalTileAmount - resolution.pendingExpense.baseAmount);
    const outcomeSummary =
      permanentSaved > 0
        ? `${resolution.outcome.tileName}: Nominal ${nominalTileAmount} PP, kalıcı indirim -${permanentSaved} PP → ${charge.appliedDelta} PP`
        : `${resolution.outcome.tileName}: ${charge.appliedDelta} PP`;

    return {
      ...state,
      phase: 'RESOLVING_TILE',
      activeActionId: null,
      lastLandedTileIndex: movement.toPosition,
      pendingMovement: null,
      pendingChoice: null,
      pendingExpense: null,
      lastTileOutcome: {
        ...resolution.outcome,
        cashDelta: charge.appliedDelta,
        summary: outcomeSummary,
      },
      turnFlags: {
        ...state.turnFlags,
        startPassBonusApplied,
        tileResolved: true,
      },
      players: {
        ...state.players,
        [state.activePlayerId]: {
          ...playerWithNewPos,
          cash: charge.nextCash,
        },
      },
      history: appendHistory(history, {
        round: state.round,
        turnNumber: state.turnFlags.turnNumber,
        actorId: state.activePlayerId,
        message: `${activePlayer.name} zar ${movement.diceValue} ile ${outcomeSummary}.`,
      }),
    };
  }

  const nextPhase =
    resolution.pendingChoice !== null ? 'AWAITING_CHOICE' : 'RESOLVING_TILE';

  const updatedPlayer = {
    ...activePlayer,
    position: movement.toPosition,
    cash: resolution.nextCash,
    reputation: resolution.nextReputation,
  };

  const nextMarketDiscount =
    state.turnModifiers.marketItemDiscount + resolution.marketDiscountAdded;
  const nextInvestmentDiscount =
    state.turnModifiers.investmentUpgradeDiscount +
    (state.turnFlags.legacyTurnCompatMode ? 0 : resolution.investmentDiscountAdded);

  return {
    ...state,
    phase: nextPhase,
    activeActionId: null,
    lastLandedTileIndex: movement.toPosition,
    pendingMovement: null,
    pendingChoice: resolution.pendingChoice,
    pendingExpense: null,
    lastTileOutcome: resolution.outcome,
    turnFlags: {
      ...state.turnFlags,
      startPassBonusApplied,
      tileResolved: true,
    },
    turnModifiers: {
      ...state.turnModifiers,
      marketItemDiscount: nextMarketDiscount,
      investmentUpgradeDiscount: nextInvestmentDiscount,
    },
    players: {
      ...state.players,
      [state.activePlayerId]: updatedPlayer,
    },
    history: appendHistory(history, {
      round: state.round,
      turnNumber: state.turnFlags.turnNumber,
      actorId: state.activePlayerId,
      message: `${activePlayer.name} zar ${movement.diceValue} ile ${resolution.outcome.tileName} karesine geldi.`,
    }),
  };
}

export function commitStartingRollTransition(state: GameState): GameState {
  const { startingRoll } = state;
  const roller = startingRoll.activeRoller;
  const rolledValue = startingRoll.pendingRoll;
  if (rolledValue === null) {
    return state;
  }

  const nextRolls: Record<PlayerId, number | null> = {
    ...startingRoll.rolls,
    [roller]: rolledValue,
  };
  const rollerName = state.players[roller].name;

  if (roller === 'mones') {
    return {
      ...state,
      activeActionId: null,
      startingRoll: {
        ...startingRoll,
        rolls: nextRolls,
        activeRoller: 'pril',
        pendingRoll: null,
        isAnimatingRoll: false,
      },
      history: appendHistory(state.history, {
        round: 1,
        turnNumber: 0,
        actorId: roller,
        message: `${rollerName} başlangıç zarında ${rolledValue} attı.`,
      }),
    };
  }

  const monesRoll = nextRolls.mones ?? 0;
  const prilRoll = nextRolls.pril ?? 0;

  if (monesRoll === prilRoll) {
    return {
      ...state,
      activeActionId: null,
      startingRoll: {
        ...startingRoll,
        rolls: nextRolls,
        pendingRoll: null,
        isAnimatingRoll: false,
        isTie: true,
        winnerId: null,
      },
      history: appendHistory(state.history, {
        round: 1,
        turnNumber: 0,
        actorId: roller,
        message: `${rollerName} de ${rolledValue} attı. Eşitlik! Tekrar zar atılacak.`,
      }),
    };
  }

  const winnerId: PlayerId = monesRoll > prilRoll ? 'mones' : 'pril';
  const winnerName = state.players[winnerId].name;

  return {
    ...state,
    activeActionId: null,
    startingRoll: {
      ...startingRoll,
      rolls: nextRolls,
      pendingRoll: null,
      isAnimatingRoll: false,
      isTie: false,
      winnerId,
    },
    history: appendHistory(state.history, {
      round: 1,
      turnNumber: 0,
      actorId: winnerId,
      message: `${rollerName} ${rolledValue} attı. Başlangıç zarını ${winnerName} kazandı.`,
    }),
  };
}

export function dispatchGameAction(
  state: GameState,
  action: GameAction,
  rng: RngProvider = defaultRng,
): EngineResult {
  if ('gameId' in action && action.gameId && action.gameId !== state.gameId) {
    return fail('STALE_ACTION', 'Farklı bir oyuna ait gecikmiş işlem reddedildi.');
  }

  switch (action.type) {
    case 'ROLL_STARTING_DICE': {
      if (state.phase !== 'STARTING_ROLL') {
        return fail('INVALID_PHASE', 'Başlangıç zarı yalnızca başlangıç aşamasında atılabilir.');
      }
      if (action.actorId !== state.startingRoll.activeRoller) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (
        state.startingRoll.isAnimatingRoll ||
        state.startingRoll.isTie ||
        state.startingRoll.winnerId !== null
      ) {
        return fail('ACTION_IN_PROGRESS', 'Başlangıç zarı şu anda atılamaz.');
      }

      const value = rng.rollDie();
      const actionId = `start-roll-a${state.startingRoll.attempt}-${action.actorId}`;

      return {
        ok: true,
        state: {
          ...state,
          activeActionId: actionId,
          startingRoll: {
            ...state.startingRoll,
            pendingRoll: value,
            isAnimatingRoll: true,
          },
        },
      };
    }

    case 'COMPLETE_STARTING_ROLL_ANIMATION': {
      if (state.phase !== 'STARTING_ROLL') {
        return fail('INVALID_PHASE', 'Başlangıç zarı aşamasında değil.');
      }
      if (action.actorId !== state.startingRoll.activeRoller) {
        return fail('UNAUTHORIZED_PLAYER', 'Başlangıç zarı aktif oyuncusu eşleşmiyor.');
      }
      if (!state.startingRoll.isAnimatingRoll || state.activeActionId !== action.actionId) {
        return fail('STALE_ACTION', 'Geçersiz veya süresi dolmuş zar animasyonu.');
      }

      return {
        ok: true,
        state: commitStartingRollTransition(state),
      };
    }

    case 'RETRY_STARTING_ROLL': {
      if (state.phase !== 'STARTING_ROLL') {
        return fail('INVALID_PHASE', 'Başlangıç zarı aşamasında değil.');
      }
      if (!state.startingRoll.isTie) {
        return fail('INVALID_PHASE', 'Tekrar zar yalnızca eşitlik durumunda atılır.');
      }
      if (action.actorId !== state.startingRoll.activeRoller) {
        return fail('UNAUTHORIZED_PLAYER', 'Başlangıç zarı aktif oyuncusu eşleşmiyor.');
      }

      return {
        ok: true,
        state: {
          ...state,
          activeActionId: null,
          startingRoll: {
            attempt: state.startingRoll.attempt + 1,
            rolls: { mones: null, pril: null },
            activeRoller: 'mones',
            pendingRoll: null,
            isAnimatingRoll: false,
            isTie: false,
            winnerId: null,
          },
        },
      };
    }

    case 'CONFIRM_STARTING_WINNER': {
      if (state.phase !== 'STARTING_ROLL' || state.startingRoll.winnerId === null) {
        return fail('INVALID_PHASE', 'Başlangıç zarı kazananı henüz belirlenmedi.');
      }

      const firstPlayerId = state.startingRoll.winnerId;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_HANDOVER',
          round: 1,
          turnIndexInRound: 0,
          firstPlayerId,
          activePlayerId: firstPlayerId,
          activeActionId: null,
        },
      };
    }

    case 'ACCEPT_HANDOVER': {
      if (state.phase !== 'TURN_HANDOVER') {
        return fail('INVALID_PHASE', 'Geçiş ekranı aktif değil.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Bu turu yalnızca sıradaki oyuncu başlatabilir.');
      }

      const nextTurnNumber = state.turnFlags.turnNumber + 1;
      const initializedDecks = ensureDecksInitialized(state.decks, rng);

      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_START',
          activeActionId: null,
          lastDiceRoll: null,
          diceState: createEmptyDiceState(),
          pendingMovement: null,
          pendingCard: null,
          pendingChoice: null,
          pendingExpense: null,
          lastTileOutcome: null,
          decks: initializedDecks,
          turnFlags: {
            turnNumber: nextTurnNumber,
            startIncomeApplied: false,
            startPassBonusApplied: false,
            tileResolved: false,
            cardResolved: false,
            legacyTurnCompatMode: false,
            optionalItemUsedThisTurn: false,
            defenseItemUsedThisTurn: false,
            diceModifierUsedThisTurn: false,
          },
          turnModifiers: createEmptyTurnModifiers(),
          shop: {
            generatedForTurn: -1,
            offers: [],
            upgradeOffers: [],
            upgradeOffersInitialized: false,
            upgradeOffersOwnerId: null,
            purchasesUsedThisTurn: 0,
            maxPurchasesPerTurn: ECONOMY_CONFIG.maxPurchasesPerTurn,
          },
        },
      };
    }

    case 'APPLY_TURN_START': {
      if (state.phase !== 'TURN_START') {
        return fail('INVALID_PHASE', 'Tur başlangıç geliri yalnızca TURN_START fazında uygulanır.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait işlem reddedildi.');
      }
      if (state.turnFlags.startIncomeApplied) {
        return fail('ALREADY_APPLIED', 'Tur başlangıç geliri zaten uygulandı.');
      }

      const player = state.players[state.activePlayerId];
      const currentPersonalTurn = player.turnsCompleted + 1;
      const upgradeBonuses = evaluateTurnStartUpgradeBonuses(
        player,
        currentPersonalTurn,
      );
      const { nextCash, appliedDelta } = applyCashDelta(
        player.cash,
        ECONOMY_CONFIG.turnStartIncome + upgradeBonuses.extraCash,
      );
      const repResult = applyReputationDelta(
        player.reputation,
        upgradeBonuses.extraReputation,
      );
      const updatedBusiness = syncBusinessFromUpgrades(
        player.business,
        upgradeBonuses.updatedUpgrades,
      );
      const initializedDecks = ensureDecksInitialized(state.decks, rng);
      const bonusNote =
        upgradeBonuses.notes.length > 0
          ? ` (${upgradeBonuses.notes.join(', ')})`
          : '';

      return {
        ok: true,
        state: {
          ...state,
          phase: 'PRE_ROLL',
          decks: initializedDecks,
          players: {
            ...state.players,
            [state.activePlayerId]: {
              ...player,
              cash: nextCash,
              reputation: repResult.nextReputation,
              business: updatedBusiness,
            },
          },
          turnFlags: {
            ...state.turnFlags,
            startIncomeApplied: true,
          },
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${player.name} tur başı geliri olarak +${appliedDelta} PP aldı${bonusNote}.`,
          }),
        },
      };
    }

    case 'USE_ITEM': {
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait eşya kullanımı reddedildi.');
      }

      const player = state.players[state.activePlayerId];
      const slotIndex = player.inventory.findIndex(
        (s) => s !== null && s.instanceId === action.instanceId,
      );
      if (slotIndex === -1) {
        return fail('ITEM_NOT_FOUND', 'Belirtilen eşya envanterinizde bulunamadı.');
      }
      const instance = player.inventory[slotIndex]!;
      const usability = evaluateItemUsability(state, action.actorId, instance);
      if (!usability.usable) {
        return fail(
          'ITEM_UNUSABLE',
          usability.reason ?? 'Bu eşya şu anda kullanılamaz.',
        );
      }

      const applied = applyItemEffect({
        state,
        actorId: action.actorId,
        instance,
        slotIndex,
        choice: action.choice,
        rng,
      });
      if (!applied.ok) {
        return fail(applied.errorCode, applied.reason);
      }

      return {
        ok: true,
        state: {
          ...applied.state,
          history: appendHistory(applied.state.history, {
            round: applied.state.round,
            turnNumber: applied.state.turnFlags.turnNumber,
            actorId: action.actorId,
            message: applied.logMessage,
            visibility: applied.isPrivateLog ? 'PRIVATE' : 'PUBLIC',
            privateOwnerId: applied.isPrivateLog ? action.actorId : undefined,
          }),
        },
      };
    }

    case 'ROLL_DICE': {
      if (state.phase !== 'PRE_ROLL') {
        return fail('INVALID_PHASE', 'Zar yalnızca PRE_ROLL fazında atılabilir.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait zar atışı reddedildi.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const actionId = `roll-t${state.turnFlags.turnNumber}`;

      if (state.turnModifiers.doubleDiceActive) {
        const dieA = rng.rollDie();
        const dieB = rng.rollDie();
        return {
          ok: true,
          state: {
            ...state,
            phase: 'ROLLING',
            activeActionId: actionId,
            lastDiceRoll: dieA,
            diceState: {
              originalRoll: null,
              effectiveRoll: null,
              doubleDiceOptions: [dieA, dieB],
              modifiedByItemId: 'cifte-zar',
            },
            pendingMovement: null,
          },
        };
      }

      const diceValue = rng.rollDie();
      const movementPlan = computeMovementPlan(activePlayer.position, diceValue);

      return {
        ok: true,
        state: {
          ...state,
          phase: 'ROLLING',
          activeActionId: actionId,
          lastDiceRoll: diceValue,
          diceState: {
            originalRoll: diceValue,
            effectiveRoll: diceValue,
            doubleDiceOptions: null,
            modifiedByItemId: null,
          },
          pendingMovement: movementPlan,
        },
      };
    }

    case 'COMPLETE_ROLL_ANIMATION': {
      if (state.phase !== 'ROLLING') {
        return fail('INVALID_PHASE', 'Zar animasyonu fazında değil.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Önceki turdan kalan zar tamamlama reddedildi.');
      }
      if (action.actionId !== state.activeActionId) {
        return fail('STALE_ACTION', 'Eşleşmeyen zar işlem kimliği.');
      }

      const player = state.players[state.activePlayerId];
      if (state.diceState.doubleDiceOptions !== null) {
        const [d1, d2] = state.diceState.doubleDiceOptions;
        return {
          ok: true,
          state: {
            ...state,
            phase: 'AWAITING_DICE_CHOICE',
            activeActionId: null,
            history: appendHistory(state.history, {
              round: state.round,
              turnNumber: state.turnFlags.turnNumber,
              actorId: state.activePlayerId,
              message: `${player.name} Çifte Zar attı: ${d1} ve ${d2}.`,
            }),
          },
        };
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: 'POST_ROLL',
          activeActionId: null,
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${player.name} ${state.lastDiceRoll} attı.`,
          }),
        },
      };
    }

    case 'CHOOSE_DOUBLE_DICE': {
      if (
        state.phase !== 'AWAITING_DICE_CHOICE' ||
        state.diceState.doubleDiceOptions === null
      ) {
        return fail('INVALID_PHASE', 'Bekleyen Çifte Zar seçimi yok.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait zar seçimi reddedildi.');
      }

      const chosen = state.diceState.doubleDiceOptions[action.chosenIndex];
      if (chosen === undefined) {
        return fail('INVALID_CHOICE', 'Geçersiz zar seçimi.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const movementPlan = computeMovementPlan(activePlayer.position, chosen);

      return {
        ok: true,
        state: {
          ...state,
          phase: 'POST_ROLL',
          lastDiceRoll: chosen,
          diceState: {
            originalRoll: chosen,
            effectiveRoll: chosen,
            doubleDiceOptions: null,
            modifiedByItemId: 'cifte-zar',
          },
          pendingMovement: movementPlan,
          turnModifiers: {
            ...state.turnModifiers,
            doubleDiceActive: false,
          },
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${activePlayer.name} Çifte Zar sonucu olarak ${chosen} seçti.`,
          }),
        },
      };
    }

    case 'BEGIN_MOVEMENT': {
      if (state.phase !== 'POST_ROLL' || state.pendingMovement === null) {
        return fail('INVALID_PHASE', 'Hareket şu aşamada başlatılamaz.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait hareket başlatma reddedildi.');
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: 'MOVING',
          activeActionId: `move-t${state.turnFlags.turnNumber}`,
        },
      };
    }

    case 'COMPLETE_MOVEMENT': {
      if (state.phase !== 'MOVING') {
        return fail('INVALID_PHASE', 'Hareket fazında değil.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Önceki turdan kalan hareket tamamlama reddedildi.');
      }
      if (action.actionId !== state.activeActionId) {
        return fail('STALE_ACTION', 'Eşleşmeyen hareket işlem kimliği.');
      }
      if (state.turnFlags.tileResolved) {
        return fail('ALREADY_APPLIED', 'Kare etkisi bu turda zaten çözüldü.');
      }

      const landedTile = state.pendingMovement
        ? getTileDefinition(state.pendingMovement.toPosition)
        : null;
      if (
        !state.turnFlags.legacyTurnCompatMode &&
        landedTile &&
        (landedTile.type === 'CHANCE' || landedTile.type === 'REWARD')
      ) {
        const integrity = validateDeckIntegrity(state.decks, state.pendingCard);
        if (!integrity.valid) {
          return fail(
            'DECK_CORRUPTED',
            integrity.reason ?? 'Deste bütünlüğü bozuk olduğu için kart çekilemedi.',
          );
        }
      }

      return {
        ok: true,
        state: completeMovementTransition(state, rng),
      };
    }

    case 'REVEAL_CARD': {
      if (state.phase !== 'CARD_REVEAL' || state.pendingCard === null) {
        return fail('INVALID_PHASE', 'Açılacak bir bekleyen kart yok.');
      }
      if (action.actorId !== state.activePlayerId || action.actorId !== state.pendingCard.actorId) {
        return fail('UNAUTHORIZED_PLAYER', 'Kartı yalnızca sıradaki oyuncu açabilir.');
      }
      if (
        action.turnNumber !== state.turnFlags.turnNumber ||
        action.turnNumber !== state.pendingCard.turnNumber
      ) {
        return fail('STALE_TURN', 'Geçmiş tura ait kart açma reddedildi.');
      }
      if (action.resolutionId !== state.pendingCard.resolutionId) {
        return fail('STALE_ACTION', 'Eşleşmeyen kart işlem kimliği.');
      }
      if (state.pendingCard.revealState !== 'FACE_DOWN') {
        return fail('ALREADY_APPLIED', 'Bu kart zaten açıldı.');
      }

      return {
        ok: true,
        state: {
          ...state,
          pendingCard: {
            ...state.pendingCard,
            revealState: 'REVEALED',
          },
        },
      };
    }

    case 'CONFIRM_CARD': {
      if (state.phase !== 'CARD_REVEAL' || state.pendingCard === null) {
        return fail('INVALID_PHASE', 'Onaylanacak bir bekleyen kart yok.');
      }
      if (action.actorId !== state.activePlayerId || action.actorId !== state.pendingCard.actorId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (
        action.turnNumber !== state.turnFlags.turnNumber ||
        action.turnNumber !== state.pendingCard.turnNumber
      ) {
        return fail('STALE_TURN', 'Geçmiş tura ait kart onayı reddedildi.');
      }
      if (action.resolutionId !== state.pendingCard.resolutionId) {
        return fail('STALE_ACTION', 'Eşleşmeyen kart işlem kimliği.');
      }
      if (state.pendingCard.revealState !== 'REVEALED') {
        return fail('INVALID_PHASE', 'Kart henüz açılmadı.');
      }
      if (state.pendingCard.applied || state.turnFlags.cardResolved) {
        return fail('ALREADY_APPLIED', 'Bu kart etkisi zaten uygulandı.');
      }

      const card = ALL_CARDS_BY_ID[state.pendingCard.cardId];
      if (!card) {
        return fail('INVALID_CARD', 'Bilinmeyen kart kimliği.');
      }
      const variant = getResolvedCardVariant(card, {
        upgradesEnabled: !state.pendingCard.usesLegacyPhase3Variant,
      });
      if (variant.choices.length > 0) {
        return fail('INVALID_CHOICE', 'Bu kart için bir seçenek belirlemelisiniz.');
      }

      return executeCardEffects({
        state,
        pendingCard: state.pendingCard,
        effects: variant.effects,
        selectedOptionId: null,
        rng,
      });
    }

    case 'SUBMIT_CARD_CHOICE': {
      if (state.phase !== 'CARD_REVEAL' || state.pendingCard === null) {
        return fail('INVALID_PHASE', 'Seçim yapılacak bir bekleyen kart yok.');
      }
      if (action.actorId !== state.activePlayerId || action.actorId !== state.pendingCard.actorId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (
        action.turnNumber !== state.turnFlags.turnNumber ||
        action.turnNumber !== state.pendingCard.turnNumber
      ) {
        return fail('STALE_TURN', 'Geçmiş tura ait kart seçimi reddedildi.');
      }
      if (action.resolutionId !== state.pendingCard.resolutionId) {
        return fail('STALE_ACTION', 'Eşleşmeyen kart işlem kimliği.');
      }
      if (state.pendingCard.revealState !== 'REVEALED') {
        return fail('INVALID_PHASE', 'Önce kapalı kartı açmalısınız.');
      }
      if (state.pendingCard.applied || state.turnFlags.cardResolved) {
        return fail('ALREADY_APPLIED', 'Bu kart seçimi zaten uygulandı.');
      }

      const card = ALL_CARDS_BY_ID[state.pendingCard.cardId];
      if (!card) {
        return fail('INVALID_CARD', 'Bilinmeyen kart kimliği.');
      }
      const variant = getResolvedCardVariant(card, {
        upgradesEnabled: !state.pendingCard.usesLegacyPhase3Variant,
      });
      const option = variant.choices.find((c) => c.id === action.optionId);
      if (!option) {
        return fail('INVALID_CHOICE', 'Geçersiz kart seçeneği.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const availability = getCardChoiceAvailability(option, activePlayer);
      if (!availability.available) {
        return fail(
          'INVALID_CHOICE',
          availability.disabledReason ?? 'Bu seçenek şu anda kullanılamaz.',
        );
      }

      return executeCardEffects({
        state,
        pendingCard: state.pendingCard,
        effects: option.effects,
        selectedOptionId: option.id,
        chosenOptionLabel: option.label,
        rng,
      });
    }

    case 'RESOLVE_REWARD_INVENTORY': {
      if (
        state.phase !== 'AWAITING_REWARD_INVENTORY' ||
        state.pendingCard === null ||
        state.pendingCard.pendingReward === null
      ) {
        return fail('INVALID_PHASE', 'Bekleyen bir eşya ödülü kararı yok.');
      }
      if (action.actorId !== state.activePlayerId || action.actorId !== state.pendingCard.actorId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (
        action.turnNumber !== state.turnFlags.turnNumber ||
        action.turnNumber !== state.pendingCard.turnNumber
      ) {
        return fail('STALE_TURN', 'Geçmiş tura ait ödül kararı reddedildi.');
      }
      if (action.resolutionId !== state.pendingCard.resolutionId) {
        return fail('STALE_ACTION', 'Eşleşmeyen ödül işlem kimliği.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const reward = state.pendingCard.pendingReward;
      const card = ALL_CARDS_BY_ID[state.pendingCard.cardId];
      const rewardItemDef = ITEMS_BY_ID[reward.itemId];
      const nextInventory = [...activePlayer.inventory];
      let nextInstanceSeq = state.nextInstanceSeq;
      let privateMessage = '';
      let publicMessage = '';

      if (action.replaceInstanceId === null) {
        publicMessage = `${activePlayer.name} dolu envanter nedeniyle ücretsiz eşya ödülünü reddetti.`;
        privateMessage = `${card?.name ?? 'Ödül'}: ${rewardItemDef.name} reddedildi (0 PP).`;
      } else {
        const replaceIdx = nextInventory.findIndex(
          (slot) => slot !== null && slot.instanceId === action.replaceInstanceId,
        );
        if (replaceIdx === -1) {
          return fail('INVALID_TARGET', 'Değiştirilecek envanter yuvası bulunamadı.');
        }
        const replacedDef = ITEMS_BY_ID[nextInventory[replaceIdx]!.itemId];
        nextInventory[replaceIdx] = {
          instanceId: `item-${nextInstanceSeq}`,
          itemId: reward.itemId,
          acquiredAtRound: state.round,
          acquiredAtTurnNumber: state.turnFlags.turnNumber,
          acquiredSource: 'REWARD',
        };
        nextInstanceSeq += 1;
        publicMessage = `${activePlayer.name} envanterindeki bir yuvayı yeni ödül eşyasıyla değiştirdi.`;
        privateMessage = `${card?.name ?? 'Ödül'}: ${replacedDef.name} bırakıldı, yerine ücretsiz ${rewardItemDef.name} alındı.`;
      }

      const nextDecks = discardResolvedCard(
        state.decks,
        state.pendingCard.deckType,
        state.pendingCard.cardId,
      );

      let nextHistory = appendHistory(state.history, {
        round: state.round,
        turnNumber: state.turnFlags.turnNumber,
        actorId: state.activePlayerId,
        message: publicMessage,
      });
      nextHistory = appendHistory(nextHistory, {
        round: state.round,
        turnNumber: state.turnFlags.turnNumber,
        actorId: state.activePlayerId,
        message: privateMessage,
        visibility: 'PRIVATE',
        privateOwnerId: state.activePlayerId,
      });

      const nextState: GameState = {
        ...state,
        phase: 'SHOPPING',
        decks: nextDecks,
        pendingCard: null,
        nextInstanceSeq,
        players: {
          ...state.players,
          [state.activePlayerId]: {
            ...activePlayer,
            inventory: nextInventory,
          },
        },
        lastTileOutcome: {
          tileIndex: state.lastLandedTileIndex ?? activePlayer.position,
          tileName: card?.name ?? 'Eşya Ödülü',
          tileType: state.pendingCard.deckType,
          cashDelta: 0,
          reputationDelta: 0,
          startPassBonusAwarded: 0,
          summary:
            action.replaceInstanceId === null
              ? 'Ödül eşyası reddedildi (0 PP).'
              : `Ücretsiz ${rewardItemDef.name} envanterine eklendi.`,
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
        state: ensureShopOffersForTurn(nextState, rng),
      };
    }

    case 'CONFIRM_TILE_OUTCOME': {
      if (state.phase !== 'RESOLVING_TILE') {
        return fail('INVALID_PHASE', 'Onaylanacak bir kare sonucu yok.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait onay reddedildi.');
      }

      return {
        ok: true,
        state: ensureShopOffersForTurn(
          {
            ...state,
            phase: 'SHOPPING',
          },
          rng,
        ),
      };
    }

    case 'RESOLVE_EXPENSE': {
      if (state.phase !== 'AWAITING_EXPENSE_RESPONSE' || state.pendingExpense === null) {
        return fail('INVALID_PHASE', 'Bekleyen bir masraf kararı yok.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait masraf çözümü reddedildi.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const expense = state.pendingExpense;

      if (action.defenseItemInstanceId === null) {
        const { nextCash, appliedDelta } = applyCashDelta(
          activePlayer.cash,
          -expense.baseAmount,
        );
        const actualPaid = Math.abs(appliedDelta);
        const summary =
          actualPaid < expense.baseAmount
            ? `${expense.tileName}: ${expense.baseAmount} PP masraftan gerçek tahsilat -${actualPaid} PP.`
            : `${expense.tileName}: -${actualPaid} PP ödendi.`;
        const isCardExpense =
          expense.source === 'CARD' && state.pendingCard !== null;
        const nextDecks = isCardExpense
          ? discardResolvedCard(
              state.decks,
              state.pendingCard!.deckType,
              state.pendingCard!.cardId,
            )
          : state.decks;

        const nextState: GameState = {
          ...state,
          phase: 'SHOPPING',
          pendingExpense: null,
          pendingCard: isCardExpense ? null : state.pendingCard,
          decks: nextDecks,
          turnFlags: {
            ...state.turnFlags,
            ...(isCardExpense ? { cardResolved: true } : {}),
          },
          lastTileOutcome: {
            tileIndex: expense.tileIndex,
            tileName: expense.tileName,
            tileType: isCardExpense ? state.pendingCard!.deckType : 'EXPENSE',
            cashDelta: appliedDelta,
            reputationDelta: 0,
            startPassBonusAwarded: expense.startPassBonusAwarded,
            summary,
            isPhase2Placeholder: false,
          },
          players: {
            ...state.players,
            [state.activePlayerId]: { ...activePlayer, cash: nextCash },
          },
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${activePlayer.name} — ${summary}`,
          }),
        };
        return {
          ok: true,
          state: ensureShopOffersForTurn(nextState, rng),
        };
      }

      if (state.turnFlags.defenseItemUsedThisTurn) {
        return fail('ITEM_UNUSABLE', 'Bu tur savunma hakkınız zaten kullanıldı.');
      }

      const slotIndex = activePlayer.inventory.findIndex(
        (s) => s !== null && s.instanceId === action.defenseItemInstanceId,
      );
      if (slotIndex === -1) {
        return fail('ITEM_NOT_FOUND', 'Savunma eşyası envanterde bulunamadı.');
      }

      const instance = activePlayer.inventory[slotIndex]!;
      const itemDef = ITEMS_BY_ID[instance.itemId];
      const usability = evaluateItemUsability(state, action.actorId, instance);
      if (!usability.usable || !('maxReduction' in itemDef.effectParams)) {
        return fail(
          'ITEM_UNUSABLE',
          usability.reason ?? 'Bu savunma eşyası şu anda kullanılamaz.',
        );
      }

      const calc = calculateExpenseWithDefense({
        baseAmount: expense.baseAmount,
        currentCash: activePlayer.cash,
        maxReduction: itemDef.effectParams.maxReduction,
      });

      if (calc.actualSavings <= 0) {
        return fail(
          'ITEM_UNUSABLE',
          'Bu savunma eşyası ödemeyi azaltmadığı için kullanılamaz.',
        );
      }

      const nextInventory = [...activePlayer.inventory];
      nextInventory[slotIndex] = null;

      const actualPaid = Math.max(0, activePlayer.cash - calc.cashAfterDefense);
      const summary = `${activePlayer.name} ${itemDef.name} kullandı: ${expense.baseAmount} PP → -${actualPaid} PP masraf.`;
      const isCardExpense =
        expense.source === 'CARD' && state.pendingCard !== null;
      const nextDecks = isCardExpense
        ? discardResolvedCard(
            state.decks,
            state.pendingCard!.deckType,
            state.pendingCard!.cardId,
          )
        : state.decks;

      const nextState: GameState = {
        ...state,
        phase: 'SHOPPING',
        pendingExpense: null,
        pendingCard: isCardExpense ? null : state.pendingCard,
        decks: nextDecks,
        lastTileOutcome: {
          tileIndex: expense.tileIndex,
          tileName: expense.tileName,
          tileType: isCardExpense ? state.pendingCard!.deckType : 'EXPENSE',
          cashDelta: -actualPaid,
          reputationDelta: 0,
          startPassBonusAwarded: expense.startPassBonusAwarded,
          summary,
          isPhase2Placeholder: false,
        },
        players: {
          ...state.players,
          [state.activePlayerId]: {
            ...activePlayer,
            cash: calc.cashAfterDefense,
            inventory: nextInventory,
          },
        },
        turnFlags: {
          ...state.turnFlags,
          defenseItemUsedThisTurn: true,
          ...(isCardExpense ? { cardResolved: true } : {}),
        },
        history: appendHistory(state.history, {
          round: state.round,
          turnNumber: state.turnFlags.turnNumber,
          actorId: state.activePlayerId,
          message: summary,
        }),
      };

      return {
        ok: true,
        state: ensureShopOffersForTurn(nextState, rng),
      };
    }

    case 'SUBMIT_CHOICE': {
      if (state.phase !== 'AWAITING_CHOICE' || state.pendingChoice === null) {
        return fail('INVALID_PHASE', 'Bekleyen bir seçim yok.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait seçim reddedildi.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const isNightMarket = state.pendingChoice.type === 'EVENT_CHOICE';
      const eventBonus = isNightMarket
        ? computeBusinessPassives(
            activePlayer.business,
            activePlayer.turnsCompleted + 1,
          ).specialEventCashBonus
        : 0;
      const cashGainAmount = isNightMarket ? 8 : ECONOMY_CONFIG.restTileCashOption;
      const repGainAmount = isNightMarket ? 1 : ECONOMY_CONFIG.restTileReputationOption;
      const labelPrefix = isNightMarket ? 'Gece Pazarı' : 'Mola seçimi';
      let nextPlayer = activePlayer;
      let summary = '';
      let cashDelta = 0;
      let reputationDelta = 0;

      if (action.optionId === 'cash') {
        const result = applyCashDelta(activePlayer.cash, cashGainAmount + eventBonus);
        cashDelta = result.appliedDelta;
        nextPlayer = { ...activePlayer, cash: result.nextCash };
        const standNote = eventBonus > 0 ? ` (Festival Standı +${eventBonus} PP dahil)` : '';
        summary = `${labelPrefix}: +${cashDelta} PP alındı${standNote}.`;
      } else if (action.optionId === 'reputation') {
        const repResult = applyReputationDelta(activePlayer.reputation, repGainAmount);
        const cashResult =
          eventBonus > 0
            ? applyCashDelta(activePlayer.cash, eventBonus)
            : { nextCash: activePlayer.cash, appliedDelta: 0 };
        reputationDelta = repResult.appliedDelta;
        cashDelta = cashResult.appliedDelta;
        nextPlayer = {
          ...activePlayer,
          cash: cashResult.nextCash,
          reputation: repResult.nextReputation,
        };
        const standNote = cashDelta > 0 ? ` ve Festival Standı +${cashDelta} PP` : '';
        summary = `${labelPrefix}: +${reputationDelta} İtibar${standNote} kazanıldı.`;
      } else {
        return fail('INVALID_CHOICE', 'Geçersiz seçim seçeneği.');
      }

      const nextState: GameState = {
        ...state,
        phase: 'SHOPPING',
        pendingChoice: null,
        lastTileOutcome: state.lastTileOutcome
          ? {
              ...state.lastTileOutcome,
              cashDelta,
              reputationDelta,
              summary,
            }
          : null,
        players: {
          ...state.players,
          [state.activePlayerId]: nextPlayer,
        },
        history: appendHistory(state.history, {
          round: state.round,
          turnNumber: state.turnFlags.turnNumber,
          actorId: state.activePlayerId,
          message: `${activePlayer.name}: ${summary}`,
        }),
      };

      return {
        ok: true,
        state: ensureShopOffersForTurn(nextState, rng),
      };
    }

    case 'USE_BUSINESS_ABILITY': {
      if (!action.gameId || action.gameId !== state.gameId) {
        return fail('STALE_ACTION', 'Eşleşmeyen veya eksik oyun kimliği.');
      }
      if (state.phase !== 'SHOPPING') {
        return fail(
          'INVALID_PHASE',
          'İşletme yeteneği yalnızca SHOPPING fazında kullanılabilir.',
        );
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait yetenek işlemi reddedildi.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const abilityDef = getPlayerBusinessAbility(activePlayer);
      if (abilityDef.effectType !== 'GAIN_RESOURCES') {
        return fail(
          'ABILITY_UNAVAILABLE',
          `${abilityDef.name} doğrudan kullanılamaz; ilgili mağazada indirim olarak seçilir.`,
        );
      }
      if (activePlayer.business.signatureAbility.abilityUsed) {
        return fail(
          'ABILITY_ALREADY_USED',
          'Bu işletme yeteneği bu maçta zaten kullanıldı.',
        );
      }

      const usability = evaluateResourceAbilityUsability(state, action.actorId);
      if (!usability.usable) {
        return fail(
          'ABILITY_UNAVAILABLE',
          usability.reason ?? 'İşletme yeteneği şu anda kullanılamaz.',
        );
      }

      const params = abilityDef.effectParams as { cash: number; reputation: number };
      const cashRes = applyCashDelta(activePlayer.cash, params.cash);
      const repRes = applyReputationDelta(activePlayer.reputation, params.reputation);

      const effectParts: string[] = [];
      if (cashRes.appliedDelta > 0) effectParts.push(`+${cashRes.appliedDelta} PP`);
      if (repRes.appliedDelta > 0) effectParts.push(`+${repRes.appliedDelta} İtibar`);
      const effectText = effectParts.join(' ve ');
      const personalTurn = activePlayer.turnsCompleted + 1;

      return {
        ok: true,
        state: {
          ...state,
          players: {
            ...state.players,
            [state.activePlayerId]: {
              ...activePlayer,
              cash: cashRes.nextCash,
              reputation: repRes.nextReputation,
              business: {
                ...activePlayer.business,
                signatureAbility: {
                  abilityUsed: true,
                  usedAtTurnNumber: state.turnFlags.turnNumber,
                  usedAtPersonalTurn: personalTurn,
                  appliedEffectSummary: effectText,
                },
              },
            },
          },
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${activePlayer.name} ${abilityDef.name} yeteneğini kullandı: ${effectText}.`,
          }),
        },
      };
    }

    case 'BUY_SHOP_ITEM': {
      if (action.gameId && action.gameId !== state.gameId) {
        return fail('STALE_ACTION', 'Eşleşmeyen oyun kimliği.');
      }
      if (state.phase !== 'SHOPPING') {
        return fail('INVALID_PHASE', 'Mağaza alışverişi yalnızca SHOPPING fazında yapılabilir.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait satın alma reddedildi.');
      }
      if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
        return fail('QUOTA_EXHAUSTED', 'Bu tur satın alma hakkınızı zaten kullandınız.');
      }

      const offerIndex = state.shop.offers.findIndex(
        (o) => o.offerId === action.offerId,
      );
      if (offerIndex === -1) {
        return fail('INVALID_OFFER', 'Geçersiz mağaza teklifi.');
      }
      const offer = state.shop.offers[offerIndex]!;
      if (offer.purchased) {
        return fail('INVALID_OFFER', 'Bu teklif zaten satın alındı.');
      }

      const itemDef = ITEMS_BY_ID[offer.itemId];
      if (!itemDef || itemDef.availability !== 'ACTIVE') {
        return fail('INVALID_OFFER', 'Bu eşya şu anda satışta değil.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const couponId = action.couponInstanceId ?? null;
      let couponSlotIndex = -1;

      if (couponId !== null) {
        if (state.turnFlags.optionalItemUsedThisTurn) {
          return fail(
            'ITEM_UNUSABLE',
            'Bu tur isteğe bağlı eşya hakkınızı kullandığınız için Pazar Kuponu uygulanamaz.',
          );
        }
        couponSlotIndex = activePlayer.inventory.findIndex(
          (s) => s !== null && s.instanceId === couponId,
        );
        if (couponSlotIndex === -1) {
          return fail('ITEM_NOT_FOUND', 'Seçilen Pazar Kuponu envanterde bulunamadı.');
        }
        const couponInstance = activePlayer.inventory[couponSlotIndex]!;
        if (couponInstance.itemId !== 'pazar-kuponu') {
          return fail('INVALID_TARGET', 'Seçilen eşya Pazar Kuponu değil.');
        }
        if (
          couponInstance.acquiredSource === 'SHOP' &&
          couponInstance.acquiredAtTurnNumber === state.turnFlags.turnNumber
        ) {
          return fail(
            'ITEM_UNUSABLE',
            'Yeni satın alınan Pazar Kuponu bir sonraki turda kullanılabilir.',
          );
        }
      }

      const useAbility = Boolean(action.useBusinessAbility);
      const abilityDef = getPlayerBusinessAbility(activePlayer);
      if (useAbility) {
        if (abilityDef.effectType !== 'SHOP_ITEM_DISCOUNT') {
          return fail(
            'ABILITY_UNAVAILABLE',
            'Seçili işletmenin eşya mağazası indirim yeteneği bulunmuyor.',
          );
        }
        if (!canUseDiscountAbilityForStore(activePlayer, 'SHOP')) {
          return fail(
            'ABILITY_ALREADY_USED',
            'İşletme indirim yeteneğiniz bu maçta zaten kullanıldı.',
          );
        }
      }

      const shopPassives = computeBusinessPassives(
        activePlayer.business,
        activePlayer.turnsCompleted + 1,
      );
      const priceInfo = calculateShopItemPrice(
        itemDef.price,
        state.turnModifiers.marketItemDiscount,
        couponId !== null,
        state.turnModifiers.cardItemDiscount,
        shopPassives.shopItemDiscount,
        useAbility,
      );

      if (useAbility && !priceInfo.abilityProvidesExtraBenefit) {
        return fail(
          'ABILITY_NO_BENEFIT',
          `${abilityDef.name} yeteneği bu üründe ek indirim sağlamadığı için tüketilemez.`,
        );
      }

      if (couponId !== null && !priceInfo.couponProvidesExtraBenefit) {
        return fail(
          'COUPON_NO_BENEFIT',
          'Pazar Kuponu bu üründe ek indirim sağlamadığı için kullanılamaz.',
        );
      }

      if (activePlayer.cash < priceInfo.finalPrice) {
        return fail(
          'INSUFFICIENT_FUNDS',
          `Yetersiz bakiye (${priceInfo.finalPrice} PP gerekiyor).`,
        );
      }

      // Determine target inventory slot after factoring in optional coupon consumption
      const nextInventory = [...activePlayer.inventory];
      if (couponSlotIndex !== -1) {
        if (action.replaceInstanceId && action.replaceInstanceId === couponId) {
          return fail(
            'INVALID_TARGET',
            'Tüketilen Pazar Kuponu aynı anda değiştirme hedefi olamaz.',
          );
        }
        nextInventory[couponSlotIndex] = null;
      }

      const freeSlotIndex = nextInventory.findIndex((s) => s === null);
      let targetSlotIndex = freeSlotIndex;

      if (targetSlotIndex === -1) {
        if (!action.replaceInstanceId) {
          return fail(
            'INVENTORY_FULL',
            'Envanter dolu. Değiştirilecek bir eşya seçilmelidir.',
          );
        }
        const replaceIdx = nextInventory.findIndex(
          (s) => s !== null && s.instanceId === action.replaceInstanceId,
        );
        if (replaceIdx === -1) {
          return fail(
            'INVALID_TARGET',
            'Değiştirilecek eşya envanterde bulunamadı.',
          );
        }
        targetSlotIndex = replaceIdx;
      } else if (action.replaceInstanceId) {
        const replaceIdx = nextInventory.findIndex(
          (s) => s !== null && s.instanceId === action.replaceInstanceId,
        );
        if (replaceIdx === -1) {
          return fail(
            'INVALID_TARGET',
            'Değiştirilecek eşya envanterde bulunamadı.',
          );
        }
        targetSlotIndex = replaceIdx;
      }

      const nextSeq = state.nextInstanceSeq + 1;
      nextInventory[targetSlotIndex] = {
        instanceId: `${state.activePlayerId}-shop-${nextSeq}`,
        itemId: offer.itemId,
        acquiredAtRound: state.round,
        acquiredAtTurnNumber: state.turnFlags.turnNumber,
        acquiredSource: 'SHOP',
      };

      const nextOffers = state.shop.offers.map((o, idx) =>
        idx === offerIndex
          ? { ...o, purchased: true, paidPrice: priceInfo.finalPrice }
          : o,
      );

      const couponNote = couponId !== null ? ' (Pazar Kuponu kullanıldı)' : '';
      const abilityNote = useAbility
        ? ` (${abilityDef.name} -${priceInfo.abilityDiscount} PP)`
        : '';
      const nextSignatureAbility = useAbility
        ? {
            abilityUsed: true,
            usedAtTurnNumber: state.turnFlags.turnNumber,
            usedAtPersonalTurn: activePlayer.turnsCompleted + 1,
            appliedEffectSummary: `Eşya alışverişinde -${priceInfo.abilityDiscount} PP`,
          }
        : activePlayer.business.signatureAbility;

      let nextHistory = appendHistory(state.history, {
        round: state.round,
        turnNumber: state.turnFlags.turnNumber,
        actorId: state.activePlayerId,
        message: `${itemDef.name} satın alındı: -${priceInfo.finalPrice} PP${abilityNote}${couponNote}.`,
        visibility: 'PRIVATE',
        privateOwnerId: state.activePlayerId,
      });
      if (useAbility) {
        nextHistory = appendHistory(nextHistory, {
          round: state.round,
          turnNumber: state.turnFlags.turnNumber,
          actorId: state.activePlayerId,
          message: `${activePlayer.name} ${abilityDef.name} ile eşya alışverişinde ${priceInfo.abilityDiscount} PP tasarruf etti.`,
          visibility: 'PUBLIC',
        });
      }

      return {
        ok: true,
        state: {
          ...state,
          nextInstanceSeq: nextSeq,
          players: {
            ...state.players,
            [state.activePlayerId]: {
              ...activePlayer,
              cash: activePlayer.cash - priceInfo.finalPrice,
              inventory: nextInventory,
              business: {
                ...activePlayer.business,
                signatureAbility: nextSignatureAbility,
              },
            },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn:
              couponId !== null ? true : state.turnFlags.optionalItemUsedThisTurn,
          },
          shop: {
            ...state.shop,
            offers: nextOffers,
            purchasesUsedThisTurn: state.shop.purchasesUsedThisTurn + 1,
          },
          history: nextHistory,
        },
      };
    }

    case 'BUY_UPGRADE': {
      if (action.gameId && action.gameId !== state.gameId) {
        return fail('STALE_ACTION', 'Eşleşmeyen oyun kimliği.');
      }
      if (state.phase !== 'SHOPPING') {
        return fail(
          'INVALID_PHASE',
          'İşletme geliştirmesi yalnızca SHOPPING fazında satın alınabilir.',
        );
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait geliştirme satın alımı reddedildi.');
      }
      if (state.shop.purchasesUsedThisTurn >= state.shop.maxPurchasesPerTurn) {
        return fail(
          'QUOTA_EXHAUSTED',
          'Bu tur ortak satın alma hakkınızı (eşya veya geliştirme) zaten kullandınız.',
        );
      }
      if (state.shop.upgradeOffersOwnerId !== state.activePlayerId) {
        return fail('INVALID_OFFER', 'Bu geliştirme teklifleri aktif oyuncuya ait değil.');
      }

      const offerIndex = state.shop.upgradeOffers.findIndex(
        (o) => o.offerId === action.offerId,
      );
      if (offerIndex === -1) {
        return fail('INVALID_OFFER', 'Geçersiz geliştirme teklifi.');
      }
      const offer = state.shop.upgradeOffers[offerIndex]!;
      if (offer.purchased) {
        return fail('INVALID_OFFER', 'Bu geliştirme teklifi zaten satın alındı.');
      }

      const upgradeDef = UPGRADES_BY_ID[offer.upgradeId];
      if (!upgradeDef) {
        return fail('INVALID_OFFER', 'Bilinmeyen geliştirme kataloğu.');
      }

      const activePlayer = state.players[state.activePlayerId];
      const alreadyOwned = activePlayer.business.purchasedUpgrades.some(
        (record) => record.upgradeId === upgradeDef.id,
      );
      if (alreadyOwned) {
        return fail('UPGRADE_ALREADY_OWNED', 'Bu işletme geliştirmesine zaten sahipsiniz.');
      }

      const couponId = action.discountCouponInstanceId ?? null;
      const polishId = action.polishItemInstanceId ?? null;
      if (couponId !== null && polishId !== null) {
        return fail(
          'CONFLICTING_ITEMS',
          'İndirim Kuponu ve Vitrin Cilası aynı satın alımda birlikte kullanılamaz.',
        );
      }

      const usedItemId = couponId ?? polishId;
      let usedSlotIndex = -1;
      if (usedItemId !== null) {
        if (state.turnFlags.optionalItemUsedThisTurn) {
          return fail(
            'ITEM_UNUSABLE',
            'Bu tur isteğe bağlı eşya kullanım hakkınızı zaten kullandınız.',
          );
        }
        usedSlotIndex = activePlayer.inventory.findIndex(
          (slot) => slot !== null && slot.instanceId === usedItemId,
        );
        if (usedSlotIndex === -1) {
          return fail('ITEM_NOT_FOUND', 'Seçilen eşya envanterinizde bulunamadı.');
        }
        const itemInstance = activePlayer.inventory[usedSlotIndex]!;
        const expectedItemType = couponId !== null ? 'indirim-kuponu' : 'vitrin-cilasi';
        if (itemInstance.itemId !== expectedItemType) {
          return fail('INVALID_TARGET', 'Seçilen envanter eşyası beklenen türde değil.');
        }
        if (
          itemInstance.acquiredSource === 'SHOP' &&
          itemInstance.acquiredAtTurnNumber === state.turnFlags.turnNumber
        ) {
          return fail(
            'ITEM_UNUSABLE',
            'Yeni satın alınan eşya en erken bir sonraki kişisel turunuzda kullanılabilir.',
          );
        }
      }

      const useAbility = Boolean(action.useBusinessAbility);
      const abilityDef = getPlayerBusinessAbility(activePlayer);
      if (useAbility) {
        if (abilityDef.effectType !== 'UPGRADE_DISCOUNT') {
          return fail(
            'ABILITY_UNAVAILABLE',
            'Seçili işletmenin geliştirme indirimi yeteneği bulunmuyor.',
          );
        }
        if (!canUseDiscountAbilityForStore(activePlayer, 'UPGRADE')) {
          return fail(
            'ABILITY_ALREADY_USED',
            'İşletme indirim yeteneğiniz bu maçta zaten kullanıldı.',
          );
        }
      }

      const priceInfo = calculateUpgradePrice(
        upgradeDef.basePrice,
        state.turnModifiers.investmentUpgradeDiscount,
        state.turnModifiers.upgradeDiscount,
        couponId !== null,
        useAbility,
      );

      if (useAbility && !priceInfo.abilityProvidesExtraBenefit) {
        return fail(
          'ABILITY_NO_BENEFIT',
          `${abilityDef.name} yeteneği bu geliştirmede ek indirim sağlamadığı için tüketilemez.`,
        );
      }

      if (couponId !== null && !priceInfo.couponProvidesExtraBenefit) {
        return fail(
          'COUPON_NO_BENEFIT',
          'İndirim Kuponu bu geliştirmede ek indirim sağlamadığı için kullanılamaz.',
        );
      }

      if (activePlayer.cash < priceInfo.finalPrice) {
        return fail(
          'INSUFFICIENT_FUNDS',
          `Yetersiz bakiye (${priceInfo.finalPrice} PP gerekiyor).`,
        );
      }

      const nextInventory = [...activePlayer.inventory];
      if (usedSlotIndex !== -1) {
        nextInventory[usedSlotIndex] = null;
      }

      const currentPersonalTurn = activePlayer.turnsCompleted + 1;
      const newRecord: PurchasedUpgradeRecord = {
        upgradeId: upgradeDef.id,
        paidPrice: priceInfo.finalPrice,
        acquiredTurnNumber: state.turnFlags.turnNumber,
        acquiredPersonalTurn: currentPersonalTurn,
        lastTriggeredPersonalTurn: currentPersonalTurn,
      };
      const updatedBusinessBase = syncBusinessFromUpgrades(activePlayer.business, [
        ...activePlayer.business.purchasedUpgrades,
        newRecord,
      ]);
      const updatedBusiness = useAbility
        ? {
            ...updatedBusinessBase,
            signatureAbility: {
              abilityUsed: true,
              usedAtTurnNumber: state.turnFlags.turnNumber,
              usedAtPersonalTurn: currentPersonalTurn,
              appliedEffectSummary: `Geliştirmede -${priceInfo.abilityDiscount} PP`,
            },
          }
        : updatedBusinessBase;

      const instantRep = upgradeDef.instantEffects.reduce(
        (sum, effect) => (effect.type === 'GAIN_REPUTATION' ? sum + effect.amount : sum),
        0,
      );
      const totalRepGain = instantRep + (polishId !== null ? 1 : 0);
      const repResult = applyReputationDelta(activePlayer.reputation, totalRepGain);

      const nextUpgradeOffers = state.shop.upgradeOffers.map((item, idx) =>
        idx === offerIndex
          ? { ...item, purchased: true, paidPrice: priceInfo.finalPrice }
          : item,
      );

      const notes: string[] = [];
      if (useAbility) {
        notes.push(`${abilityDef.name} -${priceInfo.abilityDiscount} PP`);
      }
      if (totalRepGain > 0) {
        notes.push(`+${totalRepGain} İtibar`);
      }
      if (updatedBusiness.level > activePlayer.business.level) {
        notes.push(`Seviye ${updatedBusiness.level}`);
      }
      const noteText = notes.length > 0 ? ` (${notes.join(', ')})` : '';

      return {
        ok: true,
        state: {
          ...state,
          players: {
            ...state.players,
            [state.activePlayerId]: {
              ...activePlayer,
              cash: activePlayer.cash - priceInfo.finalPrice,
              reputation: repResult.nextReputation,
              inventory: nextInventory,
              business: updatedBusiness,
            },
          },
          turnFlags: {
            ...state.turnFlags,
            optionalItemUsedThisTurn:
              usedItemId !== null ? true : state.turnFlags.optionalItemUsedThisTurn,
          },
          shop: {
            ...state.shop,
            upgradeOffers: nextUpgradeOffers,
            purchasesUsedThisTurn: state.shop.purchasesUsedThisTurn + 1,
          },
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: state.activePlayerId,
            message: `${activePlayer.name} "${upgradeDef.name}" geliştirmesini satın aldı: -${priceInfo.finalPrice} PP${noteText}.`,
          }),
        },
      };
    }

    case 'REQUEST_ENDLESS_FINISH': {
      if (state.mode !== 'endless') {
        return fail('INVALID_MODE', 'Bitirme talebi yalnızca Sonsuz Çarşı modunda kullanılabilir.');
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Bu talebi yalnızca sıradaki oyuncu başlatabilir.');
      }
      if (state.phase !== 'PRE_ROLL' && state.phase !== 'SHOPPING') {
        return fail(
          'INVALID_PHASE',
          'Devam eden zar, hareket veya zorunlu seçim varken oyun sonlandırılamaz.',
        );
      }
      if (state.endlessFinishRequestedBy !== null) {
        return fail('ALREADY_APPLIED', 'Oyun bitirme talebi zaten alındı.');
      }

      const requesterName = state.players[action.actorId].name;

      return {
        ok: true,
        state: {
          ...state,
          endlessFinishRequestedBy: action.actorId,
          history: appendHistory(state.history, {
            round: state.round,
            turnNumber: state.turnFlags.turnNumber,
            actorId: action.actorId,
            message: `${requesterName} oyunu bitirmek istedi. Raund eşit tur sayısıyla tamamlanacak.`,
          }),
        },
      };
    }

    case 'END_TURN': {
      if (state.phase !== 'SHOPPING') {
        return fail(
          'INVALID_PHASE',
          'Kare etkisi veya zorunlu seçimler çözülmeden tur bitirilemez.',
        );
      }
      if (action.actorId !== state.activePlayerId) {
        return fail('UNAUTHORIZED_PLAYER', 'Sıra diğer oyuncuda.');
      }
      if (action.turnNumber !== state.turnFlags.turnNumber) {
        return fail('STALE_TURN', 'Geçmiş tura ait tur bitirme reddedildi.');
      }

      const currentPlayer = state.players[state.activePlayerId];
      const updatedPlayers = {
        ...state.players,
        [state.activePlayerId]: {
          ...currentPlayer,
          turnsCompleted: currentPlayer.turnsCompleted + 1,
        },
      };

      const clearedTurnFields = {
        activeActionId: null,
        lastDiceRoll: null,
        pendingCard: null,
        pendingChoice: null,
        pendingExpense: null,
        turnModifiers: createEmptyTurnModifiers(),
        diceState: createEmptyDiceState(),
        turnFlags: {
          ...state.turnFlags,
          legacyTurnCompatMode: false,
        },
        shop: {
          generatedForTurn: -1,
          offers: [],
          upgradeOffers: [],
          upgradeOffersInitialized: false,
          upgradeOffersOwnerId: null,
          purchasesUsedThisTurn: 0,
          maxPurchasesPerTurn: ECONOMY_CONFIG.maxPurchasesPerTurn,
        },
      };

      if (state.turnIndexInRound === 0) {
        const nextPlayerId = getOtherPlayerId(state.activePlayerId);
        return {
          ok: true,
          state: {
            ...state,
            ...clearedTurnFields,
            phase: 'TURN_HANDOVER',
            turnIndexInRound: 1,
            activePlayerId: nextPlayerId,
            players: updatedPlayers,
            history: appendHistory(state.history, {
              round: state.round,
              turnNumber: state.turnFlags.turnNumber,
              actorId: state.activePlayerId,
              message: `${currentPlayer.name} turunu tamamladı. Sıra ${updatedPlayers[nextPlayerId].name} oyuncusunda.`,
            }),
          },
        };
      }

      const reachedRoundLimit =
        state.maxRounds !== null && state.round >= state.maxRounds;
      const reachedEndlessFinish =
        state.mode === 'endless' && state.endlessFinishRequestedBy !== null;

      if (reachedRoundLimit || reachedEndlessFinish) {
        const monesScore = calculatePlayerScore(updatedPlayers.mones);
        const prilScore = calculatePlayerScore(updatedPlayers.pril);
        const winnerId: PlayerId | 'DRAW' =
          monesScore === prilScore
            ? 'DRAW'
            : monesScore > prilScore
              ? 'mones'
              : 'pril';

        return {
          ok: true,
          state: {
            ...state,
            ...clearedTurnFields,
            phase: 'GAME_OVER',
            players: updatedPlayers,
            winnerId,
            history: appendHistory(state.history, {
              round: state.round,
              turnNumber: state.turnFlags.turnNumber,
              actorId: null,
              message:
                winnerId === 'DRAW'
                  ? `Oyun ${state.round}. raund sonunda berabere tamamlandı!`
                  : `Oyun ${state.round}. raund sonunda tamamlandı. Kazanan: ${updatedPlayers[winnerId].name}!`,
            }),
          },
        };
      }

      const firstPlayerId = state.firstPlayerId ?? 'mones';
      const nextRound = state.round + 1;
      const supportOutcome = evaluateRoundStartSupport(
        updatedPlayers,
        nextRound,
        state.roundSupport,
      );
      let nextHistory = appendHistory(state.history, {
        round: state.round,
        turnNumber: state.turnFlags.turnNumber,
        actorId: state.activePlayerId,
        message: `${state.round}. raund tamamlandı. ${nextRound}. raund başlıyor.`,
      });
      if (supportOutcome.historyMessage) {
        nextHistory = appendHistory(nextHistory, {
          round: nextRound,
          turnNumber: state.turnFlags.turnNumber,
          actorId: supportOutcome.nextSupport.supportedPlayerId,
          message: supportOutcome.historyMessage,
        });
      }

      return {
        ok: true,
        state: {
          ...state,
          ...clearedTurnFields,
          phase: 'TURN_HANDOVER',
          round: nextRound,
          turnIndexInRound: 0,
          activePlayerId: firstPlayerId,
          players: supportOutcome.players,
          roundSupport: supportOutcome.nextSupport,
          history: nextHistory,
        },
      };
    }
  }
}
