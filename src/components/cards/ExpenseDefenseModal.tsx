'use client';

import { Receipt, Shield } from 'lucide-react';
import { ITEMS_BY_ID } from '@/game-data/items';
import {
  calculateExpenseWithDefense,
  getUsableDefenseItems,
} from '@/game-engine';
import { formatCurrency } from '@/lib/format';
import type { GameState } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function ExpenseDefenseModal({
  gameState,
  onResolveExpense,
}: {
  gameState: GameState;
  onResolveExpense: (defenseItemInstanceId: string | null) => void;
}) {
  const expense = gameState.pendingExpense;
  const isOpen =
    gameState.phase === 'AWAITING_EXPENSE_RESPONSE' && expense !== null;
  const activePlayer = gameState.players[gameState.activePlayerId];

  const defenseItems =
    isOpen && expense
      ? getUsableDefenseItems(
          gameState,
          activePlayer.id,
          expense.source,
          expense.baseAmount,
        )
      : [];

  const noDefenseCalc =
    isOpen && expense
      ? calculateExpenseWithDefense({
          baseAmount: expense.baseAmount,
          currentCash: activePlayer.cash,
          maxReduction: 0,
        })
      : null;

  return (
    <GameModal
      open={isOpen}
      title={expense ? `${expense.tileName} — Masraf Koruması` : 'Masraf'}
      subtitle="Ödeme yapmadan önce savunma eşyası kullanabilirsiniz"
      hideCloseButton
      maxWidthClass="max-w-lg"
      footer={
        noDefenseCalc && (
          <div className="flex justify-end">
            <GameButton
              variant="cream"
              data-testid="expense-pay-normal-btn"
              onClick={() => onResolveExpense(null)}
              className="w-full sm:w-auto"
            >
              Savunma Kullanmadan Öde ({formatCurrency(noDefenseCalc.payableWithoutDefense)})
            </GameButton>
          </div>
        )
      }
    >
      {isOpen && expense && noDefenseCalc && (
        <div data-testid="expense-defense-modal" className="space-y-3.5">
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#DFA0A3] bg-[#FDEEEE] p-3 text-center">
            <div>
              <p className="text-[11px] font-semibold text-[#8C2B30]">Asıl Masraf</p>
              <p className="text-base font-extrabold text-[#3E3025]">
                {formatCurrency(expense.baseAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#6E5B4B]">Mevcut Para</p>
              <p className="text-base font-extrabold text-[#3E3025]">
                {formatCurrency(activePlayer.cash)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#6E5B4B]">Savunmasız Kalan</p>
              <p className="text-base font-extrabold text-[#8C2B30]">
                {formatCurrency(noDefenseCalc.cashWithoutDefense)}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {defenseItems.map((instance) => {
              const def = ITEMS_BY_ID[instance.itemId];
              const maxReduction =
                'maxReduction' in def.effectParams
                  ? def.effectParams.maxReduction
                  : 0;
              const calc = calculateExpenseWithDefense({
                baseAmount: expense.baseAmount,
                currentCash: activePlayer.cash,
                maxReduction,
              });

              return (
                <div
                  key={instance.instanceId}
                  data-testid={`defense-item-${def.id}`}
                  className="flex flex-col gap-2.5 rounded-2xl border-2 border-[#8AB898] bg-[#F4FAF6] p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#8AB898] bg-[#FFFBF2] p-0.5">
                      <GameAssetImage
                        target={{ kind: 'item', id: def.id }}
                        alt={def.name}
                        priority
                        className="rounded-lg object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold text-[#3E3025]">
                          {def.name}
                        </p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#D3EEDB] px-2 py-0.5 text-[11px] font-bold text-[#245234]">
                          <Shield className="h-3 w-3" />
                          {formatCurrency(calc.actualSavings)} tasarruf
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#5B493A]">
                        Ödenecek: <strong>{formatCurrency(calc.finalPayable)}</strong> ·
                        Kalan Para: <strong>{formatCurrency(calc.cashAfterDefense)}</strong>
                      </p>
                    </div>
                  </div>

                  <GameButton
                    variant="mones"
                    size="sm"
                    data-testid={`use-defense-btn-${def.id}`}
                    onClick={() => onResolveExpense(instance.instanceId)}
                  >
                    <Receipt className="h-4 w-4" />
                    {def.name} Kullan ({formatCurrency(calc.finalPayable)} Öde)
                  </GameButton>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </GameModal>
  );
}
