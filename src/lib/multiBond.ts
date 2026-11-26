/**
 * 多盟约流派 (grade D): community archetypes combining several bonds (data/curated/<season>/multi-bond.json, built by
 * scripts/build/build_multi_bond.py from the 攻略动态 claims) and their engine lineups
 * (data/derived/<season>/multi-bond-lineups.json, npm run build:multi).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LineupSummary } from '@/engine/guides';
import { loadCurated } from './data';

export interface MultiClaim { postId: string; url: string | null; title: string | null; author: string | null; date: string | null; platform: string | null; type: string; statement: string; quote: string }
export interface MultiConversion { op: string; opId: string | null; bondId: string; quote: string; postId: string }
export interface MultiArchetype {
  id: string; name: string; aliases: string[]; bondIds: string[]; strategyId: string | null;
  conversions: MultiConversion[]; claims: MultiClaim[]; evidence: string[];
}
export interface MultiFile { _meta: { note: string; from: string }; items: MultiArchetype[] }

export interface MultiLineup {
  targets: string[];
  base: LineupSummary | null;
  baseInfeasible: string | null;
  isomorphs: { assumed: number; why: string } | null;
  converted: LineupSummary | null;
  conversions: { opId: string; bondId: string; equipId: string | null }[];
  convertedInfeasible: string | null;
}
export interface MultiLineupFile { _meta: { generatedAt: string; note: string; isomorphLimitation: string }; items: Record<string, MultiLineup> }

export function loadMultiBond(season: string): MultiFile | null {
  const f = loadCurated<MultiFile | null>(season, 'multi-bond.json', null);
  return f && Array.isArray(f.items) ? f : null;
}

export function loadMultiLineups(season: string): MultiLineupFile | null {
  const p = path.join(process.cwd(), 'data', 'derived', season, 'multi-bond-lineups.json');
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as MultiLineupFile) : null;
}

/** URL slug of an archetype: `multi.stead_victoria.band_jesica` → `stead_victoria-band_jesica` (no dots in the path). */
export const multiSlug = (id: string) => id.replace(/^multi\./, '').replace(/\./g, '-');
export const multiHref = (season: string, id: string) => `/${season}/guides/multi/${encodeURIComponent(multiSlug(id))}/`;
/** strategies whose archetypes work by converting operators (变形同构体 / 森蚺's 暴躁铁皮) */
export const CONVERSION_STRATEGIES = new Set(['strat.band_damaztic', 'strat.band_mech']);
