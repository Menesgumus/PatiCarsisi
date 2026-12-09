import type { CharacterDefinition, CharacterId } from '@/types';

export const CHARACTERS: readonly CharacterDefinition[] = [
  {
    id: 'tarcin',
    name: 'Tarçın',
    visualIdentity: 'Turuncu tekir, yeşil aksesuarlar',
    description: 'Çarşı sokaklarının enerjik kaşifi ve sıcak gülümsemesi.',
    accentColor: '#C57B45',
  },
  {
    id: 'pamuk',
    name: 'Pamuk',
    visualIdentity: 'Beyaz tüylü, pembe kurdele',
    description: 'Zarif sunumları ve ince zevkiyle tanınan kibar kedi.',
    accentColor: '#C98495',
  },
  {
    id: 'zeytin',
    name: 'Zeytin',
    visualIdentity: 'Gri tüylü, gözlüklü',
    description: 'Hesap kitap işlerinde usta, planlı ve dikkatli tüccar.',
    accentColor: '#6E7B85',
  },
  {
    id: 'misket',
    name: 'Misket',
    visualIdentity: 'Üç renkli, sanatçı',
    description: 'Renkli fikirleri ve özgün tasarımlarıyla dikkat çeker.',
    accentColor: '#B88D49',
  },
  {
    id: 'karamel',
    name: 'Karamel',
    visualIdentity: 'Krem renkli, aşçı',
    description: 'Sıcak fırın kokularıyla müşterileri kendine çeken lezzet ustası.',
    accentColor: '#C49A6C',
  },
  {
    id: 'gece',
    name: 'Gece',
    visualIdentity: 'Siyah tüylü, mor aksesuarlar',
    description: 'Gizemli tarzı ve keskin sezgileriyle sürprizlerin ustası.',
    accentColor: '#7C65A1',
  },
] as const;

export const CHARACTERS_BY_ID: Record<CharacterId, CharacterDefinition> = {
  tarcin: CHARACTERS[0]!,
  pamuk: CHARACTERS[1]!,
  zeytin: CHARACTERS[2]!,
  misket: CHARACTERS[3]!,
  karamel: CHARACTERS[4]!,
  gece: CHARACTERS[5]!,
};
