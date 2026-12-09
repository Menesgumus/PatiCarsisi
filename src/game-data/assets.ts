import type {
  BusinessAbilityId,
  BusinessId,
  ChanceCardId,
  CharacterId,
  ItemId,
  PlayerId,
  RewardCardId,
  SpecialEventId,
  UpgradeId,
} from '@/types';
import { BUSINESS_ABILITY_CATALOG } from './business-abilities';
import { CHANCE_CARD_IDS } from './chance-cards';
import { REWARD_CARD_IDS } from './reward-cards';
import { UPGRADE_IDS } from './upgrades';

export type AssetCategory =
  | 'abilities'
  | 'characters'
  | 'businesses'
  | 'items'
  | 'upgrades'
  | 'chance-cards'
  | 'reward-cards'
  | 'events'
  | 'cards'
  | 'board'
  | 'tokens'
  | 'backgrounds'
  | 'icons'
  | 'sounds';

export type AssetIconId = 'coins' | 'trophy' | 'dice-pair';
export type CardBackId = 'chance-back' | 'reward-back';

export interface AssetSpec {
  path: string;
  width: number;
  height: number;
  candidates: readonly string[];
}

const FALLBACK_EXTENSIONS = ['webp', 'png', 'svg'] as const;

function buildCandidates(basePathWithoutExt: string): readonly string[] {
  return FALLBACK_EXTENSIONS.map((ext) => `${basePathWithoutExt}.${ext}`);
}

function spec(basePathWithoutExt: string, width: number, height: number): AssetSpec {
  return {
    path: `${basePathWithoutExt}.webp`,
    width,
    height,
    candidates: buildCandidates(basePathWithoutExt),
  };
}

export const BOARD_CENTER_ASSET_PATH = '/assets/board/board-center.webp' as const;

export const BOARD_CENTER_SPEC: AssetSpec = spec(
  '/assets/board/board-center',
  726,
  695,
);

export const CHARACTER_CARD_ASSETS: Record<CharacterId, AssetSpec> = {
  tarcin: spec('/assets/characters/tarcin', 401, 537),
  pamuk: spec('/assets/characters/pamuk', 407, 537),
  zeytin: spec('/assets/characters/zeytin', 402, 537),
  misket: spec('/assets/characters/misket', 401, 545),
  karamel: spec('/assets/characters/karamel', 407, 545),
  gece: spec('/assets/characters/gece', 402, 545),
};

export const CHARACTER_PORTRAIT_ASSETS: Record<CharacterId, AssetSpec> = {
  tarcin: spec('/assets/characters/portraits/tarcin', 364, 302),
  pamuk: spec('/assets/characters/portraits/pamuk', 369, 302),
  zeytin: spec('/assets/characters/portraits/zeytin', 365, 302),
  misket: spec('/assets/characters/portraits/misket', 364, 302),
  karamel: spec('/assets/characters/portraits/karamel', 369, 302),
  gece: spec('/assets/characters/portraits/gece', 365, 302),
};

export const BUSINESS_CARD_ASSETS: Record<BusinessId, AssetSpec> = {
  'pati-kafe': spec('/assets/businesses/pati-kafe', 401, 537),
  'miyav-pastanesi': spec('/assets/businesses/miyav-pastanesi', 407, 537),
  'cicekli-pati': spec('/assets/businesses/cicekli-pati', 402, 537),
  'minik-kitapci': spec('/assets/businesses/minik-kitapci', 401, 545),
  'balikci-tezgahi': spec('/assets/businesses/balikci-tezgahi', 407, 545),
  'pati-butik': spec('/assets/businesses/pati-butik', 402, 545),
};

export const BUSINESS_PORTRAIT_ASSETS: Record<BusinessId, AssetSpec> = {
  'pati-kafe': spec('/assets/businesses/portraits/pati-kafe', 364, 302),
  'miyav-pastanesi': spec('/assets/businesses/portraits/miyav-pastanesi', 369, 302),
  'cicekli-pati': spec('/assets/businesses/portraits/cicekli-pati', 365, 302),
  'minik-kitapci': spec('/assets/businesses/portraits/minik-kitapci', 364, 302),
  'balikci-tezgahi': spec('/assets/businesses/portraits/balikci-tezgahi', 369, 302),
  'pati-butik': spec('/assets/businesses/portraits/pati-butik', 365, 302),
};

