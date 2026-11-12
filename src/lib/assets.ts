/**
 * Self-hosted artwork thumbnails (data/assets/<season>.json, built by scripts/build/fetch_assets.mjs).
 * Artwork © 上海鹰角网络科技有限公司; used as small identification thumbnails on a non-commercial fan site.
 */
import fs from 'node:fs';
import path from 'node:path';

type Manifest = { items: Record<string, { path: string; source: string; sourceUrl: string }> };
const cache = new Map<string, Manifest | null>();
function manifest(season: string): Manifest | null {
  if (!cache.has(season)) {
    const p = path.join(process.cwd(), 'data', 'assets', season + '.json');
    cache.set(season, fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as Manifest) : null);
  }
  return cache.get(season)!;
}
/** kind: 'op' | 'strat' | 'enemy'; id: entity id (op.xxx / strat.xxx) or enemyId */
export function assetPath(season: string, kind: 'op' | 'strat' | 'enemy', id: string): string | null {
  return manifest(season)?.items[kind + ':' + id]?.path ?? null;
}
