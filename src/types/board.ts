export type TileType =
  | 'START'
  | 'INCOME'
  | 'CHANCE'
  | 'MARKET'
  | 'EXPENSE'
  | 'REWARD'
  | 'INVESTMENT'
  | 'EVENT'
  | 'REST';

export interface TileDefinition {
  index: number;
  name: string;
  shortLabel: string;
  type: TileType;
  baseCashDelta: number;
  effectBadge: string;
  description: string;
  implementedInPhase1: boolean;
  placeholderNotice?: string;
}

export interface BoardCoordinate {
  row: number;
  col: number;
}

export interface PendingMovement {
  diceValue: number;
  fromPosition: number;
  toPosition: number;
  steps: number[];
  passedOrLandedStart: boolean;
}

export interface TileOutcome {
  tileIndex: number;
  tileName: string;
  tileType: TileType;
  cashDelta: number;
  reputationDelta: number;
  startPassBonusAwarded: number;
  summary: string;
  isPhase2Placeholder: boolean;
}
