import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_BUSINESS_ABILITY_ASSETS,
  ALL_BUSINESS_INTERIOR_ASSETS,
  ALL_BUSINESS_LEVEL_ASSETS,
  ALL_CHANCE_CARD_ASSETS,
  ALL_EVENT_ASSETS,
  ALL_EXPECTED_PHASE_1_5_ASSETS,
  ALL_EXPECTED_PHASE_6A_ASSETS,
  ALL_EXPECTED_PHASE_6B_ASSETS,
  ALL_EXPECTED_PHASE_6C_ASSETS,
  ALL_EXPECTED_PHASE_6D_ASSETS,
  ALL_ITEM_ASSETS,
  ALL_REWARD_CARD_ASSETS,
  ALL_UPGRADE_ASSETS,
  BUSINESS_CARD_ASSETS,
  BUSINESS_ABILITY_ASSETS,
  BUSINESS_INTERIOR_ASSETS,
  BUSINESS_LEVEL_ASSETS,
  BUSINESS_PORTRAIT_ASSETS,
  CHARACTER_CARD_ASSETS,
  CHARACTER_PORTRAIT_ASSETS,
  PATI_KAFE_LEVEL_ASSETS,
  resolveBusinessInteriorSpec,
  resolveBusinessShowcaseSpec,
} from '@/game-data/assets';
import { BUSINESS_ABILITY_CATALOG } from '@/game-data/business-abilities';
import { BUSINESSES } from '@/game-data/businesses';
import { CHARACTERS } from '@/game-data/characters';
import { scanAvailableAssets } from '@/lib/asset-scanner';

