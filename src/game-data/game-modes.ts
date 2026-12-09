import type { GameModeDefinition, GameModeId } from '@/types';

export const GAME_MODES: readonly GameModeDefinition[] = [
  {
    id: 'quick',
    title: 'Hızlı Maç',
    subtitle: '12 Raund',
    maxRounds: 12,
    description: 'Kısa ve tempolu bir çarşı rekabeti için ideal başlangıç.',
  },
  {
    id: 'classic',
    title: 'Klasik Maç',
    subtitle: '24 Raund',
    maxRounds: 24,
    description: 'Dengeli ekonomi ve uzun soluklu strateji için standart deneyim.',
  },
  {
    id: 'grand',
    title: 'Büyük Rekabet',
    subtitle: '36 Raund',
    maxRounds: 36,
    description: 'Her raundun önem kazandığı kapsamlı büyük çarşı mücadelesi.',
  },
  {
    id: 'endless',
    title: 'Sonsuz Çarşı',
    subtitle: 'Sınırsız',
    maxRounds: null,
    description:
      'İstediğiniz zaman ortak sona erdirme talebiyle eşit turda biten özgür mod.',
  },
] as const;

export const GAME_MODES_BY_ID: Record<GameModeId, GameModeDefinition> = {
  quick: GAME_MODES[0]!,
  classic: GAME_MODES[1]!,
  grand: GAME_MODES[2]!,
  endless: GAME_MODES[3]!,
};
