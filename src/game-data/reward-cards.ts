import type {
  CardActiveVariant,
  CardDefinition,
  CardId,
  RewardCardId,
} from '@/types';
import { CHANCE_CARDS_BY_ID } from './chance-cards';
import { GAME_FEATURE_FLAGS, type GameFeatureFlags } from './feature-flags';

export const REWARD_CARDS: readonly CardDefinition[] = [
  {
    id: 'R01',
    name: 'Altın Kese',
    description: 'Çarşı hazinesinden parıldayan bir altın kese kazandın!',
    effectLabel: '+12 PP',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GAIN_CASH', amount: 12 }],
    choices: [],
    assetKey: 'r01',
    availability: 'ACTIVE',
  },
  {
    id: 'R02',
    name: 'Gümüş Kese',
    description: 'Özenle hazırlanmış gümüş kese kasanı güçlendirdi.',
    effectLabel: '+8 PP',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GAIN_CASH', amount: 8 }],
    choices: [],
    assetKey: 'r02',
    availability: 'ACTIVE',
  },
  {
    id: 'R03',
    name: 'Bakır Kese',
    description: 'Mütevazı ama bereketli bir bakır kese armağan edildi.',
    effectLabel: '+5 PP',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GAIN_CASH', amount: 5 }],
    choices: [],
    assetKey: 'r03',
    availability: 'ACTIVE',
  },
  {
    id: 'R04',
    name: 'Yıldız Rozeti',
    description: 'Yakana takılan parlak yıldız rozeti çarşıdaki saygınlığını artırdı.',
    effectLabel: '+1 İtibar',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GAIN_REPUTATION', amount: 1 }],
    choices: [],
    assetKey: 'r04',
    availability: 'ACTIVE',
  },
  {
    id: 'R05',
    name: 'Çarşı Kupası',
    description: 'Büyük çarşı kupasıyla dükkânın tüm mahallenin gözdesi oldu.',
    effectLabel: '+2 İtibar',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GAIN_REPUTATION', amount: 2 }],
    choices: [],
    assetKey: 'r05',
    availability: 'ACTIVE',
  },
  {
    id: 'R06',
    name: 'Şans Hediyesi',
    description: 'Yaldızlı kutunun içinden ücretsiz bir Şans Tılsımı çıktı.',
    effectLabel: 'Ücretsiz Şans Tılsımı',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GRANT_SPECIFIC_ITEM', itemId: 'sans-tilsimi' }],
    choices: [],
    assetKey: 'r06',
    availability: 'ACTIVE',
    hidesSecretItemInPublicLog: true,
  },
  {
    id: 'R07',
    name: 'Kupon Zarfı',
    description: 'Özenli zarfın içinden ücretsiz bir İndirim Kuponu çıktı.',
    effectLabel: 'Ücretsiz İndirim Kuponu',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GRANT_SPECIFIC_ITEM', itemId: 'indirim-kuponu' }],
    choices: [],
    phase3Override: {
      description: 'Özenli zarfın içinden ücretsiz bir Pazar Kuponu çıktı.',
      effectLabel: 'Ücretsiz Pazar Kuponu',
      effects: [{ type: 'GRANT_SPECIFIC_ITEM', itemId: 'pazar-kuponu' }],
      choices: [],
    },
    assetKey: 'r07',
    availability: 'PHASE_3_FALLBACK',
    hidesSecretItemInPublicLog: true,
  },
  {
    id: 'R08',
    name: 'Usta Paketi',
    description: 'Sağlam deriden ücretsiz bir Tamir Çantası hediye edildi.',
    effectLabel: 'Ücretsiz Tamir Çantası',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GRANT_SPECIFIC_ITEM', itemId: 'tamir-cantasi' }],
    choices: [],
    assetKey: 'r08',
    availability: 'ACTIVE',
    hidesSecretItemInPublicLog: true,
  },
  {
    id: 'R09',
    name: 'İkram Kutusu',
    description: 'Mis gibi kokan ücretsiz bir Kurabiye Kutusu kazandın.',
    effectLabel: 'Ücretsiz Kurabiye Kutusu',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GRANT_SPECIFIC_ITEM', itemId: 'kurabiye-kutusu' }],
    choices: [],
    assetKey: 'r09',
    availability: 'ACTIVE',
    hidesSecretItemInPublicLog: true,
  },
  {
    id: 'R10',
    name: 'Sürpriz Kese',
    description: 'Bu özel ödül kesesinden nakit kazanımı veya itibar artışı seçebilirsin.',
    effectLabel: '+6 PP veya +1 İtibar',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [],
    choices: [
      {
        id: 'cash',
        label: '+6 PP Al',
        effectSummary: 'Kasana +6 PP eklenir.',
        effects: [{ type: 'GAIN_CASH', amount: 6 }],
      },
      {
        id: 'reputation',
        label: '+1 İtibar Al',
        effectSummary: 'İtibar puanına +1 eklenir (+5 oyun sonu skoru).',
        effects: [{ type: 'GAIN_REPUTATION', amount: 1 }],
      },
    ],
    assetKey: 'r10',
    availability: 'ACTIVE',
  },
  {
    id: 'R11',
    name: 'Tüccar Rozeti',
    description: 'Tüccar birliği rozetiyle bu tur mağazada yapacağın eşya alımına 4 PP indirim kazanırsın.',
    effectLabel: 'Bu Tur Eşyaya 4 PP İndirim',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GRANT_SHOP_ITEM_DISCOUNT', amount: 4 }],
    choices: [],
    assetKey: 'r11',
    availability: 'ACTIVE',
  },
  {
    id: 'R12',
    name: 'Mimar Rozeti',
    description: 'Bu tur işletme geliştirmesinde 5 PP indirim kazanırsın.',
    effectLabel: 'Geliştirmeye 5 PP İndirim',
    deckType: 'REWARD',
    category: 'REWARD',
    effects: [{ type: 'GRANT_UPGRADE_DISCOUNT', amount: 5 }],
    choices: [],
    phase3Override: {
      description: 'Mimar loncası seni doğrudan +5 PP nakit ödül ile destekledi.',
      effectLabel: '+5 PP',
      effects: [{ type: 'GAIN_CASH', amount: 5 }],
      choices: [],
    },
    assetKey: 'r12',
    availability: 'PHASE_3_FALLBACK',
  },
] as const;

export const REWARD_CARDS_BY_ID: Record<RewardCardId, CardDefinition> = Object.fromEntries(
  REWARD_CARDS.map((card) => [card.id, card]),
) as Record<RewardCardId, CardDefinition>;

export const REWARD_CARD_IDS: readonly RewardCardId[] = REWARD_CARDS.map(
  (card) => card.id as RewardCardId,
);

export const ALL_CARDS_BY_ID: Record<CardId, CardDefinition> = {
  ...CHANCE_CARDS_BY_ID,
  ...REWARD_CARDS_BY_ID,
};

export function getResolvedCardVariant(
  card: CardDefinition,
  featureFlags: GameFeatureFlags = GAME_FEATURE_FLAGS,
): CardActiveVariant {
  if (!featureFlags.upgradesEnabled && card.phase3Override) {
    return card.phase3Override;
  }

  return {
    description: card.description,
    effectLabel: card.effectLabel,
    effects: card.effects,
    choices: card.choices,
  };
}
