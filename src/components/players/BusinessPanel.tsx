'use client';

import { Store, Wrench } from 'lucide-react';
import { resolveBusinessShowcaseSpec } from '@/game-data/assets';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { computeBusinessPassives, getBusinessLevelInfo } from '@/game-engine';
import { cn } from '@/lib/cn';
import type { GameState, PlayerState } from '@/types';
import { BusinessAbilityButton } from '../business/BusinessAbilityButton';
import { useAvailableAssets } from '../ui/AssetProvider';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { ParchmentCard } from '../ui/ParchmentCard';

function getHeadlinePassiveLabel(player: PlayerState): string {
  const passives = computeBusinessPassives(
    player.business,
    player.turnsCompleted + 1,
  );
  const badges: string[] = [];
  if (passives.effectiveIncomeTileBonus > 0) {
    badges.push(`Gelir +${passives.effectiveIncomeTileBonus} PP`);
  }
  if (passives.effectiveStartPassBonus > 0) {
    badges.push(`Başlangıç +${passives.effectiveStartPassBonus} PP`);
  }
  if (passives.expenseTileReduction > 0) {
    badges.push(`Masraf -${passives.expenseTileReduction} PP`);
  }
  if (passives.hasCashAutomation) {
    badges.push('Kasa Otomasyonu');
  }
  if (passives.hasLoyaltySystem) {
    badges.push(`Sadakat (${passives.loyaltyNextTriggerInTurns} tur)`);
  }
  if (passives.specialEventCashBonus > 0) {
    badges.push(`Etkinlik +${passives.specialEventCashBonus} PP`);
  }
  if (passives.shopItemDiscount > 0) {
    badges.push(`Eşya -${passives.shopItemDiscount} PP`);
  }
  return badges[0] ?? 'Henüz kalıcı bonus yok';
}

export function BusinessPanel({
  player,
  gameState,
  onInspectBusiness,
  onOpenUpgradeShop,
  onOpenAbilityModal,
  className,
}: {
  player: PlayerState;
  gameState?: GameState;
  onInspectBusiness: () => void;
  onOpenUpgradeShop?: () => void;
  onOpenAbilityModal?: () => void;
  className?: string;
}) {
  const availableAssets = useAvailableAssets();
  const businessDef = BUSINESSES_BY_ID[player.business.id];
  const levelInfo = getBusinessLevelInfo(player.business.purchasedUpgrades.length);
  const { isLevelSpecific } = resolveBusinessShowcaseSpec(
    player.business.id,
    levelInfo.level,
    availableAssets,
  );
  const isMones = player.id === 'mones';
  const collectionPercent = Math.round(
    (levelInfo.currentUpgrades / levelInfo.totalCatalogUpgrades) * 100,
  );
  const headlinePassive = getHeadlinePassiveLabel(player);

  return (
    <ParchmentCard
      data-testid="active-business-panel"
      className={cn(
        'flex flex-col gap-2.5 p-3.5',
        isMones ? 'border-[#51725D]/60' : 'border-[#B46E7C]/60',
        className,
      )}
    >
      {/* Business Level Artwork (falls back to own portrait only if level artwork is unavailable) */}
      <div className="flex flex-col items-center text-center">
        <div className="aspect-[364/302] w-full max-w-[168px] overflow-hidden rounded-2xl border-2 border-[#B88D49]/75 bg-[#FFFBF2] p-1 shadow-sm">
          <GameAssetImage
            target={{
              kind: 'business-level',
              id: player.business.id,
              level: levelInfo.level,
            }}
            alt={`${businessDef.name} — Seviye ${levelInfo.level}`}
            testId="business-panel-artwork"
            blendMultiply={isLevelSpecific}
            priority
            className={isLevelSpecific ? 'object-contain' : 'rounded-xl object-cover'}
          />
        </div>

        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#EFE3CE] px-2.5 py-0.5 text-[11px] font-bold text-[#6D4B2B]">
          <Store className="h-3 w-3" />
          Seviye {levelInfo.level} · {levelInfo.levelName}
        </span>

        <h3 className="font-display mt-0.5 truncate text-base font-bold text-[#3E3025]">
          {businessDef.name}
        </h3>

        <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6E5B4B]">
          {businessDef.description}
        </p>
      </div>

      {/* Next-level & 24/24 Collection Progress */}
      <div className="space-y-2 rounded-2xl border border-[#E2D0B3] bg-[#F7F0E3] p-2.5">
        {!levelInfo.isMaxLevel && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#3E3025]">
              <span>Sonraki Seviye</span>
              <span className="text-[#7C5920]">
                {levelInfo.remainingForNextLevel} geliştirme kaldı
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DFCDAE]">
              <div
                className="h-full rounded-full bg-[#B88D49] transition-all"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#3E3025]">
            <span>Geliştirme</span>
            <span className="text-[#245234]">
              {levelInfo.isAllUpgradesCompleted
                ? 'Tamamlanmış İşletme (24/24)'
                : `${levelInfo.currentUpgrades}/${levelInfo.totalCatalogUpgrades}`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DFCDAE]">
            <div
              className="h-full rounded-full bg-[#51725D] transition-all"
              style={{ width: `${collectionPercent}%` }}
            />
          </div>
        </div>

        <p className="truncate text-[11px] font-semibold text-[#245234]">
          {headlinePassive}
        </p>
      </div>

      <BusinessAbilityButton
        player={player}
        gameState={gameState}
        onOpenAbilityModal={onOpenAbilityModal}
      />

      <div className="grid gap-1.5">
        {onOpenUpgradeShop && (
          <GameButton
            variant="gold"
            size="sm"
            onClick={onOpenUpgradeShop}
            data-testid="panel-open-upgrade-shop-btn"
            className="w-full"
          >
            <Wrench className="h-3.5 w-3.5" />
            Geliştirmeler
          </GameButton>
        )}

        <GameButton
          variant="cream"
          size="sm"
          onClick={onInspectBusiness}
          data-testid="inspect-business-btn"
          className="w-full"
        >
          İşletmeyi İncele
        </GameButton>
      </div>
    </ParchmentCard>
  );
}
