import { SPECIAL_EVENTS_BY_ID } from '@/game-data/events';
import type { GameState, PendingChoice, PlayerId, TileOutcome } from '@/types';
import { applyCashDelta } from './economy';
import { computeBusinessPassives } from './upgrade-effects';

export function resolveFlowerFestival(
  state: GameState,
  activePlayerId: PlayerId,
  startPassBonusAwarded: number,
): {
  nextPlayers: GameState['players'];
  outcome: TileOutcome;
  historyMessage: string;
} {
  const eventDef = SPECIAL_EVENTS_BY_ID['flower-festival'];
  const opponentId: PlayerId = activePlayerId === 'mones' ? 'pril' : 'mones';
  const activePlayer = state.players[activePlayerId];
  const opponent = state.players[opponentId];
  const passives = computeBusinessPassives(
    activePlayer.business,
    activePlayer.turnsCompleted + 1,
  );
  const festivalBonus = passives.specialEventCashBonus;

  const activeGain = applyCashDelta(activePlayer.cash, 6 + festivalBonus);
  const opponentGain = applyCashDelta(opponent.cash, 3);
  const bonusNote = festivalBonus > 0 ? ` (Festival Standı +${festivalBonus} PP dahil)` : '';

  const summary = `${eventDef.name}: ${activePlayer.name} +${activeGain.appliedDelta} PP${bonusNote}, ${opponent.name} +${opponentGain.appliedDelta} PP kazandı.`;

  return {
    nextPlayers: {
      ...state.players,
      [activePlayerId]: { ...activePlayer, cash: activeGain.nextCash },
      [opponentId]: { ...opponent, cash: opponentGain.nextCash },
    },
    outcome: {
      tileIndex: 9,
      tileName: eventDef.name,
      tileType: 'EVENT',
      cashDelta: activeGain.appliedDelta,
      reputationDelta: 0,
      startPassBonusAwarded,
      summary,
      isPhase2Placeholder: false,
    },
    historyMessage: summary,
  };
}

export function buildNightMarketChoice(turnNumber: number): PendingChoice {
  const eventDef = SPECIAL_EVENTS_BY_ID['night-market'];
  return {
    id: `event-night-market-t${turnNumber}`,
    type: 'EVENT_CHOICE',
    eventId: 'night-market',
    tileIndex: 23,
    title: eventDef.name,
    description: eventDef.description,
    options: [
      {
        id: 'cash',
        label: '+8 Pati Parası',
        effectSummary: 'Kasana +8 PP eklenir.',
      },
      {
        id: 'reputation',
        label: '+1 İtibar',
        effectSummary: 'İtibar puanına +1 eklenir (+5 oyun sonu skoru).',
      },
    ],
  };
}
