import { ECONOMY_CONFIG } from '@/game-data/economy';
import { ACTIVE_SHOP_ITEM_IDS } from '@/game-data/items';
import { UPGRADE_IDS } from '@/game-data/upgrades';
import type {
  GameState,
  ItemId,
  PriceCalculation,
  ShopOffer,
  UpgradeId,
  UpgradeOffer,
  UpgradePriceCalculation,
} from '@/types';
import { pickRngIndex, type RngProvider } from './rng';

export function calculateShopItemPrice(
  basePrice: number,
  marketDiscount: number,
  useCoupon: boolean,
  cardDiscount = 0,
  permanentItemDiscount = 0,
  useBusinessAbility = false,
): PriceCalculation {
  const safeBase = Math.max(0, Math.floor(basePrice));
  const safeMarket = Math.max(0, Math.floor(marketDiscount));
  const safeCard = Math.max(0, Math.floor(cardDiscount));
  const safePermanent = Math.max(0, Math.floor(permanentItemDiscount));
  const maxAllowedDiscount = Math.ceil(safeBase * ECONOMY_CONFIG.maxDiscountRatio);
  const maxCap = Math.min(maxAllowedDiscount, safeBase);

  // 1. Free tile & card discounts, 2. Permanent upgrades (U10 Özel Ambalaj)
  const appliedMarket = Math.min(safeMarket, maxCap);
  const remAfterMarket = Math.max(0, maxCap - appliedMarket);
  const appliedCard = Math.min(safeCard, remAfterMarket);
  const remAfterCard = Math.max(0, remAfterMarket - appliedCard);
  const appliedPermanent = Math.min(safePermanent, remAfterCard);
  const freeAndPermDiscount = appliedMarket + appliedCard + appliedPermanent;
  const remAfterFreeAndPerm = Math.max(0, maxCap - freeAndPermDiscount);

  // 3. Signature business ability (Pati Butik -7 PP)
  const abilityContribution = useBusinessAbility
    ? ECONOMY_CONFIG.businessAbilityDiscountAmount
    : 0;
  const appliedAbility = Math.min(abilityContribution, remAfterFreeAndPerm);
  const abilityProvidesExtraBenefit = useBusinessAbility && appliedAbility > 0;
  const remAfterAbility = Math.max(0, remAfterFreeAndPerm - appliedAbility);

  // 4. Consumable Pazar Kuponu (-4 PP)
  const couponContribution = useCoupon ? ECONOMY_CONFIG.pazarKuponuDiscount : 0;
  const appliedCoupon = Math.min(couponContribution, remAfterAbility);
  const couponProvidesExtraBenefit = useCoupon && appliedCoupon > 0;

  const totalDiscount = freeAndPermDiscount + appliedAbility + appliedCoupon;

  return {
    basePrice: safeBase,
    marketDiscount: appliedMarket,
    cardDiscount: appliedCard,
    permanentItemDiscount: appliedPermanent,
    abilityDiscount: appliedAbility,
    couponDiscount: appliedCoupon,
    maxAllowedDiscount,
    totalDiscount,
    finalPrice: Math.max(0, safeBase - totalDiscount),
    abilityProvidesExtraBenefit,
    couponProvidesExtraBenefit,
  };
}

export function doesCouponProvideExtraBenefit(
  basePrice: number,
  marketDiscount: number,
  cardDiscount = 0,
  permanentItemDiscount = 0,
  useBusinessAbility = false,
): boolean {
  return calculateShopItemPrice(
    basePrice,
    marketDiscount,
    true,
    cardDiscount,
    permanentItemDiscount,
    useBusinessAbility,
  ).couponProvidesExtraBenefit;
}

export function doesAbilityProvideExtraShopBenefit(
  basePrice: number,
  marketDiscount: number,
  cardDiscount = 0,
  permanentItemDiscount = 0,
): boolean {
  return calculateShopItemPrice(
    basePrice,
    marketDiscount,
    false,
    cardDiscount,
    permanentItemDiscount,
    true,
  ).abilityProvidesExtraBenefit;
}

