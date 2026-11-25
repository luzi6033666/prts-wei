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
export type AssetKind = 'op' | 'strat' | 'enemy' | 'equip' | 'map';
/** multiplayer achievement-trophy tier icons keyed by the game's icon id (data/assets/trophy-icons.json, built by
 *  scripts/build/fetch_trophy_icons.mjs); empty when the season has none */
export function trophyIcons(season: string): Record<string, { path: string; sourceUrl: string }> {
  const p = path.join(process.cwd(), 'data', 'assets', 'trophy-icons.json');
  if (!fs.existsSync(p)) return {};
  return (JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, Record<string, { path: string; sourceUrl: string }>>)[season] ?? {};
}

/** the season's theme art (data/assets/season-art.json, built by scripts/build/fetch_season_art.mjs), or null */
export function seasonArt(season: string): { path: string; width: number; height: number; sourceUrl: string } | null {
  const p = path.join(process.cwd(), 'data', 'assets', 'season-art.json');
  if (!fs.existsSync(p)) return null;
  return (JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, { path: string; width: number; height: number; sourceUrl: string }>)[season] ?? null;
}
/** ids of one kind that have a thumbnail, in manifest order */
export function assetIds(season: string, kind: AssetKind): string[] {
  const p = kind + ':';
  return Object.keys(manifest(season)?.items ?? {}).filter((k) => k.startsWith(p)).map((k) => k.slice(p.length));
}
/** kind + id: op/strat/equip use the entity id (op.xxx / strat.xxx / equip.xxx), enemy the enemyId, map `<mapId>_<fieldIndex>` (PRTS screenshot) */
export function assetPath(season: string, kind: AssetKind, id: string): string | null {
  return manifest(season)?.items[kind + ':' + id]?.path ?? null;
}
/** Full manifest entry (self-hosted path + where the original came from), for captions that credit the source. */
export function assetEntry(season: string, kind: AssetKind, id: string): { path: string; source: string; sourceUrl: string } | null {
  return manifest(season)?.items[kind + ':' + id] ?? null;
}
