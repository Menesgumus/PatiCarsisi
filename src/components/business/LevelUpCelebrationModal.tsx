'use client';

import { ArrowRight, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { resolveBusinessShowcaseSpec } from '@/game-data/assets';
import { useEffectiveReducedMotion } from '@/hooks/use-reduced-motion';
import type { BusinessId, UpgradeCategory, UpgradeId } from '@/types';
import { useAvailableAssets } from '../ui/AssetProvider';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export interface LevelUpCelebrationPayload {
  businessId: BusinessId;
  businessName: string;
  previousLevel: number;
  newLevel: number;
  newLevelName: string;
  upgradeName: string;
  upgradeId?: UpgradeId;
  upgradeCategory?: UpgradeCategory;
  totalUpgrades: number;
}

export function LevelUpCelebrationModal({
  celebration,
  onClose,
}: {
  celebration: LevelUpCelebrationPayload | null;
  onClose: () => void;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const availableAssets = useAvailableAssets();
  if (!celebration) return null;

  const previousShowcase = resolveBusinessShowcaseSpec(
    celebration.businessId,
    celebration.previousLevel,
    availableAssets,
  );
  const nextShowcase = resolveBusinessShowcaseSpec(
    celebration.businessId,
    celebration.newLevel,
    availableAssets,
  );
  const canCompareLevels =
    previousShowcase.isLevelSpecific && nextShowcase.isLevelSpecific;

  return (
    <GameModal
      open
      onClose={onClose}
      title="İşletme Seviye Atladı!"
      subtitle={`${celebration.businessName} · Seviye ${celebration.newLevel}`}
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex justify-center">
          <GameButton
            variant="gold"
            size="md"
            data-testid="level-up-close-btn"
            onClick={onClose}
          >
            Harika! Devam Et
          </GameButton>
        </div>
      }
    >
      <motion.div
        data-testid="level-up-celebration-modal"
        initial={reducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
        animate={reducedMotion ? undefined : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="space-y-4 text-center"
      >
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2D8] px-3.5 py-1 text-xs font-extrabold text-[#8A621C]">
          <Sparkles className="h-4 w-4" />
          Seviye {celebration.previousLevel} → Seviye {celebration.newLevel} ({celebration.newLevelName})
        </div>

        {canCompareLevels ? (
          <div className="flex items-center justify-center gap-3">
            <div className="flex flex-col items-center gap-1">
              <div className="aspect-[364/302] w-28 overflow-hidden rounded-2xl border border-[#DFCDAE] bg-[#FFFBF2] p-1 opacity-80">
                <GameAssetImage
                  target={{
                    kind: 'business-level',
                    id: celebration.businessId,
                    level: celebration.previousLevel,
                  }}
                  alt={`${celebration.businessName} — Seviye ${celebration.previousLevel}`}
                  testId="level-up-prev-artwork"
                  blendMultiply
                  priority
                  className="object-contain"
                />
              </div>
              <span className="text-[11px] font-semibold text-[#6E5B4B]">
                Önceki Görünüm
              </span>
            </div>

            <ArrowRight className="h-5 w-5 shrink-0 text-[#B88D49]" />

            <div className="flex flex-col items-center gap-1">
              <div className="aspect-[364/302] w-36 overflow-hidden rounded-2xl border-2 border-[#B88D49] bg-[#FFFBF2] p-1 ring-3 ring-[#E8BC61]/50 shadow-md">
                <GameAssetImage
                  target={{
                    kind: 'business-level',
                    id: celebration.businessId,
                    level: celebration.newLevel,
                  }}
                  alt={`${celebration.businessName} — Seviye ${celebration.newLevel}`}
                  testId="level-up-new-artwork"
                  blendMultiply
                  priority
                  className="object-contain"
                />
              </div>
              <span className="text-xs font-bold text-[#7C5920]">
                Yeni Seviye {celebration.newLevel}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="aspect-[364/302] w-40 overflow-hidden rounded-2xl border-2 border-[#B88D49] bg-[#FFFBF2] p-1 ring-3 ring-[#E8BC61]/50 shadow-md">
              <GameAssetImage
                target={{
                  kind: 'business-portrait',
                  id: celebration.businessId,
                }}
                alt={celebration.businessName}
                testId="level-up-new-artwork"
                className="rounded-xl object-cover"
              />
            </div>
            <p className="text-xs font-semibold text-[#6E5B4B]">
              Yeni Seviye Çerçevesi Açıldı: {celebration.newLevelName}
            </p>
          </div>
        )}

        <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#DFCDAE] bg-[#F7F0E3] px-3.5 py-2.5 text-left text-xs text-[#3E3025]">
          {celebration.upgradeId && celebration.upgradeCategory && (
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#FFFBF2] p-0.5">
              <GameAssetImage
                target={{
                  kind: 'upgrade',
                  id: celebration.upgradeId,
                  category: celebration.upgradeCategory,
                }}
                alt={celebration.upgradeName}
                testId="level-up-upgrade-artwork"
                priority
                className="rounded-lg object-contain"
              />
            </div>
          )}
          <div className={celebration.upgradeId ? 'min-w-0' : 'text-center'}>
            <p className="font-bold">
              Alınan Geliştirme: {celebration.upgradeName}
            </p>
            <p className="mt-0.5 text-[#6E5B4B]">
              Toplam Geliştirme Sayısı: {celebration.totalUpgrades} / 24
            </p>
          </div>
        </div>
      </motion.div>
    </GameModal>
  );
}