export function calculateUpgradePrice(
  basePrice: number,
  investmentDiscount: number,
  cardUpgradeDiscount: number,
  useDiscountCoupon: boolean,
  useBusinessAbility = false,
): UpgradePriceCalculation {
  const safeBase = Math.max(0, Math.floor(basePrice));
  const safeInvestment = Math.max(0, Math.floor(investmentDiscount));
  const safeCard = Math.max(0, Math.floor(cardUpgradeDiscount));
  const maxAllowedDiscount = Math.ceil(safeBase * ECONOMY_CONFIG.maxDiscountRatio);
  const maxCap = Math.min(maxAllowedDiscount, safeBase);

  // 1. Free discounts (Yatırım tile + S14/S27/R12 card)
  const appliedInvestment = Math.min(safeInvestment, maxCap);
  const remAfterInvestment = Math.max(0, maxCap - appliedInvestment);
  const appliedCard = Math.min(safeCard, remAfterInvestment);
  const freeDiscount = appliedInvestment + appliedCard;
  const remAfterFree = Math.max(0, maxCap - freeDiscount);

  // 2. Signature business ability (Minik Kitapçı -7 PP)
  const abilityContribution = useBusinessAbility
    ? ECONOMY_CONFIG.businessAbilityDiscountAmount
    : 0;
  const appliedAbility = Math.min(abilityContribution, remAfterFree);
  const abilityProvidesExtraBenefit = useBusinessAbility && appliedAbility > 0;
  const remAfterAbility = Math.max(0, remAfterFree - appliedAbility);

  // 3. Consumable İndirim Kuponu (-5 PP)
  const couponContribution = useDiscountCoupon
    ? ECONOMY_CONFIG.indirimKuponuDiscount
    : 0;
  const appliedCoupon = Math.min(couponContribution, remAfterAbility);
  const couponProvidesExtraBenefit = useDiscountCoupon && appliedCoupon > 0;

  const totalDiscount = freeDiscount + appliedAbility + appliedCoupon;

  return {
    basePrice: safeBase,
    investmentDiscount: appliedInvestment,
    cardUpgradeDiscount: appliedCard,
    abilityDiscount: appliedAbility,
    couponDiscount: appliedCoupon,
    maxAllowedDiscount,
    totalDiscount,
    finalPrice: Math.max(0, safeBase - totalDiscount),
    abilityProvidesExtraBenefit,
    couponProvidesExtraBenefit,
  };
}

export function doesUpgradeCouponProvideExtraBenefit(
  basePrice: number,
  investmentDiscount: number,
  cardUpgradeDiscount: number,
  useBusinessAbility = false,
): boolean {
  return calculateUpgradePrice(
    basePrice,
    investmentDiscount,
    cardUpgradeDiscount,
    true,
    useBusinessAbility,
  ).couponProvidesExtraBenefit;
}

export function doesAbilityProvideExtraUpgradeBenefit(
  basePrice: number,
  investmentDiscount: number,
  cardUpgradeDiscount: number,
): boolean {
  return calculateUpgradePrice(
    basePrice,
    investmentDiscount,
    cardUpgradeDiscount,
    false,
    true,
  ).abilityProvidesExtraBenefit;
}

export function generateShopOffers(
  turnNumber: number,
  rng: RngProvider,
): ShopOffer[] {
  const pool: ItemId[] = [...ACTIVE_SHOP_ITEM_IDS];
  const offers: ShopOffer[] = [];
  const count = Math.min(ECONOMY_CONFIG.shopOfferCount, pool.length);

  for (let i = 0; i < count; i += 1) {
    const idx = pickRngIndex(rng, pool.length);
    const picked = pool.splice(idx, 1)[0];
    if (picked) {
      offers.push({
        offerId: `shop-t${turnNumber}-${i + 1}-${picked}`,
        itemId: picked,
        purchased: false,
      });
    }
  }

  return offers;
}

export function generateUpgradeOffers(
  turnNumber: number,
  ownedUpgradeIds: readonly string[],
  rng: RngProvider,
): UpgradeOffer[] {
  const ownedSet = new Set(ownedUpgradeIds);
  const pool: UpgradeId[] = UPGRADE_IDS.filter((id) => !ownedSet.has(id));
  const offers: UpgradeOffer[] = [];
  const count = Math.min(ECONOMY_CONFIG.shopOfferCount, pool.length);

  for (let i = 0; i < count; i += 1) {
    const idx = pickRngIndex(rng, pool.length);
    const picked = pool.splice(idx, 1)[0];
    if (picked) {
      offers.push({
        offerId: `upgrade-t${turnNumber}-${i + 1}-${picked}`,
        upgradeId: picked,
        purchased: false,
      });
    }
  }

  return offers;
}

export function ensureShopOffersForTurn(
  state: GameState,
  rng: RngProvider,
): GameState {
  const turnNumber = state.turnFlags.turnNumber;
  const itemOffersReady =
    state.shop.generatedForTurn === turnNumber && state.shop.offers.length > 0;
  const upgradeOffersReady =
    state.shop.generatedForTurn === turnNumber &&
    state.shop.upgradeOffersInitialized &&
    state.shop.upgradeOffersOwnerId === state.activePlayerId;

  if (itemOffersReady && upgradeOffersReady) {
    return state;
  }

  const ownedUpgradeIds =
    state.players[state.activePlayerId].business.purchasedUpgrades.map(
      (record) => record.upgradeId,
    );

  const nextOffers = itemOffersReady
    ? state.shop.offers
    : generateShopOffers(turnNumber, rng);
  const nextUpgradeOffers = upgradeOffersReady
    ? state.shop.upgradeOffers
    : generateUpgradeOffers(turnNumber, ownedUpgradeIds, rng);

  const preservingSameTurnUsage = state.shop.generatedForTurn === turnNumber;

  return {
    ...state,
    shop: {
      generatedForTurn: turnNumber,
      offers: nextOffers,
      upgradeOffers: nextUpgradeOffers,
      upgradeOffersInitialized: true,
      upgradeOffersOwnerId: state.activePlayerId,
      purchasesUsedThisTurn: preservingSameTurnUsage
        ? state.shop.purchasesUsedThisTurn
        : 0,
      maxPurchasesPerTurn: ECONOMY_CONFIG.maxPurchasesPerTurn,
    },
  };
}
