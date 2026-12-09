import { ECONOMY_CONFIG } from '@/game-data/economy';

export interface RngProvider {
  rollDie: () => number;
  pickIndex?: (length: number) => number;
}

function clampDieValue(value: number): number {
  const rounded = Math.floor(value);
  if (rounded < ECONOMY_CONFIG.diceMin) return ECONOMY_CONFIG.diceMin;
  if (rounded > ECONOMY_CONFIG.diceMax) return ECONOMY_CONFIG.diceMax;
  return rounded;
}

export const defaultRng: RngProvider = {
  rollDie: () => {
    const span = ECONOMY_CONFIG.diceMax - ECONOMY_CONFIG.diceMin + 1;
    return Math.floor(Math.random() * span) + ECONOMY_CONFIG.diceMin;
  },
  pickIndex: (length: number) => {
    if (length <= 1) return 0;
    return Math.floor(Math.random() * length);
  },
};

export function createSequenceRng(
  sequence: readonly number[],
  pickSequence?: readonly number[],
): RngProvider {
  let cursor = 0;
  let pickCursor = 0;

  return {
    rollDie: () => {
      if (sequence.length === 0) {
        return ECONOMY_CONFIG.diceMin;
      }
      const raw = sequence[cursor % sequence.length] ?? ECONOMY_CONFIG.diceMin;
      cursor += 1;
      return clampDieValue(raw);
    },
    pickIndex: (length: number) => {
      if (length <= 1) return 0;
      if (pickSequence && pickSequence.length > 0) {
        const raw = pickSequence[pickCursor % pickSequence.length] ?? 0;
        pickCursor += 1;
        return ((Math.floor(raw) % length) + length) % length;
      }
      const raw = sequence.length > 0 ? (sequence[cursor % sequence.length] ?? 1) - 1 : 0;
      cursor += 1;
      return ((Math.floor(raw) % length) + length) % length;
    },
  };
}

export function pickRngIndex(rng: RngProvider, length: number): number {
  if (length <= 1) return 0;
  if (typeof rng.pickIndex === 'function') {
    const picked = Math.floor(rng.pickIndex(length));
    return ((picked % length) + length) % length;
  }
  const rolled = clampDieValue(rng.rollDie()) - 1;
  return ((rolled % length) + length) % length;
}
