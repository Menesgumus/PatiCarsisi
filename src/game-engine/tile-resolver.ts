import { getTileDefinition } from '@/game-data/board-tiles';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import type {
  BusinessPassiveSummary,
  PendingChoice,
  PendingExpense,
  TileOutcome,
  TurnModifiers,
} from '@/types';
import { applyCashDelta, applyReputationDelta } from './economy';

export interface TileResolutionResult {
  nextCash: number;
  nextReputation: number;
  marketDiscountAdded: number;
  investmentDiscountAdded: number;
  pendingExpense: PendingExpense | null;
  outcome: TileOutcome;
  pendingChoice: PendingChoice | null;
}

export function resolveTileEffect(params: {
  tileIndex: number;
  currentCash: number;
  currentReputation?: number;
  startPassBonusAwarded: number;
  turnNumber: number;
  turnModifiers?: TurnModifiers;
  businessPassives?: BusinessPassiveSummary;
}): TileResolutionResult {
  const tile = getTileDefinition(params.tileIndex);
  const currentReputation = params.currentReputation ?? 0;
  const modifiers = params.turnModifiers;
  const passives = params.businessPassives;

  if (tile.type === 'START') {
    const summary =
      params.startPassBonusAwarded > 0
        ? `Başlangıç karesine ulaştınız! +${params.startPassBonusAwarded} PP ödülünüz eklendi.`
        : 'Başlangıç karesindesiniz.';
    return {
      nextCash: params.currentCash,
      nextReputation: currentReputation,
      marketDiscountAdded: 0,
      investmentDiscountAdded: 0,
      pendingExpense: null,
      pendingChoice: null,
      outcome: {
        tileIndex: tile.index,
        tileName: tile.name,
        tileType: tile.type,
        cashDelta: 0,
        reputationDelta: 0,
        startPassBonusAwarded: params.startPassBonusAwarded,
        summary,
        isPhase2Placeholder: false,
      },
    };
  }

  if (tile.type === 'INCOME') {
    const permanentIncomeBonus = passives?.effectiveIncomeTileBonus ?? 0;
    const itemCashBonus = modifiers?.incomeTileCashBonus ?? 0;
    const repBonus = modifiers?.incomeTileReputationBonus ?? 0;
    const { nextCash, appliedDelta } = applyCashDelta(
      params.currentCash,
      tile.baseCashDelta + permanentIncomeBonus + itemCashBonus,
    );
    const repResult = applyReputationDelta(currentReputation, repBonus);

    const extras: string[] = [];
    if (permanentIncomeBonus > 0) extras.push(`İşletme Bonusu +${permanentIncomeBonus} PP`);
    if (itemCashBonus > 0) extras.push(`Reklam Broşürü +${itemCashBonus} PP`);
    if (repResult.appliedDelta > 0) extras.push(`Müşteri Çanı +${repResult.appliedDelta} İtibar`);
    const extraNote = extras.length > 0 ? ` (${extras.join(', ')})` : '';

    return {
      nextCash,
      nextReputation: repResult.nextReputation,
      marketDiscountAdded: 0,
      investmentDiscountAdded: 0,
      pendingExpense: null,
      pendingChoice: null,
      outcome: {
        tileIndex: tile.index,
        tileName: tile.name,
        tileType: tile.type,
        cashDelta: appliedDelta,
        reputationDelta: repResult.appliedDelta,
        startPassBonusAwarded: params.startPassBonusAwarded,
        summary: `${tile.name}: +${appliedDelta} PP${extraNote}`,
        isPhase2Placeholder: false,
      },
    };
  }

  if (tile.type === 'EXPENSE') {
    const nominalAmount = Math.abs(tile.baseCashDelta);
    const permanentReduction = passives?.expenseTileReduction ?? 0;
    const remainingExpense = Math.max(0, nominalAmount - permanentReduction);

    if (remainingExpense === 0) {
      return {
        nextCash: params.currentCash,
        nextReputation: currentReputation,
        marketDiscountAdded: 0,
        investmentDiscountAdded: 0,
        pendingExpense: null,
        pendingChoice: null,
        outcome: {
          tileIndex: tile.index,
          tileName: tile.name,
          tileType: tile.type,
          cashDelta: 0,
          reputationDelta: 0,
          startPassBonusAwarded: params.startPassBonusAwarded,
          summary: `${tile.name}: Nominal ${nominalAmount} PP masraf kalıcı işletme indirimi (-${permanentReduction} PP) ile 0 PP oldu.`,
          isPhase2Placeholder: false,
        },
      };
    }

    const summary =
      permanentReduction > 0
        ? `${tile.name}: Nominal ${nominalAmount} PP, kalıcı indirim -${permanentReduction} PP → kalan ${remainingExpense} PP masraf.`
        : `${tile.name}: ${remainingExpense} PP masraf.`;

    return {
      nextCash: params.currentCash,
      nextReputation: currentReputation,
      marketDiscountAdded: 0,
      investmentDiscountAdded: 0,
      pendingExpense: {
        id: `expense-t${params.turnNumber}-${tile.index}`,
        source: 'TILE',
        tileIndex: tile.index,
        tileName: tile.name,
        baseAmount: remainingExpense,
        startPassBonusAwarded: params.startPassBonusAwarded,
      },
      pendingChoice: null,
      outcome: {
        tileIndex: tile.index,
        tileName: tile.name,
        tileType: tile.type,
        cashDelta: 0,
        reputationDelta: 0,
        startPassBonusAwarded: params.startPassBonusAwarded,
        summary,
        isPhase2Placeholder: false,
      },
    };
  }

  if (tile.type === 'MARKET') {
    return {
      nextCash: params.currentCash,
      nextReputation: currentReputation,
      marketDiscountAdded: ECONOMY_CONFIG.marketTileDiscount,
      investmentDiscountAdded: 0,
      pendingExpense: null,
      pendingChoice: null,
      outcome: {
        tileIndex: tile.index,
        tileName: tile.name,
        tileType: tile.type,
        cashDelta: 0,
        reputationDelta: 0,
        startPassBonusAwarded: params.startPassBonusAwarded,
        summary: `${tile.name}: Bu tur eşya mağazasında ${ECONOMY_CONFIG.marketTileDiscount} PP pazar indirimi kazandınız!`,
        isPhase2Placeholder: false,
      },
    };
  }

  if (tile.type === 'INVESTMENT') {
    return {
      nextCash: params.currentCash,
      nextReputation: currentReputation,
      marketDiscountAdded: 0,
      investmentDiscountAdded: ECONOMY_CONFIG.investmentTileDiscount,
      pendingExpense: null,
      pendingChoice: null,
      outcome: {
        tileIndex: tile.index,
        tileName: tile.name,
        tileType: tile.type,
        cashDelta: 0,
        reputationDelta: 0,
        startPassBonusAwarded: params.startPassBonusAwarded,
        summary: `${tile.name} Fırsatı: Bu tur işletme geliştirmelerinde ${ECONOMY_CONFIG.investmentTileDiscount} PP indirim kazandınız!`,
        isPhase2Placeholder: false,
      },
    };
  }

  if (tile.type === 'REST') {
    return {
      nextCash: params.currentCash,
      nextReputation: currentReputation,
      marketDiscountAdded: 0,
      investmentDiscountAdded: 0,
      pendingExpense: null,
      pendingChoice: {
        id: `rest-choice-t${params.turnNumber}`,
        type: 'REST_CHOICE',
        tileIndex: tile.index,
        title: 'Mola Zamanı',
        description:
          'Çarşıda kısa bir nefes alıp dükkânın için hangi kazanımı seçmek istersin?',
        options: [
          {
            id: 'cash',
            label: `+${ECONOMY_CONFIG.restTileCashOption} Pati Parası`,
            effectSummary: `Kasana +${ECONOMY_CONFIG.restTileCashOption} PP eklenir.`,
          },
          {
            id: 'reputation',
            label: `+${ECONOMY_CONFIG.restTileReputationOption} İtibar`,
            effectSummary: `İtibar puanına +${ECONOMY_CONFIG.restTileReputationOption} eklenir (+5 oyun sonu skoru).`,
          },
        ],
      },
      outcome: {
        tileIndex: tile.index,
        tileName: tile.name,
        tileType: tile.type,
        cashDelta: 0,
        reputationDelta: 0,
        startPassBonusAwarded: params.startPassBonusAwarded,
        summary: 'Mola seçimi bekleniyor.',
        isPhase2Placeholder: false,
      },
    };
  }

  return {
    nextCash: params.currentCash,
    nextReputation: currentReputation,
    marketDiscountAdded: 0,
    investmentDiscountAdded: 0,
    pendingExpense: null,
    pendingChoice: null,
    outcome: {
      tileIndex: tile.index,
      tileName: tile.name,
      tileType: tile.type,
      cashDelta: 0,
      reputationDelta: 0,
      startPassBonusAwarded: params.startPassBonusAwarded,
      summary:
        tile.placeholderNotice ??
        `${tile.name} mekaniği sonraki fazda etkinleştirilecektir.`,
      isPhase2Placeholder: true,
    },
  };
}
