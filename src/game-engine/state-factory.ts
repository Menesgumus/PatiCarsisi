import { createInitialBusinessAbilityState } from '@/game-data/business-abilities';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { DEFAULT_PLAYER_NAMES, ECONOMY_CONFIG } from '@/game-data/economy';
import { GAME_MODES_BY_ID } from '@/game-data/game-modes';
import type {
  GameSetupConfig,
  GameState,
  InventoryItemInstance,
  PlayerId,
  PlayerState,
} from '@/types';
import { createShuffledDecks } from './decks';
import { defaultRng, type RngProvider } from './rng';
import { createInitialRoundSupportState } from './round-support';

function createStarterInventory(playerId: PlayerId): (InventoryItemInstance | null)[] {
  const slots: (InventoryItemInstance | null)[] = Array.from(
    { length: ECONOMY_CONFIG.inventorySlotCount },
    () => null,
  );
  slots[0] = {
    instanceId: `${playerId}-starter-1`,
    itemId: 'sans-tilsimi',
    acquiredAtRound: 1,
    acquiredAtTurnNumber: 0,
    acquiredSource: 'STARTER',
  };
  slots[1] = {
    instanceId: `${playerId}-starter-2`,
    itemId: 'indirim-kuponu',
    acquiredAtRound: 1,
    acquiredAtTurnNumber: 0,
    acquiredSource: 'STARTER',
  };
  return slots;
}

function createPlayerState(
  id: PlayerId,
  setup: GameSetupConfig['players'][PlayerId],
): PlayerState {
  const businessDef = BUSINESSES_BY_ID[setup.businessId];
  const trimmedName = setup.name.trim();
  const displayName = trimmedName.length > 0 ? trimmedName : DEFAULT_PLAYER_NAMES[id];

  return {
    id,
    name: displayName,
    characterId: setup.characterId,
    business: {
      id: setup.businessId,
      level: businessDef.baseLevel,
      purchasedUpgrades: [],
      purchasedUpgradeIds: [...businessDef.initialPurchasedUpgrades],
      totalUpgradeInvestment: 0,
      activePassiveIds: [...businessDef.initialPassiveBonuses],
      signatureAbility: createInitialBusinessAbilityState(),
    },
    cash: ECONOMY_CONFIG.startingCash,
    reputation: ECONOMY_CONFIG.startingReputation,
    position: 0,
    inventory: createStarterInventory(id),
    turnsCompleted: 0,
  };
}

export function createEmptyTurnModifiers() {
  return {
    doubleDiceActive: false,
    incomeTileCashBonus: 0,
    incomeTileReputationBonus: 0,
    startPassBonus: 0,
    marketItemDiscount: 0,
    cardItemDiscount: 0,
    upgradeDiscount: 0,
    investmentUpgradeDiscount: 0,
  };
}

export function createEmptyDiceState() {
  return {
    originalRoll: null,
    effectiveRoll: null,
    doubleDiceOptions: null,
    modifiedByItemId: null,
  };
}

function generateGameId(rng: RngProvider): string {
  const rollA = rng.rollDie();
  const rollB = rng.rollDie();
  return `game-${Date.now().toString(36)}-${rollA}${rollB}`;
}

export function createInitialGameState(
  config: GameSetupConfig,
  rng: RngProvider = defaultRng,
  options?: { gameId?: string },
): GameState {
  const modeDef = GAME_MODES_BY_ID[config.mode];
  const gameId = options?.gameId?.trim() || generateGameId(rng);

  return {
    version: 5,
    gameId,
    mode: config.mode,
    maxRounds: modeDef.maxRounds,
    phase: 'STARTING_ROLL',
    round: 1,
    turnIndexInRound: 0,
    firstPlayerId: null,
    activePlayerId: 'mones',
    players: {
      mones: createPlayerState('mones', config.players.mones),
      pril: createPlayerState('pril', config.players.pril),
    },
    startingRoll: {
      attempt: 1,
      rolls: {
        mones: null,
        pril: null,
      },
      activeRoller: 'mones',
      pendingRoll: null,
      isAnimatingRoll: false,
      isTie: false,
      winnerId: null,
    },
    activeActionId: null,
    lastDiceRoll: null,
    diceState: createEmptyDiceState(),
    lastLandedTileIndex: null,
    pendingMovement: null,
    pendingCard: null,
    pendingChoice: null,
    pendingExpense: null,
    lastTileOutcome: null,
    turnFlags: {
      turnNumber: 0,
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
    nextInstanceSeq: 10,
    decks: createShuffledDecks(rng),
    roundSupport: createInitialRoundSupportState(1),
    endlessFinishRequestedBy: null,
    winnerId: null,
    history: [
      {
        id: 'log-setup-1',
        round: 1,
        turnNumber: 0,
        actorId: null,
        message: `${modeDef.title} (${modeDef.subtitle}) hazırlandı. Başlangıç zarı bekleniyor.`,
        visibility: 'PUBLIC',
      },
    ],
  };
}
