'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Sparkles,
  Tag,
  Wrench,
} from 'lucide-react';
import {
  UPGRADE_CATEGORY_LABELS,
  UPGRADES_BY_ID,
} from '@/game-data/upgrades';
import {
  calculateUpgradePrice,
  canUseDiscountAbilityForStore,
  getBusinessLevelInfo,
  getPlayerBusinessAbility,
  previewUpgradeEffectiveGain,
} from '@/game-engine';
import { playGameSfx } from '@/lib/audio/game-audio-controller';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/format';
import type { GameState, UpgradeId } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

type OptionalUpgradeItemChoice = 'none' | 'coupon' | 'polish';

export function UpgradeShopModal({
  open,
  gameState,
  onBuyUpgrade,
  onSwitchToItemShop,
  onClose,
}: {
  open: boolean;
  gameState: GameState;
  onBuyUpgrade: (params: {
    offerId: string;
    discountCouponInstanceId?: string | null;
    polishItemInstanceId?: string | null;
    useBusinessAbility?: boolean;
  }) => void;
  onSwitchToItemShop: () => void;
  onClose: () => void;
}) {
  const [selectedOptional, setSelectedOptional] =
    useState<OptionalUpgradeItemChoice>('none');
  const [useAbilityDiscount, setUseAbilityDiscount] = useState(false);

  const activePlayer = gameState.players[gameState.activePlayerId];
  const canShopNow = gameState.phase === 'SHOPPING';
  const remainingQuota = Math.max(
    0,
    gameState.shop.maxPurchasesPerTurn - gameState.shop.purchasesUsedThisTurn,
  );
  const levelInfo = getBusinessLevelInfo(
    activePlayer.business.purchasedUpgrades.length,
  );

  const investmentDiscount = gameState.turnModifiers.investmentUpgradeDiscount;
  const cardUpgradeDiscount = gameState.turnModifiers.upgradeDiscount;

  const eligibleCoupon =
    !gameState.turnFlags.optionalItemUsedThisTurn
      ? activePlayer.inventory.find(
          (slot) =>
            slot !== null &&
            slot.itemId === 'indirim-kuponu' &&
            !(
              slot.acquiredSource === 'SHOP' &&
              slot.acquiredAtTurnNumber === gameState.turnFlags.turnNumber
            ),
        ) ?? null
      : null;

  const eligiblePolish =
    !gameState.turnFlags.optionalItemUsedThisTurn
      ? activePlayer.inventory.find(
          (slot) =>
            slot !== null &&
            slot.itemId === 'vitrin-cilasi' &&
            !(
              slot.acquiredSource === 'SHOP' &&
              slot.acquiredAtTurnNumber === gameState.turnFlags.turnNumber
            ),
        ) ?? null
      : null;

  const effectiveOptional: OptionalUpgradeItemChoice =
    selectedOptional === 'coupon' && eligibleCoupon !== null
      ? 'coupon'
      : selectedOptional === 'polish' && eligiblePolish !== null
        ? 'polish'
        : 'none';

  const ability = getPlayerBusinessAbility(activePlayer);
  const canUseAbilityDiscount = canUseDiscountAbilityForStore(activePlayer, 'UPGRADE');
  const abilityActive = useAbilityDiscount && canUseAbilityDiscount;

  const handleClose = () => {
    setSelectedOptional('none');
    setUseAbilityDiscount(false);
    onClose();
  };

  const handleBuy = (
    offerId: string,
    upgradeId: UpgradeId,
    finalPrice: number,
    couponUsefulHere: boolean,
    abilityUsefulHere: boolean,
  ) => {
    if (!canShopNow || remainingQuota <= 0 || activePlayer.cash < finalPrice) {
      return;
    }

    const discountCouponInstanceId =
      effectiveOptional === 'coupon' && couponUsefulHere && eligibleCoupon
        ? eligibleCoupon.instanceId
        : null;
    const polishItemInstanceId =
      effectiveOptional === 'polish' && eligiblePolish
        ? eligiblePolish.instanceId
        : null;

    onBuyUpgrade({
      offerId,
      discountCouponInstanceId,
      polishItemInstanceId,
      useBusinessAbility: abilityUsefulHere,
    });
    setSelectedOptional('none');
    setUseAbilityDiscount(false);
  };

  return (
    <GameModal
      open={open}
      onClose={handleClose}
      title="İşletme Geliştirme Mağazası"
      subtitle={
        canShopNow
          ? 'Bu tur için kalıcı geliştirme teklifleri (eşya mağazası ile ortak 1 hak)'
          : 'Geliştirme alışverişi kare etkisi çözüldükten sonra açılır'
      }
      maxWidthClass="max-w-4xl"
      containScroll
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <GameButton
            variant="cream"
            size="sm"
            data-testid="switch-to-item-shop-btn"
            onClick={() => {
              setSelectedOptional('none');
              setUseAbilityDiscount(false);
              onSwitchToItemShop();
            }}
          >
            <ArrowLeftRight className="h-4 w-4 text-[#93683F]" />
            Eşya Mağazasına Geç
          </GameButton>
          <GameButton variant="wood" onClick={handleClose}>
            Mağazadan Çık
          </GameButton>
        </div>
      }
    >
      <div data-testid="upgrade-shop-modal" className="space-y-2.5">
        {/* Dual Store Switcher & Shared Quota Summary */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[#DEC9A8] bg-[#F7F0E3] px-3 py-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 font-bold text-[#3E3025]">
            <span>Kalan Para: {formatCurrency(activePlayer.cash)}</span>
            <span>
              Geliştirmeler: {levelInfo.currentUpgrades}/{levelInfo.totalCatalogUpgrades}
            </span>
            <span data-testid="shared-purchase-quota">
              Ortak Satın Alma Hakkı: {remainingQuota}/{gameState.shop.maxPurchasesPerTurn}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {investmentDiscount > 0 && (
              <span
                data-testid="upgrade-investment-discount-badge"
                className="inline-flex items-center gap-1 rounded-full bg-[#FCE0C7] px-2.5 py-0.5 font-bold text-[#8A4414]"
              >
                <Tag className="h-3 w-3" />
                Yatırım İndirimi: -{formatCurrency(investmentDiscount)}
              </span>
            )}
            {cardUpgradeDiscount > 0 && (
              <span
                data-testid="upgrade-card-discount-badge"
                className="inline-flex items-center gap-1 rounded-full bg-[#D3EEDB] px-2.5 py-0.5 font-bold text-[#245234]"
              >
                <Tag className="h-3 w-3" />
                Kart İndirimi: -{formatCurrency(cardUpgradeDiscount)}
              </span>
            )}
          </div>
        </div>

        {/* Opt-in Signature Business Ability (Okuma Kulübü) */}
        {canShopNow && remainingQuota > 0 && canUseAbilityDiscount && (
          <label className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#DFC278] bg-[#FDF5E4] px-3 py-1.5 text-xs cursor-pointer">
            <div className="size-11 shrink-0 rounded-lg border border-[#DFC278] bg-[#FFFBF2] p-0.5">
              <GameAssetImage
                target={{ kind: 'business-ability', id: ability.id }}
                alt=""
                testId="upgrade-ability-emblem"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-[#7C5920]">
                {ability.name} Kullan (-7 PP, maçta 1 kez · Vitrin Cilası veya Kuponla eşlenebilir)
              </p>
              <p className="text-[11px] leading-tight text-[#6E5B4B]">
                Kendiliğinden uygulanmaz; toplam indirim geliştirme fiyatının yarısını aşamaz. Vazgeçerseniz harcanmaz.
              </p>
            </div>
            <input
              type="checkbox"
              data-testid="upgrade-ability-toggle"
              checked={abilityActive}
              onChange={(e) => {
                playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                setUseAbilityDiscount(e.target.checked);
              }}
              className="h-4 w-4 shrink-0 accent-[#B88D49]"
            />
          </label>
        )}

        {/* Mutually Exclusive Optional Item Selector */}
        {canShopNow &&
          remainingQuota > 0 &&
          (eligibleCoupon !== null || eligiblePolish !== null) && (
            <div className="space-y-1 rounded-2xl border border-[#C7B390] bg-[#FDF7EB] px-2.5 py-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-[#3E3025]">
                  İsteğe Bağlı Eşya Kullanımı (Tur Hakkına Dâhil · Tek Seçim)
                </p>
                {effectiveOptional !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setSelectedOptional('none')}
                    className="font-semibold text-[#7C5920] underline cursor-pointer"
                  >
                    Seçimi Kaldır
                  </button>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {eligibleCoupon && (
                  <label
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 cursor-pointer transition-colors',
                      effectiveOptional === 'coupon'
                        ? 'border-[#51725D] bg-[#EAF7EE]'
                        : 'border-[#DFCDAE] bg-[#FFFBF2]',
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-[#C7DEC9] bg-[#FFFBF2] p-0.5">
                        <GameAssetImage
                          target={{ kind: 'item', id: 'indirim-kuponu' }}
                          alt="İndirim Kuponu"
                          priority
                          className="rounded-md object-contain"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-[#245234]">
                          İndirim Kuponu (-5 PP tavan sınırı içinde)
                        </p>
                        <p className="text-[11px] leading-tight text-[#4C6D56]">
                          Toplam indirim fiyatın yarısını aşamaz; yalnızca ek tasarruf sağladığında uygulanır.
                        </p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="upgrade-optional-item"
                      data-testid="upgrade-coupon-radio"
                      checked={effectiveOptional === 'coupon'}
                      onChange={() => {
                        playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                        setSelectedOptional('coupon');
                      }}
                      className="h-4 w-4 accent-[#51725D]"
                    />
                  </label>
                )}

                {eligiblePolish && (
                  <label
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 cursor-pointer transition-colors',
                      effectiveOptional === 'polish'
                        ? 'border-[#B88D49] bg-[#FDF2D8]'
                        : 'border-[#DFCDAE] bg-[#FFFBF2]',
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-[#DFCDAE] bg-[#FFFBF2] p-0.5">
                        <GameAssetImage
                          target={{ kind: 'item', id: 'vitrin-cilasi' }}
                          alt="Vitrin Cilası"
                          priority
                          className="rounded-md object-contain"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-[#7C5920]">
                          Vitrin Cilası (+1 Ek İtibar)
                        </p>
                        <p className="text-[11px] leading-tight text-[#6E5B4B]">
                          Başarılı geliştirme alımında +1 İtibar ekler (kuponla birlikte seçilemez).
                        </p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="upgrade-optional-item"
                      data-testid="upgrade-polish-radio"
                      checked={effectiveOptional === 'polish'}
                      onChange={() => {
                        playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                        setSelectedOptional('polish');
                      }}
                      className="h-4 w-4 accent-[#B88D49]"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

        {/* Offers or Completed State */}
        {levelInfo.isAllUpgradesCompleted ? (
          <div
            data-testid="upgrade-shop-completed"
            className="flex flex-col items-center gap-2 rounded-2xl border-2 border-[#B88D49] bg-[#FDF5E4] p-6 text-center"
          >
            <Sparkles className="h-7 w-7 text-[#9A6F22]" />
            <h3 className="font-display text-lg font-bold text-[#3E3025]">
              Tüm 24 İşletme Geliştirmesi Tamamlandı!
            </h3>
            <p className="max-w-md text-xs text-[#6E5B4B]">
              Dükkânınız çarşının eksiksiz yıldız işletmesine dönüştü. Satın alma hakkınızı dilerseniz Eşya Mağazasında kullanabilirsiniz.
            </p>
          </div>
        ) : gameState.shop.upgradeOffers.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[#E5D4B7] bg-[#F7F0E3] p-4 text-sm text-[#6E5B4B]">
            <Wrench className="h-5 w-5 shrink-0 text-[#93683F]" />
            <span>
              Geliştirme teklifleri zar atıp kare etkisi çözüldüğünde hazırlanır.
            </span>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {gameState.shop.upgradeOffers.map((offer) => {
              const def = UPGRADES_BY_ID[offer.upgradeId];
              const rawPriceInfo = calculateUpgradePrice(
                def.basePrice,
                investmentDiscount,
                cardUpgradeDiscount,
                effectiveOptional === 'coupon',
                abilityActive,
              );
              const abilityUsefulHere =
                abilityActive && rawPriceInfo.abilityProvidesExtraBenefit;
              const couponUsefulHere =
                effectiveOptional === 'coupon' &&
                rawPriceInfo.couponProvidesExtraBenefit;
              const priceInfo = calculateUpgradePrice(
                def.basePrice,
                investmentDiscount,
                cardUpgradeDiscount,
                couponUsefulHere,
                abilityUsefulHere,
              );
              const effectivePrice = priceInfo.finalPrice;

              const gainPreview = previewUpgradeEffectiveGain(
                activePlayer.business,
                def.id,
              );
              const canAfford = activePlayer.cash >= effectivePrice;
              const canBuy =
                canShopNow &&
                remainingQuota > 0 &&
                !offer.purchased &&
                canAfford;

              return (
                <div
                  key={offer.offerId}
                  data-testid={`upgrade-offer-${def.id}`}
                  className={cn(
                    'flex flex-col justify-between gap-1.5 rounded-2xl border-2 p-2.5 transition-all',
                    offer.purchased
                      ? 'border-[#8AB898] bg-[#F4FAF6] opacity-75'
                      : 'border-[#D9C3A1] bg-[#FFFBF2] shadow-sm',
                  )}
                >
                  <div className="flex flex-col items-center gap-1 text-center">
                    <div className="size-16 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#F7F0E3] p-0.5 lg:size-[72px]">
                      <GameAssetImage
                        target={{
                          kind: 'upgrade',
                          id: def.id,
                          category: def.category,
                        }}
                        alt={def.name}
                        testId={`upgrade-offer-artwork-${def.id}`}
                        priority
                        className="rounded-lg object-contain"
                      />
                    </div>

                    <span className="rounded-full bg-[#EFE3CE] px-2 py-0.5 text-[10px] font-bold text-[#6D4B2B]">
                      {UPGRADE_CATEGORY_LABELS[def.category]}
                    </span>

                    <h3 className="font-display text-sm font-bold leading-tight text-[#3E3025]">
                      {def.name}
                    </h3>

                    <p className="text-[11px] font-semibold leading-tight text-[#245234]">
                      {def.effectSummary}
                    </p>

                    <p className="line-clamp-2 text-[11px] leading-tight text-[#5B493A]">
                      {def.description}
                    </p>

                    {(gainPreview.partiallyCapped ||
                      gainPreview.fullyCappedWithNoOtherEffect) && (
                      <div
                        data-testid={`upgrade-cap-note-${def.id}`}
                        className={cn(
                          'flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-[11px]',
                          gainPreview.fullyCappedWithNoOtherEffect
                            ? 'border-[#D7A49A] bg-[#FBF0ED] text-[#8E3C2D]'
                            : 'border-[#DFC278] bg-[#FDF5E4] text-[#7C5920]',
                        )}
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <div className="space-y-0.5">
                          {gainPreview.lines.map((line) => (
                            <p key={line}>{line}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Price Breakdown & Buy Button */}
                  <div className="space-y-2 border-t border-[#E5D4B7] pt-2.5">
                    <div className="space-y-0.5 text-xs">
                      <div className="flex justify-between text-[#6E5B4B]">
                        <span>Normal Fiyat</span>
                        <span
                          className={cn(
                            effectivePrice < def.basePrice && 'line-through',
                          )}
                        >
                          {formatCurrency(def.basePrice)}
                        </span>
                      </div>

                      {!offer.purchased && priceInfo.investmentDiscount > 0 && (
                        <div className="flex justify-between font-semibold text-[#8A4414]">
                          <span>Yatırım İndirimi</span>
                          <span>-{formatCurrency(priceInfo.investmentDiscount)}</span>
                        </div>
                      )}

                      {!offer.purchased && priceInfo.cardUpgradeDiscount > 0 && (
                        <div className="flex justify-between font-semibold text-[#245234]">
                          <span>Kart İndirimi</span>
                          <span>-{formatCurrency(priceInfo.cardUpgradeDiscount)}</span>
                        </div>
                      )}

                      {abilityActive && !offer.purchased && (
                        <div className="flex justify-between font-semibold text-[#7C5920]">
                          <span>{ability.name}</span>
                          <span>
                            {abilityUsefulHere
                              ? `-${formatCurrency(priceInfo.abilityDiscount)}`
                              : 'Ek fayda yok'}
                          </span>
                        </div>
                      )}

                      {effectiveOptional === 'coupon' && !offer.purchased && (
                        <div className="flex justify-between font-semibold text-[#245234]">
                          <span>İndirim Kuponu</span>
                          <span>
                            {couponUsefulHere
                              ? `-${formatCurrency(priceInfo.couponDiscount)}`
                              : 'Ek fayda yok'}
                          </span>
                        </div>
                      )}

                      {effectiveOptional === 'polish' && !offer.purchased && (
                        <div className="flex justify-between font-semibold text-[#7C5920]">
                          <span>Vitrin Cilası</span>
                          <span>+1 Ek İtibar</span>
                        </div>
                      )}

                      {offer.purchased ? (
                        typeof offer.paidPrice === 'number' ? (
                          <div
                            data-testid={`upgrade-paid-price-${def.id}`}
                            className="flex justify-between pt-0.5 text-sm font-extrabold text-[#245234]"
                          >
                            <span>Ödenen</span>
                            <span>{formatCurrency(offer.paidPrice)}</span>
                          </div>
                        ) : null
                      ) : (
                        <div className="flex justify-between pt-0.5 text-sm font-extrabold text-[#3E3025]">
                          <span>Ödenecek</span>
                          <span>{formatCurrency(effectivePrice)}</span>
                        </div>
                      )}
                    </div>

                    {offer.purchased ? (
                      <div className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#D3EEDB] text-xs font-bold text-[#245234]">
                        <Check className="h-4 w-4" />
                        Satın Alındı
                      </div>
                    ) : (
                      <GameButton
                        variant={canBuy ? 'gold' : 'cream'}
                        size="sm"
                        disabled={!canBuy}
                        data-testid={`upgrade-buy-btn-${def.id}`}
                        onClick={() =>
                          handleBuy(
                            offer.offerId,
                            def.id,
                            effectivePrice,
                            couponUsefulHere,
                            abilityUsefulHere,
                          )
                        }
                        className="w-full"
                      >
                        {!canShopNow
                          ? 'Şu An Alınamaz'
                          : remainingQuota <= 0
                            ? 'Tur Hakkı Doldu'
                            : !canAfford
                              ? 'Yetersiz Bakiye'
                              : `Geliştir (${formatCurrency(effectivePrice)})`}
                      </GameButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </GameModal>
  );
}
