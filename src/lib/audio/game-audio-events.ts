import type { SfxId } from '@/game-data/audio-assets';
import { getTileDefinition } from '@/game-data/board-tiles';
import { ALL_CARDS_BY_ID } from '@/game-data/reward-cards';
import type { AudioPriority } from '@/types/audio';
import type {
  EngineErrorCode,
  EngineResult,
  GameAction,
  GameState,
} from '@/types';

export interface PlannedSfxCue {
  id: SfxId;
  priority: AudioPriority;
  cooldownMs?: number;
  maxDelayMs?: number;
  /** Session-scoped key preventing duplicate playback from Strict Mode or stale retries. */
  dedupeKey?: string;
}

export interface GameAudioEventPlan {
  cues: PlannedSfxCue[];
  /** Cancels pending/in-flight SFX before playing new cues (e.g., on turn handover or game over). */
  cancelPendingSfx: boolean;
}

const EMPTY_PLAN: GameAudioEventPlan = { cues: [], cancelPendingSfx: false };

/**
 * Only genuine, user-facing action rejections may emit ui-error.
 * Internal/stale/duplicate rejections (STALE_ACTION, STALE_TURN, ALREADY_APPLIED,
 * INVALID_PHASE, UNAUTHORIZED_PLAYER, INVENTORY_FULL) remain silent to prevent Strict Mode noise
 * and private inventory state leakage.
 */
const USER_VISIBLE_ERROR_CODES = new Set<EngineErrorCode>([
  'INSUFFICIENT_FUNDS',
  'QUOTA_EXHAUSTED',
  'ITEM_UNUSABLE',
  'ITEM_NOT_FOUND',
  'ABILITY_UNAVAILABLE',
  'ABILITY_ALREADY_USED',
  'ABILITY_NO_BENEFIT',
  'COUPON_NO_BENEFIT',
  'CONFLICTING_ITEMS',
  'UPGRADE_ALREADY_OWNED',
  'INVALID_CHOICE',
  'INVALID_OFFER',
  'INVALID_TARGET',
  'INVALID_MODE',
]);

const SYSTEM_AUTOMATED_ACTIONS = new Set<GameAction['type']>([
  'APPLY_TURN_START',
  'COMPLETE_STARTING_ROLL_ANIMATION',
  'COMPLETE_ROLL_ANIMATION',
  'BEGIN_MOVEMENT',
  'COMPLETE_MOVEMENT',
]);

function singleCue(
  cue: PlannedSfxCue,
  cancelPendingSfx = false,
): GameAudioEventPlan {
  return { cues: [cue], cancelPendingSfx };
}

function classifyCardResolutionCue(
  prev: GameState,
  next: GameState,
  resolutionId: string,
): PlannedSfxCue {
  const dedupeKey = `${prev.gameId}:card-resolve:${resolutionId}`;
  const prevCard = prev.pendingCard;
  if (!prevCard) {
    return { id: 'ui-confirm', priority: 'low', dedupeKey };
  }

  const card = ALL_CARDS_BY_ID[prevCard.cardId];

  // Privacy guard: secret-item cards and full-inventory reward branches MUST sound identical
  // regardless of whether the player had an open inventory slot or hit 4/4 full inventory.
  if (
    !card ||
    card.hidesSecretItemInPublicLog ||
    next.phase === 'AWAITING_REWARD_INVENTORY'
  ) {
    return { id: 'ui-confirm', priority: 'low', dedupeKey };
  }

  // Privacy guard: card expense plays card-negative identically whether the player holds
  // a defense item (AWAITING_EXPENSE_RESPONSE) or pays immediately (SHOPPING).
  if (next.phase === 'AWAITING_EXPENSE_RESPONSE') {
    return { id: 'card-negative', priority: 'normal', dedupeKey };
  }

  const prevActive = prev.players[prevCard.actorId];
  const nextActive = next.players[prevCard.actorId];
  const cashDelta = nextActive.cash - prevActive.cash;
  const repDelta = nextActive.reputation - prevActive.reputation;

  if (cashDelta < 0 || repDelta < 0 || card.category === 'NEGATIVE') {
    return { id: 'card-negative', priority: 'normal', dedupeKey };
  }

  const discountAdded =
    next.turnModifiers.cardItemDiscount > prev.turnModifiers.cardItemDiscount ||
    next.turnModifiers.upgradeDiscount > prev.turnModifiers.upgradeDiscount;

  if (
    cashDelta > 0 ||
    repDelta > 0 ||
    discountAdded ||
    card.category === 'POSITIVE' ||
    card.category === 'REWARD' ||
    card.category === 'SHARED'
  ) {
    return { id: 'card-positive', priority: 'normal', dedupeKey };
  }

  return { id: 'ui-confirm', priority: 'low', dedupeKey };
}