export type BusinessLevelNumber = 1 | 2 | 3 | 4 | 5;

const BUSINESS_LEVEL_NUMBERS: readonly BusinessLevelNumber[] = [1, 2, 3, 4, 5];

export function clampBusinessLevel(level: number): BusinessLevelNumber {
  return Math.min(5, Math.max(1, Math.floor(level))) as BusinessLevelNumber;
}

function buildUniformBusinessLevels(
  businessId: BusinessId,
  width: number,
  height: number,
): Record<BusinessLevelNumber, AssetSpec> {
  return Object.fromEntries(
    BUSINESS_LEVEL_NUMBERS.map((lvl) => [
      lvl,
      spec(`/assets/businesses/levels/${businessId}/level-${lvl}`, width, height),
    ]),
  ) as Record<BusinessLevelNumber, AssetSpec>;
}

export const BUSINESS_LEVEL_ASSETS: Record<
  BusinessId,
  Record<BusinessLevelNumber, AssetSpec>
> = {
  'pati-kafe': {
    1: spec('/assets/businesses/levels/pati-kafe/level-1', 220, 192),
    2: spec('/assets/businesses/levels/pati-kafe/level-2', 224, 216),
    3: spec('/assets/businesses/levels/pati-kafe/level-3', 252, 231),
    4: spec('/assets/businesses/levels/pati-kafe/level-4', 291, 234),
    5: spec('/assets/businesses/levels/pati-kafe/level-5', 326, 248),
  },
  'miyav-pastanesi': buildUniformBusinessLevels('miyav-pastanesi', 768, 768),
  'cicekli-pati': buildUniformBusinessLevels('cicekli-pati', 768, 768),
  'minik-kitapci': buildUniformBusinessLevels('minik-kitapci', 768, 768),
  'balikci-tezgahi': buildUniformBusinessLevels('balikci-tezgahi', 768, 768),
  'pati-butik': buildUniformBusinessLevels('pati-butik', 768, 768),
};

export const PATI_KAFE_LEVEL_ASSETS: Record<BusinessLevelNumber, AssetSpec> =
  BUSINESS_LEVEL_ASSETS['pati-kafe'];

export const BUSINESS_INTERIOR_ASSETS: Record<BusinessId | 'generic', AssetSpec> = {
  'pati-kafe': spec('/assets/businesses/interiors/pati-kafe', 445, 236),
  'miyav-pastanesi': spec('/assets/businesses/interiors/miyav-pastanesi', 1536, 1024),
  'cicekli-pati': spec('/assets/businesses/interiors/cicekli-pati', 1536, 1024),
  'minik-kitapci': spec('/assets/businesses/interiors/minik-kitapci', 1536, 1024),
  'balikci-tezgahi': spec('/assets/businesses/interiors/balikci-tezgahi', 1536, 1024),
  'pati-butik': spec('/assets/businesses/interiors/pati-butik', 1536, 1024),
  generic: spec('/assets/businesses/interiors/generic-shop', 473, 236),
};

export const BUSINESS_ABILITY_ASSETS = Object.fromEntries(
  BUSINESS_ABILITY_CATALOG.map(({ id, assetKey }) => [
    id,
    spec(`/assets/abilities/${assetKey}`, 512, 512),
  ]),
) as Record<BusinessAbilityId, AssetSpec>;

