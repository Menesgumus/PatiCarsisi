import type {
  BusinessAbilityDefinition,
  BusinessAbilityId,
  BusinessAbilityUsageState,
  BusinessId,
} from '@/types';

export const BUSINESS_ABILITY_CATALOG: readonly BusinessAbilityDefinition[] = [
  {
    id: 'sicak-ikram',
    businessId: 'pati-kafe',
    name: 'Sıcak İkram',
    description:
      'Özel kahve ikramıyla kasana anında +7 PP ekler. Maç boyunca yalnızca bir kez kullanılabilir.',
    shortEffectLabel: '+7 PP',
    effectType: 'GAIN_RESOURCES',
    effectParams: { cash: 7, reputation: 0 },
    allowedPhases: ['SHOPPING'],
    assetKey: 'sicak-ikram',
  },
  {
    id: 'gunun-tatlisi',
    businessId: 'miyav-pastanesi',
    name: 'Günün Tatlısı',
    description:
      'Özel tatlı sunumuyla +2 PP ve +1 İtibar kazandırır. Maç boyunca yalnızca bir kez kullanılabilir.',
    shortEffectLabel: '+2 PP ve +1 İtibar',
    effectType: 'GAIN_RESOURCES',
    effectParams: { cash: 2, reputation: 1 },
    allowedPhases: ['SHOPPING'],
    assetKey: 'gunun-tatlisi',
  },
  {
    id: 'bahar-buketi',
    businessId: 'cicekli-pati',
    name: 'Bahar Buketi',
    description:
      'Taze bahar aranjmanıyla +2 PP ve +1 İtibar kazandırır. Maç boyunca yalnızca bir kez kullanılabilir.',
    shortEffectLabel: '+2 PP ve +1 İtibar',
    effectType: 'GAIN_RESOURCES',
    effectParams: { cash: 2, reputation: 1 },
    allowedPhases: ['SHOPPING'],
    assetKey: 'bahar-buketi',
  },
  {
    id: 'okuma-kulubu',
    businessId: 'minik-kitapci',
    name: 'Okuma Kulübü',
    description:
      'Geliştirme mağazasında bir geliştirme alımında en fazla 7 PP indirim sağlar (toplam indirim fiyatın yarısını aşamaz).',
    shortEffectLabel: 'Geliştirmeye -7 PP',
    effectType: 'UPGRADE_DISCOUNT',
    effectParams: { discountAmount: 7 },
    allowedPhases: ['SHOPPING'],
    assetKey: 'okuma-kulubu',
  },
  {
    id: 'sabah-bereketi',
    businessId: 'balikci-tezgahi',
    name: 'Sabah Bereketi',
    description:
      'Günün ilk taze tezgâhıyla kasana anında +7 PP ekler. Maç boyunca yalnızca bir kez kullanılabilir.',
    shortEffectLabel: '+7 PP',
    effectType: 'GAIN_RESOURCES',
    effectParams: { cash: 7, reputation: 0 },
    allowedPhases: ['SHOPPING'],
    assetKey: 'sabah-bereketi',
  },
  {
    id: 'ozel-tasarim',
    businessId: 'pati-butik',
    name: 'Özel Tasarım',
    description:
      'Eşya mağazasında bir eşya alımında en fazla 7 PP indirim sağlar (toplam indirim fiyatın yarısını aşamaz).',
    shortEffectLabel: 'Eşyaya -7 PP',
    effectType: 'SHOP_ITEM_DISCOUNT',
    effectParams: { discountAmount: 7 },
    allowedPhases: ['SHOPPING'],
    assetKey: 'ozel-tasarim',
  },
] as const;

export const BUSINESS_ABILITIES_BY_ID: Record<
  BusinessAbilityId,
  BusinessAbilityDefinition
> = BUSINESS_ABILITY_CATALOG.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<BusinessAbilityId, BusinessAbilityDefinition>,
);

export const BUSINESS_ABILITIES_BY_BUSINESS_ID: Record<
  BusinessId,
  BusinessAbilityDefinition
> = BUSINESS_ABILITY_CATALOG.reduce(
  (acc, def) => {
    acc[def.businessId] = def;
    return acc;
  },
  {} as Record<BusinessId, BusinessAbilityDefinition>,
);

export function createInitialBusinessAbilityState(): BusinessAbilityUsageState {
  return {
    abilityUsed: false,
    usedAtTurnNumber: null,
    usedAtPersonalTurn: null,
    appliedEffectSummary: null,
  };
}
