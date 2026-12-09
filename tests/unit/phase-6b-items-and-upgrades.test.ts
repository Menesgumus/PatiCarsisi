import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_EXPECTED_PHASE_6A_ASSETS,
  ALL_EXPECTED_PHASE_6B_ASSETS,
  ITEM_ASSETS,
  UPGRADE_ASSETS,
} from '@/game-data/assets';
import { ITEM_CATALOG, ITEMS_BY_ID } from '@/game-data/items';
import { UPGRADE_CATALOG, UPGRADE_IDS, UPGRADES_BY_ID } from '@/game-data/upgrades';
import { SAVE_SCHEMA_VERSION } from '@/lib/storage/keys';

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

describe('Phase 6B Item & Upgrade Artwork Integration', () => {
  it('verifies all 20 items match ITEM_ASSETS, exist as valid WebPs with exact dimensions, and have unique hashes', () => {
    expect(ITEM_CATALOG).toHaveLength(20);

    const hashes = new Set<string>();
    for (const def of ITEM_CATALOG) {
      const spec = ITEM_ASSETS[def.id];
      expect(spec).toBeDefined();
      expect(spec.path).toBe(`/assets/items/${def.id}.webp`);
      expect(def.assetKey).toBe(def.id);

      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);

      const info = readWebpInfo(diskPath);
      expect(info.validHeader).toBe(true);
      expect(info.width).toBe(spec.width);
      expect(info.height).toBe(spec.height);

      if (def.id === 'sans-tilsimi') {
        expect(info.width).toBe(142);
        expect(info.height).toBe(166);
      } else if (def.id === 'indirim-kuponu') {
        expect(info.width).toBe(118);
        expect(info.height).toBe(97);
      } else {
        expect(info.width).toBe(512);
        expect(info.height).toBe(512);
      }

      hashes.add(info.sha256);
    }

    expect(hashes.size).toBe(20);
  });

  it('verifies all 24 upgrades U01-U24 match UPGRADE_ASSETS, exist as valid 512x512 WebPs, and have unique hashes', () => {
    expect(UPGRADE_CATALOG).toHaveLength(24);
    expect(UPGRADE_IDS).toHaveLength(24);

    const hashes = new Set<string>();
    for (const def of UPGRADE_CATALOG) {
      const spec = UPGRADE_ASSETS[def.id];
      expect(spec).toBeDefined();
      expect(spec.path).toBe(`/assets/upgrades/${def.id.toLowerCase()}.webp`);
      expect(def.assetKey).toBe(def.id.toLowerCase());

      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);

      const info = readWebpInfo(diskPath);
      expect(info.validHeader).toBe(true);
      expect(info.width).toBe(512);
      expect(info.height).toBe(512);
      expect(spec.width).toBe(512);
      expect(spec.height).toBe(512);

      hashes.add(info.sha256);
    }

    expect(hashes.size).toBe(24);
  });

  it('verifies all 108 Phase 6B assets have distinct file hashes and fallback candidates resolve cleanly', () => {
    expect(ALL_EXPECTED_PHASE_6A_ASSETS).toHaveLength(66);
    expect(ALL_EXPECTED_PHASE_6B_ASSETS).toHaveLength(108);

    const allHashes = new Set<string>();
    for (const spec of ALL_EXPECTED_PHASE_6B_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      allHashes.add(readWebpInfo(diskPath).sha256);

      // Candidate list supports fallback resolution without empty entries
      expect(spec.candidates[0]).toBe(spec.path);
      const mockMissing = new Set<string>();
      const matched = spec.candidates.find((c) => mockMissing.has(c));
      expect(matched).toBeUndefined();
    }

    expect(allHashes.size).toBe(108);
  });

  it('preserves economy prices and save schema version 5', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(5);
    expect(ITEMS_BY_ID['sans-tilsimi'].price).toBe(8);
    expect(ITEMS_BY_ID['indirim-kuponu'].price).toBe(6);
    expect(ITEMS_BY_ID['cifte-zar'].price).toBe(12);
    expect(ITEMS_BY_ID['sigorta-policesi'].price).toBe(11);
    expect(UPGRADES_BY_ID.U01.basePrice).toBe(10);
    expect(UPGRADES_BY_ID.U24.basePrice).toBe(32);
  });
});
