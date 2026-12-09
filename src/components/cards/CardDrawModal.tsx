'use client';

import { motion } from 'motion/react';
import { Check, Sparkles } from 'lucide-react';
import { ALL_CARDS_BY_ID, getResolvedCardVariant } from '@/game-data/reward-cards';
import { getCardChoiceAvailability } from '@/game-engine';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import type {
  CardCategory,
  ChanceCardId,
  GameState,
  RewardCardId,
} from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

const CATEGORY_THEME: Record<
  CardCategory,
  {
    label: string;
    cardBg: string;
    border: string;
    badgeBg: string;
    badgeText: string;
    effectBg: string;
    buttonVariant: 'mones' | 'pril' | 'wood' | 'gold';
  }
> = {
  POSITIVE: {
    label: 'Olumlu Şans',
    cardBg: 'bg-gradient-to-b from-[#F2F9F4] to-[#FFFBF2]',
    border: 'border-[#51725D]',
    badgeBg: 'bg-[#D3EEDB]',
    badgeText: 'text-[#245234]',
    effectBg: 'border-[#8AB898] bg-[#EAF7EE] text-[#245234]',
    buttonVariant: 'mones',
  },
  NEGATIVE: {
    label: 'Olumsuz Şans',
    cardBg: 'bg-gradient-to-b from-[#FDF2F2] to-[#FFFBF2]',
    border: 'border-[#C9555A]',
    badgeBg: 'bg-[#FAD7D8]',
    badgeText: 'text-[#8C2B30]',
    effectBg: 'border-[#DFA0A3] bg-[#FDEEEE] text-[#8C2B30]',
    buttonVariant: 'wood',
  },
  CHOICE: {
    label: 'Karar Kartı',
    cardBg: 'bg-gradient-to-b from-[#F7F1FC] to-[#FFFBF2]',
    border: 'border-[#865BB8]',
    badgeBg: 'bg-[#E6D9F8]',
    badgeText: 'text-[#54327D]',
    effectBg: 'border-[#BBA1DC] bg-[#F4EDFC] text-[#54327D]',
    buttonVariant: 'wood',
  },
  SHARED: {
    label: 'Ortak Olay',
    cardBg: 'bg-gradient-to-b from-[#EEF8FA] to-[#FFFBF2]',
    border: 'border-[#2F849A]',
    badgeBg: 'bg-[#D2ECF3]',
    badgeText: 'text-[#1C5868]',
    effectBg: 'border-[#8EC0CE] bg-[#EAF6F9] text-[#1C5868]',
    buttonVariant: 'wood',
  },
  REWARD: {
    label: 'Ödül Kartı',
    cardBg: 'bg-gradient-to-b from-[#FFF9E8] to-[#FFFBF2]',
    border: 'border-[#B88D49]',
    badgeBg: 'bg-[#FAE7B1]',
    badgeText: 'text-[#7A530D]',
    effectBg: 'border-[#DFB657] bg-[#FFF7DC] text-[#7A530D]',
    buttonVariant: 'gold',
  },
  SPECIAL_EVENT: {
    label: 'Özel Etkinlik',
    cardBg: 'bg-gradient-to-b from-[#FFF5EC] to-[#FFFBF2]',
    border: 'border-[#D97834]',
    badgeBg: 'bg-[#FCE0C7]',
    badgeText: 'text-[#8A4414]',
    effectBg: 'border-[#E3AE82] bg-[#FFF2E6] text-[#8A4414]',
    buttonVariant: 'gold',
  },
};