/**
 * Pure TypeScript event mapper from committed game actions to audio cues.
 * Never mutates state, never calls browser APIs, and never consumes game RNG.
 */
export function planGameAudioForAction(
  prev: GameState,
  action: GameAction,
  result: EngineResult,
): GameAudioEventPlan {
  if (!result.ok) {
    if (
      SYSTEM_AUTOMATED_ACTIONS.has(action.type) ||
      !USER_VISIBLE_ERROR_CODES.has(result.errorCode)
    ) {
      return EMPTY_PLAN;
    }
    return singleCue({
      id: 'ui-error',
      priority: 'normal',
      cooldownMs: 300,
    });
  }

  const next = result.state;
  const gameId = next.gameId;

  switch (action.type) {
    case 'ROLL_STARTING_DICE':
      return singleCue({
        id: 'dice-roll',
        priority: 'normal',
        dedupeKey: `${gameId}:start-roll:${next.startingRoll.attempt}:${action.actorId}`,
      });

    case 'COMPLETE_STARTING_ROLL_ANIMATION':
      return singleCue({
        id: 'dice-land',
        priority: 'normal',
        dedupeKey: `${gameId}:start-land:${prev.startingRoll.attempt}:${action.actorId}:${action.actionId}`,
      });

    case 'RETRY_STARTING_ROLL':
      return singleCue({
        id: 'ui-click',
        priority: 'low',
        cooldownMs: 120,
        dedupeKey: `${gameId}:start-retry:${next.startingRoll.attempt}`,
      });

    case 'CONFIRM_STARTING_WINNER':
      return singleCue(
        {
          id: 'game-start',
          priority: 'high',
          dedupeKey: `${gameId}:game-start`,
        },
        true,
      );

    case 'ACCEPT_HANDOVER':
      return singleCue({
        id: 'ui-confirm',
        priority: 'low',
        cooldownMs: 180,
        dedupeKey: `${gameId}:accept-handover:${next.turnFlags.turnNumber}`,
      });

    case 'APPLY_TURN_START':
      // Automatic turn-start income (+3 PP) stays silent to avoid overlap with ACCEPT_HANDOVER
      // and per-turn audio fatigue.
      return EMPTY_PLAN;

    case 'ROLL_DICE':
      return singleCue({
        id: 'dice-roll',
        priority: 'normal',
        dedupeKey: `${gameId}:roll:${action.turnNumber}`,
      });

    case 'COMPLETE_ROLL_ANIMATION':
      return singleCue({
        id: 'dice-land',
        priority: 'normal',
        dedupeKey: `${gameId}:roll-land:${action.turnNumber}:${action.actionId}`,
      });

    case 'CHOOSE_DOUBLE_DICE':
      return singleCue({
        id: 'ui-select',
        priority: 'low',
        cooldownMs: 120,
        dedupeKey: `${gameId}:double-dice:${action.turnNumber}:${action.chosenIndex}`,
      });

    case 'BEGIN_MOVEMENT':
      // Visual pawn steps and arrival handle movement feedback.
      return EMPTY_PLAN;

    case 'COMPLETE_MOVEMENT': {
      const dedupeKey = `${gameId}:move-complete:${action.turnNumber}:${action.actionId}`;
      const landedIndex = next.lastLandedTileIndex ?? prev.pendingMovement?.toPosition ?? null;
      const landedTile = landedIndex !== null ? getTileDefinition(landedIndex) : null;

      // 1. Special event tiles (highest priority short motif over m02)
      if (!prev.turnFlags.legacyTurnCompatMode && landedIndex === 9) {
        return singleCue({ id: 'flower-festival', priority: 'high', dedupeKey });
      }
      if (!prev.turnFlags.legacyTurnCompatMode && landedIndex === 23) {
        return singleCue({ id: 'night-market', priority: 'high', dedupeKey });
      }

      // 2. Card draw (always neutral face-down cue for both Chance and Reward)
      if (next.phase === 'CARD_REVEAL' && next.pendingCard !== null) {
        return singleCue({
          id: 'card-draw',
          priority: 'normal',
          dedupeKey: `${gameId}:card-draw:${next.pendingCard.resolutionId}`,
        });
      }

      // 3. Start tile pass/land bonus
      if ((next.lastTileOutcome?.startPassBonusAwarded ?? 0) > 0) {
        return singleCue({ id: 'start-tile-pass', priority: 'normal', dedupeKey });
      }

      // 4. Privacy guard for EXPENSE tiles: play coin-spend identically whether the player
      // holds a usable defense item (AWAITING_EXPENSE_RESPONSE) or pays immediately (RESOLVING_TILE).
      if (landedTile?.type === 'EXPENSE' || next.phase === 'AWAITING_EXPENSE_RESPONSE') {
        return singleCue({ id: 'coin-spend', priority: 'normal', dedupeKey });
      }

      // 5. Public tile gains/losses
      const repDelta = next.lastTileOutcome?.reputationDelta ?? 0;
      const cashDelta = next.lastTileOutcome?.cashDelta ?? 0;
      if (repDelta > 0) {
        return singleCue({ id: 'reputation-gain', priority: 'normal', dedupeKey });
      }
      if (cashDelta > 0) {
        return singleCue({ id: 'coin-gain', priority: 'normal', dedupeKey });
      }
      if (cashDelta < 0) {
        return singleCue({ id: 'coin-spend', priority: 'normal', dedupeKey });
      }

      // 6. Neutral/Rest/Market/Investment arrival
      return singleCue({ id: 'token-arrive', priority: 'normal', dedupeKey });
    }

    case 'CONFIRM_TILE_OUTCOME':
      return singleCue({
        id: 'ui-confirm',
        priority: 'low',
        cooldownMs: 180,
        dedupeKey: `${gameId}:confirm-tile:${action.turnNumber}`,
      });

    case 'REVEAL_CARD':
      // Always neutral card-reveal regardless of card polarity or secrecy.
      return singleCue({
        id: 'card-reveal',
        priority: 'normal',
        dedupeKey: `${gameId}:card-reveal:${action.resolutionId}`,
      });

    case 'CONFIRM_CARD':
    case 'SUBMIT_CARD_CHOICE':
      return singleCue(classifyCardResolutionCue(prev, next, action.resolutionId));

    case 'RESOLVE_REWARD_INVENTORY':
      return singleCue({
        id: action.replaceInstanceId === null ? 'ui-back' : 'ui-confirm',
        priority: 'low',
        dedupeKey: `${gameId}:reward-inv:${action.resolutionId}`,
      });

    case 'RESOLVE_EXPENSE': {
      const dedupeKey = `${gameId}:resolve-expense:${action.turnNumber}:${prev.pendingExpense?.id ?? 'exp'}`;
      if (action.defenseItemInstanceId !== null) {
        // Defense usage is publicly logged in history.
        return singleCue({ id: 'item-use', priority: 'normal', dedupeKey });
      }
      // Expense landing/card already emitted coin-spend / card-negative, so paying without
      // defense emits neutral ui-confirm (matching CONFIRM_TILE_OUTCOME symmetry).
      return singleCue({ id: 'ui-confirm', priority: 'low', dedupeKey });
    }

    case 'SUBMIT_CHOICE': {
      const dedupeKey = `${gameId}:choice:${action.turnNumber}:${action.optionId}`;
      return singleCue({
        id: action.optionId === 'reputation' ? 'reputation-gain' : 'coin-gain',
        priority: 'normal',
        dedupeKey,
      });
    }

    case 'USE_ITEM': {
      // Privacy guard: private item uses (hediye-paketi, takas-fisi) log visibility === 'PRIVATE'
      // and must NEVER emit an item-use or coin-gain sound.
      const latestLog = next.history.at(-1);
      if (latestLog?.visibility === 'PRIVATE') {
        return EMPTY_PLAN;
      }
      return singleCue({
        id: 'item-use',
        priority: 'normal',
        dedupeKey: `${gameId}:item-use:${action.turnNumber}:${action.instanceId}`,
      });
    }

    case 'USE_BUSINESS_ABILITY':
      return singleCue({
        id: 'ability-activate',
        priority: 'high',
        dedupeKey: `${gameId}:ability:${action.actorId}`,
      });

    case 'BUY_SHOP_ITEM': {
      const dedupeKey = `${gameId}:buy-item:${action.turnNumber}:${action.offerId}`;
      // Privacy guard: ONLY public signature discount ability emits discount-applied.
      // Private Pazar Kuponu purchases sound identical to regular coin-spend purchases.
      if (action.useBusinessAbility) {
        return singleCue({ id: 'discount-applied', priority: 'normal', dedupeKey });
      }
      return singleCue({ id: 'coin-spend', priority: 'normal', dedupeKey });
    }

    case 'BUY_UPGRADE': {
      const prevLevel = prev.players[action.actorId].business.level;
      const nextLevel = next.players[action.actorId].business.level;
      if (nextLevel > prevLevel) {
        return singleCue({
          id: 'level-up',
          priority: 'high',
          dedupeKey: `${gameId}:level-up:${action.actorId}:${nextLevel}`,
        });
      }
      const dedupeKey = `${gameId}:buy-upgrade:${action.turnNumber}:${action.offerId}`;
      // Privacy guard: ONLY public signature discount ability emits discount-applied.
      if (action.useBusinessAbility) {
        return singleCue({ id: 'discount-applied', priority: 'normal', dedupeKey });
      }
      return singleCue({ id: 'upgrade-purchase', priority: 'normal', dedupeKey });
    }

    case 'REQUEST_ENDLESS_FINISH':
      return singleCue({
        id: 'ui-confirm',
        priority: 'low',
        dedupeKey: `${gameId}:endless-finish:${action.actorId}`,
      });

    case 'END_TURN': {
      if (next.phase === 'GAME_OVER') {
        const isDraw = next.winnerId === 'DRAW';
        return singleCue(
          {
            id: isDraw ? 'game-draw' : 'game-victory',
            priority: 'high',
            dedupeKey: `${gameId}:game-over:${isDraw ? 'draw' : 'victory'}`,
          },
          true,
        );
      }

      const awardedNewRoundSupport =
        next.roundSupport.supportedPlayerId !== null &&
        next.roundSupport.lastSupportEvaluatedRound === next.round &&
        next.roundSupport.lastSupportEvaluatedRound !==
          prev.roundSupport.lastSupportEvaluatedRound;

      if (awardedNewRoundSupport) {
        return singleCue(
          {
            id: 'round-support',
            priority: 'high',
            dedupeKey: `${gameId}:round-support:${next.round}`,
          },
          true,
        );
      }

      return singleCue(
        {
          id: 'turn-handover',
          priority: 'normal',
          dedupeKey: `${gameId}:handover:${prev.turnFlags.turnNumber}`,
        },
        true,
      );
    }
  }
}
