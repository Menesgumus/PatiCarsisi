'use client';

import { useState } from 'react';
import { ArrowLeftRight, Check, ShoppingBag, Tag } from 'lucide-react';
import { ITEMS_BY_ID } from '@/game-data/items';
import {
  calculateShopItemPrice,
  canUseDiscountAbilityForStore,
  computeBusinessPassives,
  getPlayerBusinessAbility,
} from '@/game-engine';
import { playGameSfx } from '@/lib/audio/game-audio-controller';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/format';
import type { GameState, ItemId } from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';
import { FullInventoryReplaceModal } from './FullInventoryReplaceModal';

export function ShopModal({
  open,
  gameState,
  onBuyItem,
  onSwitchToUpgradeShop,
  onClose,
}: {
  open: boolean;
  gameState: GameState;
  onBuyItem: (params: {
    offerId: string;
    couponInstanceId?: string | null;
    replaceInstanceId?: string | null;
    useBusinessAbility?: boolean;
  }) => void;
  onSwitchToUpgradeShop?: () => void;
  onClose: () => void;
}) {
  const [useCoupon, setUseCoupon] = useState(false);
  const [useAbilityDiscount, setUseAbilityDiscount] = useState(false);
  const [pendingReplace, setPendingReplace] = useState<{
    offerId: string;
    itemId: ItemId;
    finalPrice: number;
    useAbility: boolean;
  } | null>(null);

  const activePlayer = gameState.players[gameState.activePlayerId];
  const canShopNow = gameState.phase === 'SHOPPING';
  const remainingQuota = Math.max(
    0,
    gameState.shop.maxPurchasesPerTurn - gameState.shop.purchasesUsedThisTurn,
  );
  const usedSlots = activePlayer.inventory.filter((s) => s !== null).length;
  const isInventoryFull = usedSlots >= activePlayer.inventory.length;
  const marketDiscount = gameState.turnModifiers.marketItemDiscount;
  const cardDiscount = gameState.turnModifiers.cardItemDiscount;
  const permanentItemDiscount = computeBusinessPassives(
    activePlayer.business,
    activePlayer.turnsCompleted + 1,
  ).shopItemDiscount;

  const eligibleCoupon =
    !gameState.turnFlags.optionalItemUsedThisTurn
      ? activePlayer.inventory.find(
          (slot) =>
            slot !== null &&
            slot.itemId === 'pazar-kuponu' &&
            !(
              slot.acquiredSource === 'SHOP' &&
              slot.acquiredAtTurnNumber === gameState.turnFlags.turnNumber
            ),
        ) ?? null
      : null;

  const couponActive = useCoupon && eligibleCoupon !== null;
  const ability = getPlayerBusinessAbility(activePlayer);
  const canUseAbilityDiscount = canUseDiscountAbilityForStore(activePlayer, 'SHOP');
  const abilityActive = useAbilityDiscount && canUseAbilityDiscount;

  const handleAttemptBuy = (
    offerId: string,
    itemId: ItemId,
    finalPrice: number,
    couponActuallyUsed: boolean,
    abilityActuallyUsed: boolean,
  ) => {
    if (!canShopNow || remainingQuota <= 0 || activePlayer.cash < finalPrice) return;
    const couponId = couponActuallyUsed && eligibleCoupon ? eligibleCoupon.instanceId : null;

    // Coupon frees its own slot, whereas business discount ability does NOT free a slot
    if (isInventoryFull && couponId === null) {
      setPendingReplace({
        offerId,
        itemId,
        finalPrice,
        useAbility: abilityActuallyUsed,
      });
      return;
    }

    onBuyItem({
      offerId,
      couponInstanceId: couponId,
      useBusinessAbility: abilityActuallyUsed,
    });
    setUseCoupon(false);
    setUseAbilityDiscount(false);
  };

  return (
    <>
      <GameModal
        open={open}
        onClose={() => {
          setUseCoupon(false);
          setUseAbilityDiscount(false);
          setPendingReplace(null);
          onClose();
        }}
        title="Çarşı Mağazası"
        subtitle={
          canShopNow
            ? 'Bu tur için 3 eşya teklifi (her turda en fazla 1 satın alma)'
            : 'Alışveriş kare etkisi çözüldükten sonra açılır'
        }
        maxWidthClass="max-w-3xl"
        containScroll
        footer={
          <div
            data-testid="item-shop-footer-actions"
            className="flex flex-wrap items-center justify-between gap-2 max-[399px]:gap-1"
          >
            {onSwitchToUpgradeShop ? (
              <GameButton
                variant="cream"
                size="sm"
                data-testid="switch-to-upgrade-shop-btn"
                className="max-[399px]:min-h-11 max-[399px]:gap-1 max-[399px]:px-2 max-[399px]:text-xs"
                onClick={() => {
                  setUseCoupon(false);
                  setUseAbilityDiscount(false);
                  setPendingReplace(null);
                  onSwitchToUpgradeShop();
                }}
              >
                <ArrowLeftRight className="h-4 w-4 text-[#93683F]" />
                Geliştirme Mağazasına Geç
              </GameButton>
            ) : (
              <span />
            )}
            <GameButton
              variant="wood"
              className="max-[399px]:px-2 max-[399px]:text-xs"
              onClick={() => {
                setUseCoupon(false);
                setUseAbilityDiscount(false);
                setPendingReplace(null);
                onClose();
              }}
            >
              Mağazadan Çık
            </GameButton>
          </div>
        }
      >
        <div data-testid="shop-modal" className="space-y-4">
          {/* Status Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DEC9A8] bg-[#F7F0E3] px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-bold text-[#3E3025]">
              <span>Kalan Para: {formatCurrency(activePlayer.cash)}</span>
              <span>
                Envanter: {usedSlots}/{activePlayer.inventory.length}
              </span>
              <span>
                Satın Alma Hakkı: {remainingQuota}/{gameState.shop.maxPurchasesPerTurn}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {marketDiscount > 0 && (
                <span
                  data-testid="shop-market-discount-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#FCE0C7] px-2.5 py-0.5 font-bold text-[#8A4414]"
                >
                  <Tag className="h-3 w-3" />
                  Pazar İndirimi: -{formatCurrency(marketDiscount)}
                </span>
              )}
              {cardDiscount > 0 && (
                <span
                  data-testid="shop-card-discount-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#D3EEDB] px-2.5 py-0.5 font-bold text-[#245234]"
                >
                  <Tag className="h-3 w-3" />
                  Kart İndirimi: -{formatCurrency(cardDiscount)}
                </span>
              )}
              {permanentItemDiscount > 0 && (
                <span
                  data-testid="shop-permanent-discount-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#EFE3CE] px-2.5 py-0.5 font-bold text-[#6D4B2B]"
                >
                  <Tag className="h-3 w-3" />
                  Özel Ambalaj: -{formatCurrency(permanentItemDiscount)}
                </span>
              )}
            </div>
          </div>

          {/* Opt-in Business Discount Ability (Özel Tasarım) */}
          {canUseAbilityDiscount && canShopNow && remainingQuota > 0 && (
            <label className="flex items-center justify-between gap-3 rounded-2xl border border-[#DFC278] bg-[#FDF5E4] px-3.5 py-2.5 text-xs cursor-pointer">
              <div className="size-11 shrink-0 rounded-lg border border-[#DFC278] bg-[#FFFBF2] p-0.5">
                <GameAssetImage
                  target={{ kind: 'business-ability', id: ability.id }}
                  alt=""
                  testId="shop-ability-emblem"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-[#7C5920]">
                  {ability.name} Kullan (-7 PP, maçta 1 kez · toplam indirim fiyatın yarısını aşamaz)
                </p>
                <p className="text-[#6E5B4B]">
                  Kendiliğinden uygulanmaz; yalnızca seçili satın alma onaylandığında ve ek indirim sağladığında harcanır. Envanter yuvası boşaltmaz.
                </p>
              </div>
              <input
                type="checkbox"
                data-testid="shop-ability-toggle"
                checked={abilityActive}
                onChange={(e) => {
                  playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                  setUseAbilityDiscount(e.target.checked);
                }}
                className="h-5 w-5 shrink-0 accent-[#B88D49]"
              />
            </label>
          )}

          {/* Optional Pazar Kuponu Toggle */}
          {eligibleCoupon && canShopNow && remainingQuota > 0 && (
            <label className="flex items-center justify-between gap-3 rounded-2xl border border-[#8AB898] bg-[#EAF7EE] px-3.5 py-2.5 text-xs cursor-pointer">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#8AB898] bg-[#FFFBF2] p-0.5">
                  <GameAssetImage
                    target={{ kind: 'item', id: 'pazar-kuponu' }}
                    alt="Pazar Kuponu"
                    priority
                    className="rounded-md object-contain"
                  />
                </div>
                <div>
                  <p className="font-bold text-[#245234]">
                    Pazar Kuponu Kullan (+4 PP indirim, toplam indirim fiyatın yarısını aşamaz)
                  </p>
                  <p className="text-[#3B6B4A]">
                    Yalnızca ek indirim sağlayan ürünlerde satın alma sırasında tüketilir.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                data-testid="shop-coupon-toggle"
                checked={couponActive}
                onChange={(e) => {
                  playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                  setUseCoupon(e.target.checked);
                }}
                className="h-5 w-5 accent-[#51725D]"
              />
            </label>
          )}

          {/* Shop Offers */}
          {gameState.shop.offers.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[#E5D4B7] bg-[#F7F0E3] p-4 text-sm text-[#6E5B4B]">
              <ShoppingBag className="h-5 w-5 shrink-0 text-[#93683F]" />
              <span>
                Mağaza teklifleri zar atıp kare etkisi çözüldüğünde oluşturulur.
              </span>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {gameState.shop.offers.map((offer) => {
                const def = ITEMS_BY_ID[offer.itemId];
                const rawPriceInfo = calculateShopItemPrice(
                  def.price,
                  marketDiscount,
                  couponActive,
                  cardDiscount,
                  permanentItemDiscount,
                  abilityActive,
                );
                const abilityUsefulHere =
                  abilityActive && rawPriceInfo.abilityProvidesExtraBenefit;
                const couponUsefulHere =
                  couponActive && rawPriceInfo.couponProvidesExtraBenefit;
                const priceInfo = calculateShopItemPrice(
                  def.price,
                  marketDiscount,
                  couponUsefulHere,
                  cardDiscount,
                  permanentItemDiscount,
                  abilityUsefulHere,
                );
                const effectivePrice = priceInfo.finalPrice;

                const canAfford = activePlayer.cash >= effectivePrice;
                const canBuy =
                  canShopNow &&
                  remainingQuota > 0 &&
                  !offer.purchased &&
                  canAfford;

                return (
                  <div
                    key={offer.offerId}
                    data-testid={`shop-offer-${def.id}`}
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-2xl border-2 p-3.5 transition-all',
                      offer.purchased
                        ? 'border-[#8AB898] bg-[#F4FAF6] opacity-75'
                        : 'border-[#D9C3A1] bg-[#FFFBF2] shadow-sm',
                    )}
                  >
                    <div className="flex flex-col items-center gap-2 text-center">
                      <div className="h-20 w-20 overflow-hidden rounded-2xl border border-[#D4BEA0] bg-[#F7F0E3] p-0.5">
                        <GameAssetImage
                          target={{ kind: 'item', id: def.id }}
                          alt={def.name}
                          priority
                          className="rounded-xl object-contain"
                        />
                      </div>

                      <span className="rounded-full bg-[#EFE3CE] px-2.5 py-0.5 text-[10px] font-bold text-[#6D4B2B]">
                        {def.usageWindowLabel}
                      </span>

                      <h3 className="font-display text-base font-bold text-[#3E3025]">
                        {def.name}
                      </h3>

                      <p className="text-xs leading-snug text-[#5B493A]">
                        {def.description}
                      </p>
                    </div>

                    {/* Price Breakdown & Buy Button */}
                    <div className="space-y-2 border-t border-[#E5D4B7] pt-2.5">
                      <div className="space-y-0.5 text-xs">
                        <div className="flex justify-between text-[#6E5B4B]">
                          <span>Normal Fiyat</span>
                          <span
                            className={cn(
                              effectivePrice < def.price && 'line-through',
                            )}
                          >
                            {formatCurrency(def.price)}
                          </span>
                        </div>

                        {!offer.purchased && priceInfo.marketDiscount > 0 && (
                          <div className="flex justify-between font-semibold text-[#8A4414]">
                            <span>Pazar İndirimi</span>
                            <span>-{formatCurrency(priceInfo.marketDiscount)}</span>
                          </div>
                        )}

                        {!offer.purchased && priceInfo.cardDiscount > 0 && (
                          <div className="flex justify-between font-semibold text-[#245234]">
                            <span>Kart İndirimi</span>
                            <span>-{formatCurrency(priceInfo.cardDiscount)}</span>
                          </div>
                        )}

                        {!offer.purchased && priceInfo.permanentItemDiscount > 0 && (
                          <div className="flex justify-between font-semibold text-[#6D4B2B]">
                            <span>Özel Ambalaj</span>
                            <span>-{formatCurrency(priceInfo.permanentItemDiscount)}</span>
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

                        {couponActive && !offer.purchased && (
                          <div className="flex justify-between font-semibold text-[#245234]">
                            <span>Kupon Ek İndirimi</span>
                            <span>
                              {couponUsefulHere
                                ? `-${formatCurrency(priceInfo.couponDiscount)}`
                                : 'Ek fayda yok'}
                            </span>
                          </div>
                        )}

                        {offer.purchased ? (
                          typeof offer.paidPrice === 'number' ? (
                            <div
                              data-testid={`shop-paid-price-${def.id}`}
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
                          data-testid={`shop-buy-btn-${def.id}`}
                          onClick={() =>
                            handleAttemptBuy(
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
                                : `Satın Al (${formatCurrency(effectivePrice)})`}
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

      <FullInventoryReplaceModal
        open={pendingReplace !== null}
        newItemId={pendingReplace?.itemId ?? null}
        finalPrice={pendingReplace?.finalPrice ?? 0}
        inventory={activePlayer.inventory}
        onCancel={() => {
          playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
          setPendingReplace(null);
        }}
        onSelectReplace={(replaceInstanceId) => {
          if (!pendingReplace) return;
          onBuyItem({
            offerId: pendingReplace.offerId,
            couponInstanceId: null,
            replaceInstanceId,
            useBusinessAbility: pendingReplace.useAbility,
          });
          setPendingReplace(null);
          setUseCoupon(false);
          setUseAbilityDiscount(false);
        }}
      />
    </>
  );
}
