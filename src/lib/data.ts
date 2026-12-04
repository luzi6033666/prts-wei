/**
 * Server-side data access (build time). Pages and scripts read the JSON database through this module only.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { SeasonData, Season, Bond, Operator, Strategy, Equipment, GameEvent, Mode, SourceEntry, Boss, Enemy, EnemyTypeGroup, GameMap, DiyFile } from './schema';

const DATA_DIR = path.join(process.cwd(), 'data');

function read<T>(...p: string[]): T {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, ...p), 'utf8')) as T;
}

export interface SeasonIndexEntry { id: string; name: string; sequence: string | null; phase: string; isCurrent: boolean; dataVersion: string; counts: Record<string, number>; /** archive versions: shown after the name, e.g. 序列Ⅰ（12.02 调整前） */ label?: string }
export interface DataIndex { current: string; generatedAt: string; seasons: SeasonIndexEntry[] }

let indexCache: DataIndex | null = null;
export function getIndex(): DataIndex {
  return (indexCache ??= read<DataIndex>('index.json'));
}

const cache = new Map<string, SeasonData>();
export function loadSeason(seasonId: string): SeasonData {
  const hit = cache.get(seasonId);
  if (hit) return hit;
  if (!getIndex().seasons.some((s) => s.id === seasonId)) throw new Error(`unknown season ${seasonId}`);
  const ev = read<{ events: GameEvent[] }>('seasons', seasonId, 'events.json');
  const opt = <T>(file: string, fallback: T): T => (fs.existsSync(path.join(DATA_DIR, 'seasons', seasonId, file)) ? read<T>('seasons', seasonId, file) : fallback);
  const en = opt<{ types: EnemyTypeGroup[]; enemies: Enemy[] }>('enemies.json', { types: [], enemies: [] });
  const d: SeasonData = {
    season: read<Season>('seasons', seasonId, 'season.json'),
    bonds: read<Bond[]>('seasons', seasonId, 'bonds.json'),
    operators: read<Operator[]>('seasons', seasonId, 'operators.json'),
    strategies: read<Strategy[]>('seasons', seasonId, 'strategies.json'),
    equipment: read<Equipment[]>('seasons', seasonId, 'equipment.json'),
    events: ev.events,
    modes: read<Mode[]>('seasons', seasonId, 'modes.json'),
    bosses: opt<Boss[]>('bosses.json', []),
    enemies: en.enemies,
    enemyTypes: en.types,
    maps: opt<GameMap[]>('maps.json', []),
  };
  cache.set(seasonId, d);
  return d;
}

/** 自选干员 (data/seasons/<id>/diy.json, scripts/build/build_diy.py); null when the season has none */
export function loadDiy(seasonId: string): DiyFile | null {
  const p = path.join(DATA_DIR, 'seasons', seasonId, 'diy.json');
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as DiyFile) : null;
}

/** archive versions taken from this season (scripts/build/archive_season.py), newest first */
export function archivesOf(season: string): string[] {
  // for an archive: the other archives of the season it was taken from (an operator that left in an earlier update is
  // only in an earlier archive; found by rehearsing a second in-season update, scripts/build/version_update.py)
  const line = loadSeason(season).season.archive?.of ?? season;
  return getIndex().seasons.filter((s) => s.id !== season && s.id !== line && loadSeason(s.id).season.archive?.of === line).map((s) => s.id);
}

/** a version block id (V3_1_1) → its season, label and whether it is the season's first block. Research entries name
 *  the block whose game data they were checked against (mechanics.json asOf). */
let blockCache: Map<string, { seasonId: string; label: string; first: boolean }> | null = null;
export function versionBlockInfo(id: string | null | undefined): { seasonId: string; label: string; first: boolean } | null {
  if (!blockCache) {
    blockCache = new Map();
    for (const s of getIndex().seasons) {
      (loadSeason(s.id).season.versions ?? []).forEach((v, i) => { if (!blockCache!.has(v.id)) blockCache!.set(v.id, { seasonId: s.id, label: v.label, first: i === 0 }); });
    }
  }
  return id ? blockCache.get(id) ?? null : null;
}

export function loadCurrent(): SeasonData {
  return loadSeason(getIndex().current);
}

let srcCache: SourceEntry[] | null = null;
export function getSources(): SourceEntry[] {
  return (srcCache ??= read<SourceEntry[]>('sources.json'));
}

/** Curated research layer (mechanics notes, verified analysis). Optional per season. */
const curatedCache = new Map<string, unknown>();
export function loadCurated<T>(seasonId: string, file: string, fallback: T): T {
  const p = path.join(DATA_DIR, 'curated', seasonId, file);
  if (curatedCache.has(p)) return curatedCache.get(p) as T;
  if (!fs.existsSync(p)) return fallback;
  const v = JSON.parse(fs.readFileSync(p, 'utf8')) as T;
  curatedCache.set(p, v);
  return v;
}