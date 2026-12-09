import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_BUSINESS_LEVEL_ASSETS,
  ALL_EXPECTED_PHASE_1_5_ASSETS,
  BUSINESS_LEVEL_ASSETS,
  BUSINESS_PORTRAIT_ASSETS,
  clampBusinessLevel,
  resolveBusinessShowcaseSpec,
  type BusinessLevelNumber,
} from '@/game-data/assets';
import { BUSINESSES } from '@/game-data/businesses';
import { getBusinessLevelInfo } from '@/game-engine';
import { SAVE_SCHEMA_VERSION } from '@/lib/storage/keys';

const LEVEL_NUMBERS: readonly BusinessLevelNumber[] = [1, 2, 3, 4, 5];

function readWebpDimensions(filePath: string): {
  validHeader: boolean;
  width: number;
  height: number;
} {
  const buf = fs.readFileSync(filePath);
  const validHeader =
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP';
  if (!validHeader) {
    return { validHeader: false, width: 0, height: 0 };
  }

  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return {
      validHeader: true,
      width: 1 + (buf[24]! | (buf[25]! << 8) | (buf[26]! << 16)),
      height: 1 + (buf[27]! | (buf[28]! << 8) | (buf[29]! << 16)),
    };
  }
  if (chunk === 'VP8 ') {
    return {
      validHeader: true,
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return {
      validHeader: true,
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  return { validHeader: false, width: 0, height: 0 };
}

describe('Phase 6A Business Level Artwork Integration', () => {
  it('registers all 6 businesses with 5 unique level WebP files each (30 total) and preserves 41 baseline assets', () => {
    expect(BUSINESSES).toHaveLength(6);
    expect(ALL_BUSINESS_LEVEL_ASSETS).toHaveLength(30);

    const uniquePaths = new Set(ALL_BUSINESS_LEVEL_ASSETS.map((s) => s.path));
    expect(uniquePaths.size).toBe(30);

    for (const biz of BUSINESSES) {
      const levelsMap = BUSINESS_LEVEL_ASSETS[biz.id];
      expect(Object.keys(levelsMap)).toHaveLength(5);

      for (const lvl of LEVEL_NUMBERS) {
        const spec = levelsMap[lvl];
        expect(spec.path).toBe(`/assets/businesses/levels/${biz.id}/level-${lvl}.webp`);

        const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
        expect(fs.existsSync(diskPath)).toBe(true);

        const dims = readWebpDimensions(diskPath);
        expect(dims.validHeader).toBe(true);
        expect(dims.width).toBe(spec.width);
        expect(dims.height).toBe(spec.height);

        if (biz.id !== 'pati-kafe') {
          expect(dims.width).toBe(768);
          expect(dims.height).toBe(768);
        }
      }
    }

    // All 41 Phase 1.5 original assets remain intact
    expect(ALL_EXPECTED_PHASE_1_5_ASSETS).toHaveLength(41);
    for (const spec of ALL_EXPECTED_PHASE_1_5_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', spec.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
    }
  });

  it('resolves exact business & level sprites and clamps out-of-range level numbers cleanly', () => {
    expect(clampBusinessLevel(-2)).toBe(1);
    expect(clampBusinessLevel(0)).toBe(1);
    expect(clampBusinessLevel(2.8)).toBe(2);
    expect(clampBusinessLevel(9)).toBe(5);

    for (const biz of BUSINESSES) {
      expect(resolveBusinessShowcaseSpec(biz.id, 0).spec.path).toBe(
        `/assets/businesses/levels/${biz.id}/level-1.webp`,
      );
      expect(resolveBusinessShowcaseSpec(biz.id, 6).spec.path).toBe(
        `/assets/businesses/levels/${biz.id}/level-5.webp`,
      );
    }
  });

  it('falls back ONLY to the same business portrait when a level file is missing from availableAssets', () => {
    for (const biz of BUSINESSES) {
      const availableWithoutLevel3 = new Set<string>([
        BUSINESS_PORTRAIT_ASSETS[biz.id].path,
        ...LEVEL_NUMBERS.filter((n) => n !== 3).map(
          (n) => BUSINESS_LEVEL_ASSETS[biz.id][n].path,
        ),
      ]);

      const missingLvl3 = resolveBusinessShowcaseSpec(biz.id, 3, availableWithoutLevel3);
      expect(missingLvl3.isLevelSpecific).toBe(false);
      expect(missingLvl3.spec.path).toBe(`/assets/businesses/portraits/${biz.id}.webp`);
      expect(missingLvl3.spec.path).not.toContain('pati-kafe' === biz.id ? '__never__' : 'pati-kafe');

      const presentLvl4 = resolveBusinessShowcaseSpec(biz.id, 4, availableWithoutLevel3);
      expect(presentLvl4.isLevelSpecific).toBe(true);
      expect(presentLvl4.spec.path).toBe(`/assets/businesses/levels/${biz.id}/level-4.webp`);
    }
  });

  it('preserves upgrade level thresholds (0-1, 2-3, 4-6, 7-9, 10-24) and save schema v5', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(5);

    const cases: [number, BusinessLevelNumber][] = [
      [0, 1],
      [1, 1],
      [2, 2],
      [3, 2],
      [4, 3],
      [6, 3],
      [7, 4],
      [9, 4],
      [10, 5],
      [24, 5],
    ];
    for (const [upgradesCount, expectedLevel] of cases) {
      expect(getBusinessLevelInfo(upgradesCount).level).toBe(expectedLevel);
    }
  });
});