export function CardDrawModal({
  gameState,
  onRevealCard,
  onConfirmCard,
  onSelectChoice,
}: {
  gameState: GameState;
  onRevealCard: (resolutionId: string) => void;
  onConfirmCard: (resolutionId: string) => void;
  onSelectChoice: (resolutionId: string, optionId: string) => void;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const pendingCard = gameState.pendingCard;
  const isOpen = gameState.phase === 'CARD_REVEAL' && pendingCard !== null;

  if (!isOpen || !pendingCard) return null;

  const card = ALL_CARDS_BY_ID[pendingCard.cardId];
  const variant = getResolvedCardVariant(card, {
    upgradesEnabled: !pendingCard.usesLegacyPhase3Variant,
  });
  const theme = CATEGORY_THEME[card.category];
  const activePlayer = gameState.players[gameState.activePlayerId];
  const isFaceDown = pendingCard.revealState === 'FACE_DOWN';
  const deckTitle = pendingCard.deckType === 'CHANCE' ? 'Şans Kartı' : 'Ödül Kartı';

  return (
    <GameModal
      open={isOpen}
      title={isFaceDown ? `${deckTitle} Çekildi` : card.name}
      subtitle={
        isFaceDown
          ? `${activePlayer.name} kartını açmaya hazır`
          : `${deckTitle} · ${theme.label}`
      }
      hideCloseButton
      maxWidthClass={
        isFaceDown
          ? 'max-w-md'
          : 'max-w-lg [@media(max-height:500px)_and_(orientation:landscape)]:max-w-2xl'
      }
    >
      {isFaceDown ? (
        <motion.div
          key="card-face-down"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: 'easeOut' }}
          data-testid="card-face-down"
          className="flex flex-col items-center gap-4 py-2 text-center"
        >
          <div
            className={cn(
              'flex w-44 flex-col items-center justify-center rounded-3xl border-4 p-3 shadow-lg sm:w-48',
              pendingCard.deckType === 'CHANCE'
                ? 'border-[#865BB8] bg-gradient-to-b from-[#F4EDFC] to-[#FFFBF2]'
                : 'border-[#B88D49] bg-gradient-to-b from-[#FFF7DC] to-[#FFFBF2]',
            )}
          >
            <div className="aspect-[140/168] w-full overflow-hidden rounded-2xl">
              <GameAssetImage
                target={{
                  kind: 'card-back',
                  id:
                    pendingCard.deckType === 'CHANCE'
                      ? 'chance-back'
                      : 'reward-back',
                }}
                alt={`${deckTitle} arka yüzü`}
                priority
              />
            </div>
          </div>

          <p className="max-w-xs text-sm text-[#5B493A]">
            {pendingCard.deckType === 'CHANCE'
              ? 'Pati Çarşısı şans destenden bir kart çekildi. İçeriği görmek için kartı aç!'
              : 'Sadık dostlardan gelen bir ödül kartı seni bekliyor!'}
          </p>

          <GameButton
            variant={pendingCard.deckType === 'CHANCE' ? 'wood' : 'gold'}
            size="lg"
            data-testid="reveal-card-btn"
            onClick={() => onRevealCard(pendingCard.resolutionId)}
            className="w-full py-3.5 text-base shadow-md"
          >
            <Sparkles className="h-5 w-5" />
            Kartı Aç
          </GameButton>
        </motion.div>
      ) : (
        <motion.div
          key={`card-revealed-${card.id}`}
          initial={
            reducedMotion
              ? false
              : { opacity: 0.25, rotateY: 88, scale: 0.96 }
          }
          animate={{ opacity: 1, rotateY: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeOut' }}
          data-testid={`card-revealed-${card.id}`}
          className={cn(
            'flex flex-col gap-2.5 rounded-3xl border-2 p-3 shadow-md sm:gap-3.5 sm:p-4 [@media(max-height:500px)_and_(orientation:landscape)]:gap-2 [@media(max-height:500px)_and_(orientation:landscape)]:p-2.5',
            theme.cardBg,
            theme.border,
          )}
        >
          {/* Card Header Badges */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'rounded-full px-3 py-0.5 text-xs font-extrabold',
                theme.badgeBg,
                theme.badgeText,
              )}
            >
              {theme.label}
            </span>
            <span className="rounded-full border border-[#DEC9A8] bg-[#FFFBF2] px-2.5 py-0.5 text-[11px] font-bold text-[#6E5B4B]">
              {card.id}
            </span>
          </div>

          <div className="flex flex-col gap-2.5 sm:gap-3.5 [@media(max-height:500px)_and_(orientation:landscape)]:grid [@media(max-height:500px)_and_(orientation:landscape)]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] [@media(max-height:500px)_and_(orientation:landscape)]:items-center [@media(max-height:500px)_and_(orientation:landscape)]:gap-3">
            {/* Large 3:2 Artwork Area */}
            <div className="aspect-[3/2] w-full overflow-hidden rounded-2xl bg-[#FFFBF2] shadow-sm">
              <GameAssetImage
                target={
                  pendingCard.deckType === 'CHANCE'
                    ? {
                        kind: 'chance-card',
                        id: card.id as ChanceCardId,
                        category: card.category,
                      }
                    : {
                        kind: 'reward-card',
                        id: card.id as RewardCardId,
                        category: card.category,
                      }
                }
                alt={card.name}
                testId="card-revealed-artwork"
                priority
              />
            </div>

            <div className="flex flex-col gap-2.5 sm:gap-3 [@media(max-height:500px)_and_(orientation:landscape)]:gap-1.5">
              {/* Story Description */}
              <p className="text-center text-sm leading-relaxed text-[#4A3A2D] [@media(max-height:500px)_and_(orientation:landscape)]:text-xs [@media(max-height:500px)_and_(orientation:landscape)]:leading-snug">
                {variant.description}
              </p>

              {/* Dynamic Mechanical Effect Summary */}
              <div
                data-testid="card-effect-label"
                className={cn(
                  'rounded-2xl border px-3.5 py-2 text-center text-sm font-extrabold sm:py-2.5 [@media(max-height:500px)_and_(orientation:landscape)]:py-1.5 [@media(max-height:500px)_and_(orientation:landscape)]:text-xs',
                  theme.effectBg,
                )}
              >
                {variant.effectLabel}
              </div>

              {/* Action / Choice Area */}
              {variant.choices.length === 0 ? (
                <GameButton
                  variant={theme.buttonVariant}
                  size="lg"
                  data-testid="confirm-card-btn"
                  onClick={() => onConfirmCard(pendingCard.resolutionId)}
                  className="w-full py-3 text-base shadow-sm [@media(max-height:500px)_and_(orientation:landscape)]:py-2"
                >
                  <Check className="h-5 w-5" />
                  Tamam
                </GameButton>
              ) : (
                <div className="grid gap-2 sm:gap-2.5 sm:pt-0.5 [@media(max-height:500px)_and_(orientation:landscape)]:gap-1.5">
                  {variant.choices.map((opt) => {
                    const availability = getCardChoiceAvailability(opt, activePlayer);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!availability.available}
                        data-testid={`card-choice-${opt.id}`}
                        onClick={() =>
                          onSelectChoice(pendingCard.resolutionId, opt.id)
                        }
                        className={cn(
                          'flex flex-col items-start gap-0.5 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all sm:px-4 sm:py-3 [@media(max-height:500px)_and_(orientation:landscape)]:px-3 [@media(max-height:500px)_and_(orientation:landscape)]:py-1.5',
                          availability.available
                            ? 'border-[#865BB8] bg-[#FFFBF2] hover:bg-[#F4EDFC] cursor-pointer shadow-xs'
                            : 'border-[#DFCDAE] bg-[#F7F0E3] opacity-60 cursor-not-allowed',
                        )}
                      >
                        <span className="font-display text-sm font-extrabold text-[#3E3025]">
                          {opt.label}
                        </span>
                        <span className="text-xs text-[#5B493A]">
                          {availability.available
                            ? opt.effectSummary
                            : (availability.disabledReason ?? opt.effectSummary)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </GameModal>
  );
}
