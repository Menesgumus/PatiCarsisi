import type { PendingMovement, TileOutcome } from './board';
import type { RoundSupportState } from './business-abilities';
import type { PendingCard, SpecialEventId } from './cards';
import type { GameModeId } from './catalog';
import type { ItemUseChoice } from './items';
import type { BusinessId, CharacterId, PlayerId, PlayerState } from './player';
import type {
  DiceRollState,
  PendingExpense,
  ShopState,
  TurnModifiers,
} from './shop';

export type TurnPhase =
  | 'SETUP'
  | 'STARTING_ROLL'
  | 'TURN_HANDOVER'
  | 'TURN_START'
  | 'PRE_ROLL'
  | 'ROLLING'
  | 'AWAITING_DICE_CHOICE'
  | 'POST_ROLL'
  | 'MOVING'
  | 'RESOLVING_TILE'
  | 'CARD_REVEAL'
  | 'AWAITING_REWARD_INVENTORY'
  | 'AWAITING_EXPENSE_RESPONSE'
  | 'AWAITING_CHOICE'
  | 'SHOPPING'
  | 'TURN_END'
  | 'GAME_OVER';

export interface TurnFlags {
  turnNumber: number;
  startIncomeApplied: boolean;
  startPassBonusApplied: boolean;
  tileResolved: boolean;
  cardResolved: boolean;
  legacyTurnCompatMode: boolean;
  optionalItemUsedThisTurn: boolean;
  defenseItemUsedThisTurn: boolean;
  diceModifierUsedThisTurn: boolean;
}

export interface StartingRollState {
  attempt: number;
  rolls: Record<PlayerId, number | null>;
  activeRoller: PlayerId;
  pendingRoll: number | null;
  isAnimatingRoll: boolean;
  isTie: boolean;
  winnerId: PlayerId | null;
}

export interface PendingChoiceOption {
  id: 'cash' | 'reputation';
  label: string;
  effectSummary: string;
}

export interface PendingChoice {
  id: string;
  type: 'REST_CHOICE' | 'EVENT_CHOICE';
  eventId?: SpecialEventId;
  tileIndex: number;
  title: string;
  description: string;
  options: PendingChoiceOption[];
}

export interface DeckState {
  chanceInitialized: boolean;
  rewardInitialized: boolean;
  chanceDrawPile: string[];
  chanceDiscardPile: string[];
  rewardDrawPile: string[];
  rewardDiscardPile: string[];
}

export type LogVisibility = 'PUBLIC' | 'PRIVATE';

export interface GameLogEntry {
  id: string;
  round: number;
  turnNumber: number;
  actorId: PlayerId | null;
  message: string;
  visibility: LogVisibility;
  privateOwnerId?: PlayerId;
}

export interface GameSetupConfig {
  mode: GameModeId;
  players: Record<
    PlayerId,
    {
      name: string;
      characterId: CharacterId;
      businessId: BusinessId;
    }
  >;
}

export interface GameState {
  version: number;
  gameId: string;
  mode: GameModeId;
  maxRounds: number | null;
  phase: TurnPhase;
  round: number;
  turnIndexInRound: 0 | 1;
  firstPlayerId: PlayerId | null;
  activePlayerId: PlayerId;
  players: Record<PlayerId, PlayerState>;
  startingRoll: StartingRollState;
  activeActionId: string | null;
  lastDiceRoll: number | null;
  diceState: DiceRollState;
  lastLandedTileIndex: number | null;
  pendingMovement: PendingMovement | null;
  pendingCard: PendingCard | null;
  pendingChoice: PendingChoice | null;
  pendingExpense: PendingExpense | null;
  lastTileOutcome: TileOutcome | null;
  turnFlags: TurnFlags;
  turnModifiers: TurnModifiers;
  shop: ShopState;
  nextInstanceSeq: number;
  decks: DeckState;
  roundSupport: RoundSupportState;
  endlessFinishRequestedBy: PlayerId | null;
  winnerId: PlayerId | 'DRAW' | null;
  history: GameLogEntry[];
}