describe('Phase 1.5 Asset Manifest & Mapping', () => {
  it('verifies all 41 WebP assets exist on disk with valid dimensions', () => {
    expect(ALL_EXPECTED_PHASE_1_5_ASSETS).toHaveLength(41);

    const scanned = new Set(scanAvailableAssets());
    for (const asset of ALL_EXPECTED_PHASE_1_5_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', asset.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(scanned.has(asset.path)).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
    }
  });

  it('maps all 6 characters and all 6 businesses to dedicated cards and portraits', () => {
    expect(CHARACTERS).toHaveLength(6);
    for (const char of CHARACTERS) {
      expect(CHARACTER_CARD_ASSETS[char.id].path).toBe(`/assets/characters/${char.id}.webp`);
      expect(CHARACTER_PORTRAIT_ASSETS[char.id].path).toBe(
        `/assets/characters/portraits/${char.id}.webp`,
      );
    }

    expect(BUSINESSES).toHaveLength(6);
    for (const biz of BUSINESSES) {
      expect(BUSINESS_CARD_ASSETS[biz.id].path).toBe(`/assets/businesses/${biz.id}.webp`);
      expect(BUSINESS_PORTRAIT_ASSETS[biz.id].path).toBe(
        `/assets/businesses/portraits/${biz.id}.webp`,
      );
    }
  });

  it('verifies all 66 Phase 6A WebP assets exist on disk and are scanned cleanly', () => {
    expect(ALL_BUSINESS_LEVEL_ASSETS).toHaveLength(30);
    expect(ALL_EXPECTED_PHASE_6A_ASSETS).toHaveLength(66);

    const uniquePaths = new Set(ALL_EXPECTED_PHASE_6A_ASSETS.map((a) => a.path));
    expect(uniquePaths.size).toBe(66);

    const scanned = new Set(scanAvailableAssets());
    for (const asset of ALL_EXPECTED_PHASE_6A_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', asset.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(scanned.has(asset.path)).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
    }
  });

  it('verifies all 108 Phase 6B WebP assets exist on disk and are scanned cleanly', () => {
    expect(ALL_ITEM_ASSETS).toHaveLength(20);
    expect(ALL_UPGRADE_ASSETS).toHaveLength(24);
    expect(ALL_EXPECTED_PHASE_6B_ASSETS).toHaveLength(108);

    const uniquePaths = new Set(ALL_EXPECTED_PHASE_6B_ASSETS.map((a) => a.path));
    expect(uniquePaths.size).toBe(108);

    const scanned = new Set(scanAvailableAssets());
    for (const asset of ALL_EXPECTED_PHASE_6B_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', asset.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(scanned.has(asset.path)).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
    }
  });

  it('verifies all 162 Phase 6C WebP assets exist on disk and are scanned cleanly', () => {
    expect(ALL_CHANCE_CARD_ASSETS).toHaveLength(40);
    expect(ALL_REWARD_CARD_ASSETS).toHaveLength(12);
    expect(ALL_EVENT_ASSETS).toHaveLength(2);
    expect(ALL_EXPECTED_PHASE_6C_ASSETS).toHaveLength(162);

    const uniquePaths = new Set(ALL_EXPECTED_PHASE_6C_ASSETS.map((a) => a.path));
    expect(uniquePaths.size).toBe(162);

    const scanned = new Set(scanAvailableAssets());
    for (const asset of ALL_EXPECTED_PHASE_6C_ASSETS) {
      const diskPath = path.join(process.cwd(), 'public', asset.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(scanned.has(asset.path)).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
    }
  });

  it('maps all 6 businesses levels 1..5 to their dedicated level sprites and interiors correctly', () => {
    const scanned = new Set(scanAvailableAssets());
    for (const biz of BUSINESSES) {
      for (const level of [1, 2, 3, 4, 5] as const) {
        const resolved = resolveBusinessShowcaseSpec(biz.id, level, scanned);
        expect(resolved.isLevelSpecific).toBe(true);
        expect(resolved.spec.path).toBe(BUSINESS_LEVEL_ASSETS[biz.id][level].path);
        expect(resolved.spec.path).toBe(
          `/assets/businesses/levels/${biz.id}/level-${level}.webp`,
        );
      }

      const interior = resolveBusinessInteriorSpec(biz.id, scanned);
      expect(interior.isGenericInterior).toBe(false);
      expect(interior.src).toBe(`/assets/businesses/interiors/${biz.id}.webp`);
      if (biz.id === 'pati-kafe') {
        expect(resolvedPathCheck(PATI_KAFE_LEVEL_ASSETS[1].path)).toBe(
          '/assets/businesses/levels/pati-kafe/level-1.webp',
        );
      } else {
        expect(interior.spec).toMatchObject({ width: 1536, height: 1024 });
      }
    }
  });
});

describe('Phase 6D artwork', () => {
  it('covers exactly the 173 distinct live WebPs and matches the documented inventory', () => {
    const scanned = scanAvailableAssets().filter((src) => src.endsWith('.webp'));
    const registered = ALL_EXPECTED_PHASE_6D_ASSETS.map((asset) => asset.path);
    const manifest = JSON.parse(fs.readFileSync('docs/phase-6-asset-manifest.json', 'utf8'));

    expect(ALL_BUSINESS_INTERIOR_ASSETS).toHaveLength(7);
    expect(ALL_BUSINESS_ABILITY_ASSETS).toHaveLength(6);
    expect(registered).toHaveLength(173);
    expect([...registered].sort()).toEqual([...scanned].sort());
    expect(manifest.summary).toMatchObject({
      existingWebpCount: 173,
      missingCoreCount: 0,
      missingOptionalCount: 0,
    });
    expect(manifest.existingAssets.map((asset: { relativePath: string }) => asset.relativePath).sort())
      .toEqual(registered.map((src) => `public${src}`).sort());

    const hashes = new Set<string>();
    for (const asset of ALL_EXPECTED_PHASE_6D_ASSETS) {
      const bytes = fs.readFileSync(`public${asset.path}`);
      expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
      expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
      hashes.add(createHash('sha256').update(bytes).digest('hex'));
    }
    expect(hashes.size).toBe(173);
  });

  it('maps a square emblem to every ability in the catalog', () => {
    for (const { id, assetKey } of BUSINESS_ABILITY_CATALOG) {
      expect(BUSINESS_ABILITY_ASSETS[id]).toMatchObject({
        path: `/assets/abilities/${assetKey}.webp`,
        width: 512,
        height: 512,
      });
    }
  });

  it('uses the generic interior when a dedicated file is absent or failed', () => {
    const generic = BUSINESS_INTERIOR_ASSETS.generic.path;
    for (const { id } of BUSINESSES) {
      const primary = BUSINESS_INTERIOR_ASSETS[id].path;
      const onlyGeneric = new Set([generic]);
      expect(resolveBusinessInteriorSpec(id, onlyGeneric)).toMatchObject({
        src: generic,
        isGenericInterior: true,
      });
      const available = new Set([primary, generic]);
      expect(resolveBusinessInteriorSpec(id, available, [primary]).src).toBe(generic);
      expect(resolveBusinessInteriorSpec(id, available, [primary, generic]).src).toBeUndefined();
    }
  });
});

function resolvedPathCheck(p: string): string {
  return p;
}