export const ITEM_ASSETS: Record<ItemId, AssetSpec> = {
  'sans-tilsimi': spec('/assets/items/sans-tilsimi', 142, 166),
  'indirim-kuponu': spec('/assets/items/indirim-kuponu', 118, 97),
  'cifte-zar': spec('/assets/items/cifte-zar', 512, 512),
  'tekrar-sansi': spec('/assets/items/tekrar-sansi', 512, 512),
  'pazar-kuponu': spec('/assets/items/pazar-kuponu', 512, 512),
  'tamir-cantasi': spec('/assets/items/tamir-cantasi', 512, 512),
  'sigorta-policesi': spec('/assets/items/sigorta-policesi', 512, 512),
  semsiye: spec('/assets/items/semsiye', 512, 512),
  'reklam-brosuru': spec('/assets/items/reklam-brosuru', 512, 512),
  'musteri-cani': spec('/assets/items/musteri-cani', 512, 512),
  'kurabiye-kutusu': spec('/assets/items/kurabiye-kutusu', 512, 512),
  'altin-kurdele': spec('/assets/items/altin-kurdele', 512, 512),
  'hediye-paketi': spec('/assets/items/hediye-paketi', 512, 512),
  'pati-haritasi': spec('/assets/items/pati-haritasi', 512, 512),
  'hizli-teslimat': spec('/assets/items/hizli-teslimat', 512, 512),
  'kestirme-bilet': spec('/assets/items/kestirme-bilet', 512, 512),
  'carsi-pasaportu': spec('/assets/items/carsi-pasaportu', 512, 512),
  'ortak-ikram': spec('/assets/items/ortak-ikram', 512, 512),
  'vitrin-cilasi': spec('/assets/items/vitrin-cilasi', 512, 512),
  'takas-fisi': spec('/assets/items/takas-fisi', 512, 512),
};

export const TOKEN_ASSETS: Record<PlayerId, AssetSpec> = {
  mones: spec('/assets/tokens/mones', 109, 118),
  pril: spec('/assets/tokens/pril', 107, 118),
};

export const CARD_BACK_ASSETS: Record<CardBackId, AssetSpec> = {
  'chance-back': spec('/assets/cards/chance-back', 140, 168),
  'reward-back': spec('/assets/cards/reward-back', 137, 168),
};

export const ICON_ASSETS: Record<AssetIconId, AssetSpec> = {
  coins: spec('/assets/icons/coins', 174, 112),
  trophy: spec('/assets/icons/trophy', 133, 116),
  'dice-pair': spec('/assets/icons/dice-pair', 274, 171),
};

export const CHANCE_CARD_ASSETS: Record<ChanceCardId, AssetSpec> = Object.fromEntries(
  CHANCE_CARD_IDS.map((id) => [
    id,
    spec(`/assets/chance-cards/${id.toLowerCase()}`, 768, 512),
  ]),
) as Record<ChanceCardId, AssetSpec>;

export const REWARD_CARD_ASSETS: Record<RewardCardId, AssetSpec> = Object.fromEntries(
  REWARD_CARD_IDS.map((id) => [
    id,
    spec(`/assets/reward-cards/${id.toLowerCase()}`, 768, 512),
  ]),
) as Record<RewardCardId, AssetSpec>;

export const EVENT_ASSETS: Record<SpecialEventId, AssetSpec> = {
  'flower-festival': spec('/assets/events/flower-festival', 768, 512),
  'night-market': spec('/assets/events/night-market', 768, 512),
};

export const UPGRADE_ASSETS: Record<UpgradeId, AssetSpec> = Object.fromEntries(
  UPGRADE_IDS.map((id) => [
    id,
    spec(`/assets/upgrades/${id.toLowerCase()}`, 512, 512),
  ]),
) as Record<UpgradeId, AssetSpec>;

export function resolveBusinessShowcaseSpec(
  businessId: BusinessId,
  level: number,
  availableAssets?: ReadonlySet<string>,
): { spec: AssetSpec; isLevelSpecific: boolean } {
  const clampedLevel = clampBusinessLevel(level);
  const levelSpec = BUSINESS_LEVEL_ASSETS[businessId][clampedLevel];

  if (
    availableAssets &&
    !levelSpec.candidates.some((candidate) => availableAssets.has(candidate))
  ) {
    return {
      spec: BUSINESS_PORTRAIT_ASSETS[businessId],
      isLevelSpecific: false,
    };
  }

  return {
    spec: levelSpec,
    isLevelSpecific: true,
  };
}

export function resolveBusinessInteriorSpec(
  businessId: BusinessId,
  availableAssets?: ReadonlySet<string>,
  failedSrcs: readonly string[] = [],
): {
  spec: AssetSpec;
  src: string | undefined;
  isGenericInterior: boolean;
} {
  const interior = BUSINESS_INTERIOR_ASSETS[businessId];
  const findAvailable = (asset: AssetSpec) => asset.candidates.find(
    (candidate) => availableAssets?.has(candidate) && !failedSrcs.includes(candidate),
  );
  const primary = availableAssets ? findAvailable(interior) : interior.path;
  if (primary) {
    return { spec: interior, src: primary, isGenericInterior: false };
  }

  const generic = BUSINESS_INTERIOR_ASSETS.generic;
  const fallback = findAvailable(generic);
  return fallback
    ? { spec: generic, src: fallback, isGenericInterior: true }
    : { spec: interior, src: undefined, isGenericInterior: false };
}

