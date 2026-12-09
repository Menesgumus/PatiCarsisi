'use client';

import { Award, CheckCircle2, Coins, Shield, Sparkles, Store, Wrench } from 'lucide-react';
import {
  resolveBusinessInteriorSpec,
  resolveBusinessShowcaseSpec,
} from '@/game-data/assets';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { UPGRADE_CATEGORY_LABELS, UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  computeBusinessPassives,
  getBusinessLevelInfo,
  getScoreBreakdown,
} from '@/game-engine';
import { formatCurrency } from '@/lib/format';
import type { GameState, PlayerState } from '@/types';
import { BusinessAbilityButton } from './BusinessAbilityButton';
import { useAvailableAssets } from '../ui/AssetProvider';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function BusinessDetailsModal({
  open,
  player,
  gameState,
  isActivePlayer = true,
  onOpenUpgradeShop,
  onOpenAbilityModal,
  onClose,
}: {
  open: boolean;
  player: PlayerState;
  gameState?: GameState;
  isActivePlayer?: boolean;
  onOpenUpgradeShop?: () => void;
  onOpenAbilityModal?: () => void;
  onClose: () => void;
}) {
  const businessDef = BUSINESSES_BY_ID[player.business.id];
  const levelInfo = getBusinessLevelInfo(player.business.purchasedUpgrades.length);
  const score = getScoreBreakdown(player);
  const currentPersonalTurn = isActivePlayer
    ? player.turnsCompleted + 1
    : Math.max(1, player.turnsCompleted);
  const passives = computeBusinessPassives(player.business, currentPersonalTurn);

  const availableAssets = useAvailableAssets();
  const showcase = resolveBusinessShowcaseSpec(
    player.business.id,
    levelInfo.level,
    availableAssets,
  );
  const interior = resolveBusinessInteriorSpec(player.business.id);
  const collectionPercent = Math.round(
    (levelInfo.currentUpgrades / levelInfo.totalCatalogUpgrades) * 100,
  );

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title={`${businessDef.name} — İşletme Detayı`}
      subtitle={`Seviye ${levelInfo.level} · ${levelInfo.levelName}`}
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {onOpenUpgradeShop ? (
            <GameButton
              variant="gold"
              size="sm"
              data-testid="details-open-upgrade-shop-btn"
              onClick={() => {
                onClose();
                onOpenUpgradeShop();
              }}
            >
              <Wrench className="h-4 w-4" />
              Geliştirme Mağazası
            </GameButton>
          ) : (
            <span />
          )}
          <GameButton variant="wood" onClick={onClose}>
            Kapat
          </GameButton>
        </div>
      }
    >
      <div data-testid="business-details-modal" className="space-y-4">
        {/* Authentic Showcase & Interior Preview */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col items-center rounded-2xl border border-[#D4BEA0] bg-[#FFFBF2] p-3 text-center">
            <div className="aspect-[364/302] w-full max-w-[210px] overflow-hidden rounded-xl border border-[#DFCDAE] bg-[#F7F0E3] p-1">
              <GameAssetImage
                target={{
                  kind: 'business-level',
                  id: player.business.id,
                  level: levelInfo.level,
                }}
                alt={`${businessDef.name} — Seviye ${levelInfo.level}`}
                testId="business-details-artwork"
                blendMultiply={showcase.isLevelSpecific}
                className={showcase.isLevelSpecific ? 'object-contain' : 'rounded-lg object-cover'}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE3CE] px-2.5 py-0.5 text-[11px] font-bold text-[#6D4B2B]">
                <Store className="h-3 w-3" />
                Seviye {levelInfo.level} · {levelInfo.levelName}
              </span>
              {levelInfo.isAllUpgradesCompleted && (
                <span
                  data-testid="completed-business-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#D3EEDB] px-2.5 py-0.5 text-[11px] font-bold text-[#245234]"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Tamamlanmış İşletme
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center justify-between rounded-2xl border border-[#D4BEA0] bg-[#FFFBF2] p-3 text-center">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#DFCDAE] bg-[#F7F0E3] p-1">
              <GameAssetImage
                target={{ kind: 'business-interior', id: player.business.id }}
                alt={`${businessDef.name} iç mekânı`}
                className="rounded-lg object-cover"
              />
            </div>
            <p className="mt-2 text-xs text-[#6E5B4B]">
              {interior.isGenericInterior
                ? `${businessDef.name} için sıcak çarşı içi atölye atmosferi.`
                : 'Pati Kafe iç mekân düzeni ve servis alanı.'}
            </p>
          </div>
        </div>

        {/* Two Distinct Progress Indicators + Separate Financial Summary */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2.5 rounded-2xl border border-[#DFCDAE] bg-[#F7F0E3] p-3">
            {!levelInfo.isMaxLevel && (
              <div data-testid="next-level-progress-section" className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-[#3E3025]">
                  <span>Sonraki Seviye (Seviye {levelInfo.level + 1})</span>
                  <span className="text-[#7C5920]">
                    {levelInfo.remainingForNextLevel} geliştirme kaldı
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#DFCDAE]">
                  <div
                    className="h-full rounded-full bg-[#B88D49]"
                    style={{ width: `${levelInfo.progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div data-testid="business-collection-progress" className="space-y-1">
              <div className="flex justify-between text-xs font-bold text-[#3E3025]">
                <span>Toplam İşletme Koleksiyonu</span>
                <span className="text-[#245234]">
                  {levelInfo.currentUpgrades} / {levelInfo.totalCatalogUpgrades}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#DFCDAE]">
                <div
                  className="h-full rounded-full bg-[#51725D]"
                  style={{ width: `${collectionPercent}%` }}
                />
              </div>
            </div>

            <BusinessAbilityButton
              player={player}
              gameState={gameState}
              isActivePlayer={isActivePlayer}
              onOpenAbilityModal={
                onOpenAbilityModal
                  ? () => {
                      onClose();
                      onOpenAbilityModal();
                    }
                  : undefined
              }
            />
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#DFCDAE] bg-[#FFFBF2] p-3 text-center">
            <div className="rounded-xl bg-[#F7F0E3] p-2">
              <p className="text-[10px] font-bold uppercase text-[#7A6552]">
                Toplam Yatırım
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[#3E3025]">
                {formatCurrency(score.totalUpgradeInvestment)}
              </p>
            </div>
            <div className="rounded-xl bg-[#EAF5ED] p-2">
              <p className="text-[10px] font-bold uppercase text-[#3B6B4A]">
                İşletme Değeri
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[#245234]">
                {score.businessValue} puan
              </p>
              <p className="text-[10px] text-[#4B7458]">%60 yatırım</p>
            </div>
            <div className="rounded-xl bg-[#FDF5E4] p-2">
              <p className="text-[10px] font-bold uppercase text-[#8A621C]">
                Anlık Skor
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[#7C5920]">
                {score.totalScore} puan
              </p>
            </div>
          </div>
        </div>

        {/* Active Permanent Passives Summary */}
        <div
          data-testid="business-passives-panel"
          className="space-y-2 rounded-2xl border border-[#C6DEC9] bg-[#EAF5ED] p-3"
        >
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#245234]">
            <Sparkles className="h-4 w-4" />
            <span>Aktif Kalıcı Bonuslar</span>
          </div>

          <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl bg-[#FFFBF2] px-2.5 py-2">
              <span className="text-[#6E5B4B]">Gelir Kareleri</span>
              <p className="font-bold text-[#245234]">
                +{passives.effectiveIncomeTileBonus} / 6 PP
                {passives.incomeBonusCapped && ' (Tavan)'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFFBF2] px-2.5 py-2">
              <span className="text-[#6E5B4B]">Başlangıç Geçişi</span>
              <p className="font-bold text-[#245234]">
                +{passives.effectiveStartPassBonus} / 6 PP
                {passives.startPassBonusCapped && ' (Tavan)'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFFBF2] px-2.5 py-2">
              <span className="text-[#6E5B4B]">Masraf İndirimi</span>
              <p className="font-bold text-[#245234]">
                -{passives.expenseTileReduction} PP (Kare)
              </p>
            </div>

            <div className="rounded-xl bg-[#FFFBF2] px-2.5 py-2">
              <span className="text-[#6E5B4B]">Eşya Mağazası İndirimi</span>
              <p className="font-bold text-[#245234]">
                {passives.shopItemDiscount > 0
                  ? `-${passives.shopItemDiscount} PP kalıcı`
                  : 'Yok'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFFBF2] px-2.5 py-2">
              <span className="text-[#6E5B4B]">Tur Başı Geliri</span>
              <p className="font-bold text-[#245234]">
                {passives.hasCashAutomation
                  ? passives.turnStartCashBonus > 0
                    ? `+${passives.turnStartCashBonus} PP aktif`
                    : 'Sonraki kişisel turdan +1 PP'
                  : 'Yok'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFFBF2] px-2.5 py-2">
              <span className="text-[#6E5B4B]">Sadakat & Etkinlik</span>
              <p className="font-bold text-[#245234]">
                {passives.hasLoyaltySystem
                  ? `İtibar: ${passives.loyaltyNextTriggerInTurns} tur kaldı`
                  : 'Sadakat yok'}
                {passives.specialEventCashBonus > 0 &&
                  ` · Etkinlik +${passives.specialEventCashBonus} PP`}
              </p>
            </div>
          </div>
        </div>

        {/* Purchased Upgrades List (without technical U01-U24 IDs) */}
        <div className="space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#5B493A]">
            <Award className="h-4 w-4 text-[#93683F]" />
            Satın Alınmış Geliştirmeler ({player.business.purchasedUpgrades.length})
          </h4>

          {player.business.purchasedUpgrades.length === 0 ? (
            <div className="flex items-center gap-2 rounded-2xl border border-[#DFCDAE] bg-[#F7F0E3] p-3 text-xs text-[#6E5B4B]">
              <Shield className="h-4 w-4 shrink-0 text-[#93683F]" />
              <span>
                Henüz işletme geliştirmesi alınmadı. Çarşı turunuzda Geliştirme Mağazasını açarak yatırım yapabilirsiniz.
              </span>
            </div>
          ) : (
            <div
              data-testid="purchased-upgrades-list"
              className="grid gap-2 sm:grid-cols-2"
            >
              {player.business.purchasedUpgrades.map((record) => {
                const def = UPGRADES_BY_ID[record.upgradeId];
                return (
                  <div
                    key={record.upgradeId}
                    className="flex items-center gap-2.5 rounded-xl border border-[#DEC9A8] bg-[#FFFBF2] p-2.5"
                  >
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#DFCDAE] bg-[#F7F0E3] p-0.5">
                      <GameAssetImage
                        target={{
                          kind: 'upgrade',
                          id: def.id,
                          category: def.category,
                        }}
                        alt={def.name}
                        priority
                        className="rounded-lg object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-xs font-bold text-[#3E3025]">
                          {def.name}
                        </p>
                        <span className="shrink-0 rounded-full bg-[#EFE3CE] px-2 py-0.5 text-[10px] font-bold text-[#6D4B2B]">
                          {UPGRADE_CATEGORY_LABELS[def.category]}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#245234]">
                        {def.effectSummary}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#6E5B4B]">
                        <Coins className="h-3 w-3 text-[#93683F]" />
                        Ödenen: {formatCurrency(record.paidPrice)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </GameModal>
  );
}
