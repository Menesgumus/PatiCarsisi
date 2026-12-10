import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { AUDIO_ASSETS, MUSIC_IDS, SFX_IDS } from '@/game-data/audio-assets';
import manifest from '../../docs/audio-asset-manifest.json';

it('matches every curated file, registry entry and documented source', () => {
  const expected = [...SFX_IDS, ...MUSIC_IDS];
  const production = manifest.assets.filter((asset) => asset.status === 'available');
  expect(production.map((asset) => asset.id).sort()).toEqual(expected.sort());
  expect(manifest.assets.filter((asset) => asset.status === 'test-fixture')).toHaveLength(2);
  const hashes = new Set<string>();
  for (const id of expected) {
    const row = production.find((asset) => asset.id === id)!;
    expect(row.path).toMatch(/^public\/assets\/sounds\//);
    expect(row.redistributionAllowed).toBe(true);
    expect(row.license).toMatch(/^(CC0-1.0|CC-BY-4.0)$/);
    expect(row.sourceUrl).toMatch(/^https:\/\//);
    expect(row.creator).toBeTruthy();
    expect(AUDIO_ASSETS[id]).toEqual({
      kind: row.kind, status: 'available', url: row.path!.slice(6),
    });
    const data = readFileSync(row.path!);
    expect(data.length).toBe(row.fileSizeBytes);
    const digest = createHash('sha256').update(data).digest('hex');
    expect(digest).toBe(row.sha256);
    hashes.add(digest);
    if (row.kind === 'sfx') {
      expect(data.subarray(0, 4).toString()).toBe('RIFF');
      expect(data.subarray(8, 12).toString()).toBe('WAVE');
      expect(data.readUInt16LE(20)).toBe(1);
      expect(data.readUInt16LE(22)).toBe(1);
      expect(data.readUInt32LE(24)).toBe(44100);
      expect(data.readUInt16LE(34)).toBe(16);
      expect(data.readUInt32LE(40) / 88200).toBeCloseTo(row.durationSeconds!, 3);
    }
  }
  expect(hashes.size).toBe(36);
  const live = readdirSync('public/assets/sounds', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== '.gitkeep');
  expect(live).toHaveLength(36);
});