export const ALL_EXPECTED_PHASE_1_5_ASSETS: readonly AssetSpec[] = [
  ...Object.values(CHARACTER_CARD_ASSETS),
  ...Object.values(CHARACTER_PORTRAIT_ASSETS),
  ...Object.values(BUSINESS_CARD_ASSETS),
  ...Object.values(BUSINESS_PORTRAIT_ASSETS),
  ...Object.values(PATI_KAFE_LEVEL_ASSETS),
  BUSINESS_INTERIOR_ASSETS['pati-kafe'],
  BUSINESS_INTERIOR_ASSETS.generic,
  BOARD_CENTER_SPEC,
  ITEM_ASSETS['sans-tilsimi'],
  ITEM_ASSETS['indirim-kuponu'],
  ...Object.values(TOKEN_ASSETS),
  ...Object.values(CARD_BACK_ASSETS),
  ...Object.values(ICON_ASSETS),
];

export const ALL_BUSINESS_LEVEL_ASSETS: readonly AssetSpec[] = Object.values(
  BUSINESS_LEVEL_ASSETS,
).flatMap((levels) => Object.values(levels));

export const ALL_EXPECTED_PHASE_6A_ASSETS: readonly AssetSpec[] = [
  ...ALL_EXPECTED_PHASE_1_5_ASSETS,
  ...(
    Object.entries(BUSINESS_LEVEL_ASSETS) as [
      BusinessId,
      Record<BusinessLevelNumber, AssetSpec>,
    ][]
  )
    .filter(([businessId]) => businessId !== 'pati-kafe')
    .flatMap(([, levels]) => Object.values(levels)),
];

export const ALL_ITEM_ASSETS: readonly AssetSpec[] = Object.values(ITEM_ASSETS);

export const ALL_UPGRADE_ASSETS: readonly AssetSpec[] = Object.values(UPGRADE_ASSETS);

export const ALL_EXPECTED_PHASE_6B_ASSETS: readonly AssetSpec[] = [
  ...ALL_EXPECTED_PHASE_6A_ASSETS,
  ...(Object.entries(ITEM_ASSETS) as [ItemId, AssetSpec][])
    .filter(([itemId]) => itemId !== 'sans-tilsimi' && itemId !== 'indirim-kuponu')
    .map(([, itemSpec]) => itemSpec),
  ...ALL_UPGRADE_ASSETS,
];

export const ALL_CHANCE_CARD_ASSETS: readonly AssetSpec[] = Object.values(CHANCE_CARD_ASSETS);

export const ALL_REWARD_CARD_ASSETS: readonly AssetSpec[] = Object.values(REWARD_CARD_ASSETS);

export const ALL_EVENT_ASSETS: readonly AssetSpec[] = Object.values(EVENT_ASSETS);

export const ALL_EXPECTED_PHASE_6C_ASSETS: readonly AssetSpec[] = [
  ...ALL_EXPECTED_PHASE_6B_ASSETS,
  ...ALL_CHANCE_CARD_ASSETS,
  ...ALL_REWARD_CARD_ASSETS,
  ...ALL_EVENT_ASSETS,
];

export const ALL_BUSINESS_INTERIOR_ASSETS: readonly AssetSpec[] =
  Object.values(BUSINESS_INTERIOR_ASSETS);

export const ALL_BUSINESS_ABILITY_ASSETS: readonly AssetSpec[] =
  Object.values(BUSINESS_ABILITY_ASSETS);

export const ALL_EXPECTED_PHASE_6D_ASSETS: readonly AssetSpec[] = [
  ...ALL_EXPECTED_PHASE_6C_ASSETS,
  ...ALL_BUSINESS_INTERIOR_ASSETS.filter((asset) =>
    asset !== BUSINESS_INTERIOR_ASSETS['pati-kafe'] && asset !== BUSINESS_INTERIOR_ASSETS.generic,
  ),
  ...ALL_BUSINESS_ABILITY_ASSETS,
];
