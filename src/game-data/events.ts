import type { SpecialEventDefinition, SpecialEventId } from '@/types';

export const SPECIAL_EVENTS: readonly SpecialEventDefinition[] = [
  {
    id: 'flower-festival',
    tileIndex: 9,
    name: 'Çiçek Festivali',
    description:
      'Çarşı meydanı rengârenk çiçeklerle süslendi! Festival coşkusu iki dükkâna da kazanç getiriyor.',
    effectLabel: 'Aktif Oyuncu +6 PP · Diğer Oyuncu +3 PP',
    category: 'SPECIAL_EVENT',
    assetKey: 'flower-festival',
  },
  {
    id: 'night-market',
    tileIndex: 23,
    name: 'Gece Pazarı',
    description:
      'Fenerlerle aydınlanan gece pazarında özel bir stant açtın. Kazancını nakit veya itibar olarak seç!',
    effectLabel: '+8 PP veya +1 İtibar Seçimi',
    category: 'SPECIAL_EVENT',
    assetKey: 'night-market',
  },
] as const;

export const SPECIAL_EVENTS_BY_ID: Record<SpecialEventId, SpecialEventDefinition> = {
  'flower-festival': SPECIAL_EVENTS[0]!,
  'night-market': SPECIAL_EVENTS[1]!,
};
