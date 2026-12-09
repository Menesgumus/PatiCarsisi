import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.webp', '.png', '.svg']);

let cachedAssets: readonly string[] | null = null;

function collectAssetFiles(dirPath: string, publicRoot: string, result: string[]): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectAssetFiles(fullPath, publicRoot, result);
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      continue;
    }

    const relative = path.relative(publicRoot, fullPath).split(path.sep).join('/');
    result.push(`/${relative}`);
  }
}

export function scanAvailableAssets(): readonly string[] {
  if (cachedAssets !== null) {
    return cachedAssets;
  }

  const publicRoot = path.join(process.cwd(), 'public');
  const assetsRoot = path.join(publicRoot, 'assets');
  const found: string[] = [];
  collectAssetFiles(assetsRoot, publicRoot, found);
  found.sort();
  cachedAssets = found;
  return cachedAssets;
}
