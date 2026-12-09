import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_CHANCE_CARD_ASSETS,
  ALL_EVENT_ASSETS,
  ALL_EXPECTED_PHASE_6B_ASSETS,
  ALL_EXPECTED_PHASE_6C_ASSETS,
  ALL_REWARD_CARD_ASSETS,
  CHANCE_CARD_ASSETS,
  EVENT_ASSETS,
  REWARD_CARD_ASSETS,
} from '@/game-data/assets';
import { CHANCE_CARDS, CHANCE_CARD_IDS } from '@/game-data/chance-cards';
import { SPECIAL_EVENTS } from '@/game-data/events';
import { REWARD_CARDS, REWARD_CARD_IDS } from '@/game-data/reward-cards';
import { SAVE_SCHEMA_VERSION } from '@/lib/storage/keys';
import type { ChanceCardId, RewardCardId } from '@/types';

function readWebpInfo(filePath: string): {
  validHeader: boolean;
  width: number;
  height: number;
  sha256: string;
} {
  const buf = fs.readFileSync(filePath);
  const validHeader =
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP';
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

  if (!validHeader) {
    return { validHeader: false, width: 0, height: 0, sha256 };
  }

  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return {
      validHeader: true,
      width: 1 + (buf[24]! | (buf[25]! << 8) | (buf[26]! << 16)),
      height: 1 + (buf[27]! | (buf[28]! << 8) | (buf[29]! << 16)),
      sha256,
    };
  }
  if (chunk === 'VP8 ') {
    return {
      validHeader: true,
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
      sha256,
    };
  }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return {
      validHeader: true,
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
      sha256,
    };
  }
  return { validHeader: false, width: 0, height: 0, sha256 };
}

describe('Phase 6C Chance, Reward & Special Event Artwork Integration', () => {
  it('verifies all 40 chance cards match CHANCE_CARD_ASSETS as valid 768x512 WebPs with unique hashes', () => {
    expect(CHANCE_CARDS).toHaveLength(40);
    expect(CHANCE_CARD_IDS).toHaveLength(40);
    expect(ALL_CHANCE_CARD_ASSETS).toHaveLength(40);

    const hashes = new Set<string>();
    for (const card of CHANCE_CARDS) {
      const spec = CHANCE_CARD_ASSETS[card.id as ChanceCardId];
      expect(spec).toBeDefined();
      expect(spec.path).toBe(`/assets/chance-cards/${card.id.toLowerCase()}.webp`);
      expect(card.assetKey).toBe(card.id.toLowerCase());
      expect(spec.width).toBe(768);
      expect(spec.height).toBe(512);

      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);

      const info = readWebpInfo(diskPath);
      expect(info.validHeader).toBe(true);
      expect(info.width).toBe(768);
      expect(info.height).toBe(512);
      hashes.add(info.sha256);
    }

    expect(hashes.size).toBe(40);
  });

  it('verifies all 12 reward cards match REWARD_CARD_ASSETS as valid 768x512 WebPs with unique hashes', () => {
    expect(REWARD_CARDS).toHaveLength(12);
    expect(REWARD_CARD_IDS).toHaveLength(12);
    expect(ALL_REWARD_CARD_ASSETS).toHaveLength(12);

    const hashes = new Set<string>();
    for (const card of REWARD_CARDS) {
      const spec = REWARD_CARD_ASSETS[card.id as RewardCardId];
      expect(spec).toBeDefined();
      expect(spec.path).toBe(`/assets/reward-cards/${card.id.toLowerCase()}.webp`);
      expect(card.assetKey).toBe(card.id.toLowerCase());
      expect(spec.width).toBe(768);
      expect(spec.height).toBe(512);

      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);

      const info = readWebpInfo(diskPath);
      expect(info.validHeader).toBe(true);
      expect(info.width).toBe(768);
      expect(info.height).toBe(512);
      hashes.add(info.sha256);
    }

    expect(hashes.size).toBe(12);
  });

  it('verifies both special events match EVENT_ASSETS as valid 768x512 WebPs with unique hashes', () => {
    expect(SPECIAL_EVENTS).toHaveLength(2);
    expect(ALL_EVENT_ASSETS).toHaveLength(2);

    const hashes = new Set<string>();
    for (const ev of SPECIAL_EVENTS) {
      const spec = EVENT_ASSETS[ev.id];
      expect(spec).toBeDefined();
      expect(spec.path).toBe(`/assets/events/${ev.id}.webp`);
      expect(ev.assetKey).toBe(ev.id);
      expect(spec.width).toBe(768);
      expect(spec.height).toBe(512);

      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);

      const info = readWebpInfo(diskPath);
      expect(info.validHeader).toBe(true);
      expect(info.width).toBe(768);
      expect(info.height).toBe(512);
      hashes.add(info.sha256);
    }

    expect(hashes.size).toBe(2);
  });

  it('verifies all 162 Phase 6C assets have distinct SHA-256 hashes and clean fallback candidate order', () => {
    expect(ALL_EXPECTED_PHASE_6B_ASSETS).toHaveLength(108);
    expect(ALL_EXPECTED_PHASE_6C_ASSETS).toHaveLength(162);

    const allHashes = new Set<string>();
    for (const spec of ALL_EXPECTED_PHASE_6C_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      allHashes.add(readWebpInfo(diskPath).sha256);

      expect(spec.candidates[0]).toBe(spec.path);
      expect(spec.candidates).toHaveLength(3);
      const mockMissing = new Set<string>();
      const matched = spec.candidates.find((c) => mockMissing.has(c));
      expect(matched).toBeUndefined();
    }

    expect(allHashes.size).toBe(162);
  });

  it('preserves card/event catalog totals and save schema version 5', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(5);
    expect(CHANCE_CARDS).toHaveLength(40);
    expect(REWARD_CARDS).toHaveLength(12);
    expect(SPECIAL_EVENTS).toHaveLength(2);
  });
});
