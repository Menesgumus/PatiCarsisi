'use client';

import { Coffee } from 'lucide-react';
import type { PendingChoice } from '@/types';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function RestChoiceModal({
  choice,
  onSelectOption,
}: {
  choice: PendingChoice | null;
  onSelectOption: (optionId: 'cash' | 'reputation') => void;
}) {
  const isRest = choice !== null && choice.type === 'REST_CHOICE';
  return (
    <GameModal
      open={isRest}
      title={choice?.title ?? 'Mola Zamanı'}
      subtitle="Bir seçenek belirlemeden tur tamamlanamaz"
      hideCloseButton
      maxWidthClass="max-w-md"
    >
      {choice && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-[#CFE0D5] bg-[#EEF5F0] p-3">
            <Coffee className="h-6 w-6 shrink-0 text-[#51725D]" />
            <p className="text-sm text-[#3E3025]">{choice.description}</p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {choice.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`rest-choice-${opt.id}`}
                onClick={() => onSelectOption(opt.id)}
                className="flex flex-col items-start gap-1 rounded-2xl border-2 border-[#B88D49] bg-[#FFFBF2] p-3.5 text-left transition-colors hover:bg-[#F8EED8] cursor-pointer"
              >
                <span className="font-display text-base font-bold text-[#3E3025]">
                  {opt.label}
                </span>
                <span className="text-xs text-[#6E5B4B]">{opt.effectSummary}</span>
              </button>
            ))}
          </div>

          <div className="hidden">
            <GameButton onClick={() => onSelectOption('cash')}>Seç</GameButton>
          </div>
        </div>
      )}
    </GameModal>
  );
}
