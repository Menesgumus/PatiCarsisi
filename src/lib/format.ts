import { CURRENCY_LABEL } from '@/game-data/economy';

export function formatCurrency(amount: number): string {
  return `${Math.max(0, Math.floor(amount)).toLocaleString('tr-TR')} ${CURRENCY_LABEL}`;
}

export function formatSignedCurrency(delta: number): string {
  const rounded = Math.trunc(delta);
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded.toLocaleString('tr-TR')} ${CURRENCY_LABEL}`;
}

export function formatRoundLabel(round: number, maxRounds: number | null): string {
  if (maxRounds === null) {
    return `Raund ${round} · Sonsuz`;
  }
  return `Raund ${round} / ${maxRounds}`;
}

const BACK_VOWELS = new Set(['a', 'ı', 'o', 'u', 'A', 'I', 'O', 'U']);
const FRONT_VOWELS = new Set(['e', 'i', 'ö', 'ü', 'E', 'İ', 'Ö', 'Ü']);
const VOICELESS_CONSONANTS = new Set(['f', 's', 't', 'k', 'ç', 'ş', 'h', 'p']);

/**
 * Formats a Turkish proper noun with the locative suffix (-da/-de/-ta/-te).
 * Examples: Mönes -> Mönes’te, Pril -> Pril’de, Pamuk -> Pamuk’ta.
 */
export function formatLocativeName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';

  const chars = Array.from(trimmed);
  const lastChar = (chars[chars.length - 1] ?? '').toLocaleLowerCase('tr-TR');

  let lastVowel = '';
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const ch = chars[i] ?? '';
    if (BACK_VOWELS.has(ch) || FRONT_VOWELS.has(ch)) {
      lastVowel = ch;
      break;
    }
  }

  const consonant = VOICELESS_CONSONANTS.has(lastChar) ? 't' : 'd';
  const vowel = BACK_VOWELS.has(lastVowel) ? 'a' : 'e';

  return `${trimmed}’${consonant}${vowel}`;
}
