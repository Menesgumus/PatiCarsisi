'use client';

import { AlertCircle, CheckCircle2, Sparkles, Store, Tag, Wrench } from 'lucide-react';
import { resolveBusinessShowcaseSpec } from '@/game-data/assets';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import {
  evaluateResourceAbilityUsability,
  getBusinessLevelInfo,
  getPlayerBusinessAbility,
} from '@/game-engine';
import { formatCurrency } from '@/lib/format';
import type { GameState, PlayerState } from '@/types';
import { useAvailableAssets } from '../ui/AssetProvider';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

export function BusinessAbilityModal({
  open,
  gameState,
  player,
  onUseResourceAbility,
  onOpenShop,
  onOpenUpgradeShop,
  onClose,
}: {
  open: boolean;
  gameState: GameState;
  player: PlayerState;
  onUseResourceAbility: () => void;
  onOpenShop?: () => void;
  onOpenUpgradeShop?: () => void;
  onClose: () => void;
}) {
  const availableAssets = useAvailableAssets();
  const businessDef = BUSINESSES_BY_ID[player.business.id];
  const levelInfo = getBusinessLevelInfo(player.business.purchasedUpgrades.length);
  const showcase = resolveBusinessShowcaseSpec(
    player.business.id,
    levelInfo.level,
    availableAssets,
  );
  const ability = getPlayerBusinessAbility(player);
  const { abilityUsed } = player.business.signatureAbility;
  const isResourceAbility = ability.effectType === 'GAIN_RESOURCES';
  const usability = isResourceAbility
    ? evaluateResourceAbilityUsability(gameState, player.id)
    : null;

  const remainingQuota = Math.max(
    0,
    gameState.shop.maxPurchasesPerTurn - gameState.shop.purchasesUsedThisTurn,
  );
  const canJumpToStore =
    !abilityUsed &&
    !isResourceAbility &&
    gameState.activePlayerId === player.id &&
    gameState.phase === 'SHOPPING' &&
    remainingQuota > 0;

  const cashDelta =
    ability.effectType === 'GAIN_RESOURCES' && 'cash' in ability.effectParams
      ? ability.effectParams.cash
      : 0;
  const repDelta =
    ability.effectType === 'GAIN_RESOURCES' && 'reputation' in ability.effectParams
      ? ability.effectParams.reputation
      : 0;

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title={`${ability.name} — İşletme Yeteneği`}
      subtitle={`${businessDef.name} · Maç başına 1 kez`}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <GameButton
            variant="cream"
            data-testid="cancel-business-ability-btn"
            onClick={onClose}
          >
            {isResourceAbility && usability?.usable ? 'Vazgeç' : 'Kapat'}
          </GameButton>

          {isResourceAbility && !abilityUsed && (
            <GameButton
              variant="gold"
              disabled={!usability?.usable}
              data-testid="confirm-use-business-ability-btn"
              onClick={() => {
                onUseResourceAbility();
                onClose();
              }}
            >
              <Sparkles className="h-4 w-4" />
              Yeteneği Kullan ({ability.shortEffectLabel})
            </GameButton>
          )}

          {!isResourceAbility &&
            canJumpToStore &&
            ability.effectType === 'SHOP_ITEM_DISCOUNT' &&
            onOpenShop && (
              <GameButton
                variant="gold"
                data-testid="ability-open-store-btn"
                onClick={() => {
                  onClose();
                  onOpenShop();
                }}
              >
                <Store className="h-4 w-4" />
                Eşya Mağazasını Aç
              </GameButton>
            )}

          {!isResourceAbility &&
            canJumpToStore &&
            ability.effectType === 'UPGRADE_DISCOUNT' &&
            onOpenUpgradeShop && (
              <GameButton
                variant="gold"
                data-testid="ability-open-store-btn"
                onClick={() => {
                  onClose();
                  onOpenUpgradeShop();
                }}
              >
                <Wrench className="h-4 w-4" />
                Geliştirme Mağazasını Aç
              </GameButton>
            )}
        </div>
      }
    >
      <div data-testid="business-ability-modal" className="space-y-3.5 text-xs">
        <div className="flex items-center gap-3 rounded-2xl border border-[#DEC9A8] bg-[#FFFBF2] p-3">
          <div className="aspect-[364/302] w-16 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#F7F0E3] p-1">
            <GameAssetImage
              target={{
                kind: 'business-level',
                id: player.business.id,
                level: levelInfo.level,
              }}
              alt={`${businessDef.name} — Seviye ${levelInfo.level}`}
              testId="business-ability-artwork"
              blendMultiply={showcase.isLevelSpecific}
              className={showcase.isLevelSpecific ? 'object-contain' : 'rounded-lg object-cover'}
            />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE3CE] px-2 py-0.5 text-[10px] font-bold text-[#6D4B2B]">
                {isResourceAbility ? (
                  <Sparkles className="h-3 w-3" />
                ) : (
                  <Tag className="h-3 w-3" />
                )}
                {ability.shortEffectLabel}
              </span>
              <span className="rounded-full bg-[#F7F0E3] px-2 py-0.5 text-[10px] font-bold text-[#7A6552]">
                {abilityUsed ? 'Kullanıldı' : 'Maçta 1 kez'}
              </span>
            </div>
            <p className="font-semibold leading-snug text-[#3E3025]">
              {ability.description}
            </p>
          </div>
        </div>

        {isResourceAbility ? (
          <div className="space-y-2 rounded-2xl border border-[#DFCDAE] bg-[#F7F0E3] p-3">
            <p className="font-bold text-[#3E3025]">Uygulama Etkisi Önizlemesi</p>
            <div className="grid grid-cols-2 gap-2">
              {cashDelta > 0 && (
                <div className="rounded-xl bg-[#FFFBF2] p-2">
                  <span className="text-[11px] text-[#6E5B4B]">Nakit</span>
                  <p className="font-extrabold text-[#245234]">
                    {formatCurrency(player.cash)} →{' '}
                    {formatCurrency(player.cash + cashDelta)}
                  </p>
                </div>
              )}
              {repDelta > 0 && (
                <div className="rounded-xl bg-[#FFFBF2] p-2">
                  <span className="text-[11px] text-[#6E5B4B]">İtibar</span>
                  <p className="font-extrabold text-[#7C5920]">
                    {player.reputation} → {player.reputation + repDelta}
                  </p>
                </div>
              )}
            </div>
            <p className="text-[11px] text-[#5B493A]">
              Envanter yuvası kaplamaz; normal eşya, savunma eşyası ve satın alma haklarınızdan ayrıdır.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 rounded-2xl border border-[#DFCDAE] bg-[#F7F0E3] p-3 text-[#3E3025]">
            <p className="font-bold">Mağaza İndirimi Nasıl Kullanılır?</p>
            <p className="leading-snug text-[#5B493A]">
              Alışveriş aşamasında ilgili mağazadaki onay kutusunu işaretleyerek kullanabilirsiniz. Kendiliğinden uygulanmaz ve satın almadan çıkarsanız hakkınız yanmaz.
            </p>
            <p className="text-[11px] text-[#6E5B4B]">
              İndirim sırası: Ücretsiz etki → Kalıcı indirim → İmza yeteneği (-7 PP) → Kupon; toplam indirim ürün veya geliştirme taban fiyatının yarısını aşamaz.
            </p>
          </div>
        )}

        {abilityUsed && (
          <div className="flex items-center gap-2 rounded-xl border border-[#D9CEBE] bg-[#F4EFE6] px-3 py-2 text-[#5B493A]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#51725D]" />
            <span>Bu maçtaki işletme imza yeteneğiniz zaten kullanıldı.</span>
          </div>
        )}

        {!abilityUsed && isResourceAbility && usability && !usability.usable && usability.reason && (
          <div
            data-testid="ability-unavailable-reason"
            className="flex items-start gap-2 rounded-xl border border-[#DFC278] bg-[#FDF5E4] px-3 py-2 text-[#7C5920]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{usability.reason}</span>
          </div>
        )}
      </div>
    </GameModal>
  );
}
