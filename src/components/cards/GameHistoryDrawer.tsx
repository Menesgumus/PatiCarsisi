'use client';

import { History } from 'lucide-react';
import { getVisibleHistory } from '@/game-engine';
import type { GameState } from '@/types';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function GameHistoryDrawer({
  open,
  gameState,
  onClose,
}: {
  open: boolean;
  gameState: GameState;
  onClose: () => void;
}) {
  const visibleEntries = getVisibleHistory(
    gameState.history,
    gameState.activePlayerId,
  )
    .slice()
    .reverse();

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title="Oyun Geçmişi"
      subtitle={`Son ${visibleEntries.length} olay (diğer oyuncunun gizli işlemleri hariç)`}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end">
          <GameButton variant="wood" onClick={onClose}>
            Kapat
          </GameButton>
        </div>
      }
    >
      <div data-testid="game-history-list" className="space-y-2">
        {visibleEntries.length === 0 ? (
          <p className="text-sm text-[#6E5B4B]">Henüz kayıtlı olay bulunmuyor.</p>
        ) : (
          visibleEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-start gap-2.5 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3 py-2 text-xs text-[#3E3025]"
            >
              <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#93683F]" />
              <div className="min-w-0 flex-1">
                <span className="mr-1.5 font-bold text-[#7C5920]">
                  [R{entry.round}]
                </span>
                <span>{entry.message}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </GameModal>
  );
}