export type GameAction =
  | { type: 'ROLL_STARTING_DICE'; actorId: PlayerId }
  | {
      type: 'COMPLETE_STARTING_ROLL_ANIMATION';
      gameId?: string;
      actorId: PlayerId;
      actionId: string;
    }
  | { type: 'RETRY_STARTING_ROLL'; actorId: PlayerId }
  | { type: 'CONFIRM_STARTING_WINNER' }
  | { type: 'ACCEPT_HANDOVER'; actorId: PlayerId }
  | { type: 'APPLY_TURN_START'; actorId: PlayerId; turnNumber: number }
  | { type: 'ROLL_DICE'; actorId: PlayerId; turnNumber: number }
  | {
      type: 'COMPLETE_ROLL_ANIMATION';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      actionId: string;
    }
  | {
      type: 'CHOOSE_DOUBLE_DICE';
      actorId: PlayerId;
      turnNumber: number;
      chosenIndex: 0 | 1;
    }
  | { type: 'BEGIN_MOVEMENT'; actorId: PlayerId; turnNumber: number }
  | {
      type: 'COMPLETE_MOVEMENT';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      actionId: string;
    }
  | { type: 'CONFIRM_TILE_OUTCOME'; actorId: PlayerId; turnNumber: number }
  | {
      type: 'REVEAL_CARD';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      resolutionId: string;
    }
  | {
      type: 'CONFIRM_CARD';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      resolutionId: string;
    }
  | {
      type: 'SUBMIT_CARD_CHOICE';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      resolutionId: string;
      optionId: string;
    }
  | {
      type: 'RESOLVE_REWARD_INVENTORY';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      resolutionId: string;
      replaceInstanceId: string | null;
    }
  | {
      type: 'RESOLVE_EXPENSE';
      actorId: PlayerId;
      turnNumber: number;
      defenseItemInstanceId: string | null;
    }
  | {
      type: 'SUBMIT_CHOICE';
      actorId: PlayerId;
      turnNumber: number;
      optionId: 'cash' | 'reputation';
    }
  | {
      type: 'USE_ITEM';
      actorId: PlayerId;
      turnNumber: number;
      instanceId: string;
      choice?: ItemUseChoice;
    }
  | {
      type: 'USE_BUSINESS_ABILITY';
      gameId: string;
      actorId: PlayerId;
      turnNumber: number;
    }
  | {
      type: 'BUY_SHOP_ITEM';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      offerId: string;
      couponInstanceId?: string | null;
      replaceInstanceId?: string | null;
      useBusinessAbility?: boolean;
    }
  | {
      type: 'BUY_UPGRADE';
      gameId?: string;
      actorId: PlayerId;
      turnNumber: number;
      offerId: string;
      discountCouponInstanceId?: string | null;
      polishItemInstanceId?: string | null;
      useBusinessAbility?: boolean;
    }
  | { type: 'REQUEST_ENDLESS_FINISH'; actorId: PlayerId }
  | { type: 'END_TURN'; actorId: PlayerId; turnNumber: number };

export type EngineErrorCode =
  | 'INVALID_PHASE'
  | 'UNAUTHORIZED_PLAYER'
  | 'STALE_TURN'
  | 'STALE_ACTION'
  | 'ALREADY_APPLIED'
  | 'INVALID_CHOICE'
  | 'INVALID_MODE'
  | 'ACTION_IN_PROGRESS'
  | 'ITEM_NOT_FOUND'
  | 'ITEM_UNUSABLE'
  | 'INSUFFICIENT_FUNDS'
  | 'INVENTORY_FULL'
  | 'INVALID_OFFER'
  | 'QUOTA_EXHAUSTED'
  | 'COUPON_NO_BENEFIT'
  | 'INVALID_TARGET'
  | 'DECK_CORRUPTED'
  | 'INVALID_CARD'
  | 'UPGRADE_ALREADY_OWNED'
  | 'CONFLICTING_ITEMS'
  | 'ABILITY_ALREADY_USED'
  | 'ABILITY_UNAVAILABLE'
  | 'ABILITY_NO_BENEFIT';

export type EngineResult =
  | { ok: true; state: GameState }
  | { ok: false; errorCode: EngineErrorCode; reason: string };
