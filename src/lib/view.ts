/**
 * Server-only view helpers built on data.ts / relations.ts. Results are cached per season so that
 * ~1000 statically generated pages do not rebuild relations repeatedly.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getIndex, loadSeason, getSources, loadCurated } from './data';
import { buildRelations, componentBondIds, type Relations } from './relations';
import type { SeasonData, SourceEntry, Operator, Strategy } from './schema';

export interface View { d: SeasonData; r: Relations }
const viewCache = new Map<string, View>();
export function getView(seasonId: string): View {
  let v = viewCache.get(seasonId);
  if (!v) {
    const d = loadSeason(seasonId);
    v = { d, r: buildRelations(d) };
    viewCache.set(seasonId, v);
  }
  return v;
}

export const seasonIds = () => getIndex().seasons.map((s) => s.id);
export const seasonParams = () => seasonIds().map((season) => ({ season }));
export const isSeason = (s: string) => seasonIds().includes(s);

let srcMap: Map<string, SourceEntry> | null = null;
export function sourceMap(): Map<string, SourceEntry> {
  if (srcMap) return srcMap;
  srcMap = new Map(getSources().map((s) => [s.id, s]));
  // curated research layers may register extra sources (data/curated/<season>/sources-extra.json)
  for (const sid of seasonIds()) for (const s of loadCurated<SourceEntry[]>(sid, 'sources-extra.json', [])) if (!srcMap.has(s.id)) srcMap.set(s.id, s);
  return srcMap;
}

export interface ValidationFinding { level: string; season?: string; check: string; message: string; id?: string }
export interface ValidationReport { generatedAt: string; summary: Record<string, Record<string, number>>; counts: Record<string, number>; findings: ValidationFinding[] }
let reportCache: ValidationReport | null | undefined;
export function loadValidation(): ValidationReport | null {
  if (reportCache !== undefined) return reportCache;
  const p = path.join(process.cwd(), 'reports', 'validation', 'report.json');
  reportCache = fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as ValidationReport) : null;
  return reportCache;
}

/** Findings counted per level / check for one season. */
export function seasonValidation(seasonId: string) {
  const rep = loadValidation();
  if (!rep) return null;
  const f = rep.findings.filter((x) => x.season === seasonId);
  const byLevel: Record<string, number> = {};
  const byCheck: Record<string, { level: string; n: number }> = {};
  for (const x of f) {
    byLevel[x.level] = (byLevel[x.level] ?? 0) + 1;
    const k = x.level + ':' + x.check;
    byCheck[k] = { level: x.level, n: (byCheck[k]?.n ?? 0) + 1 };
  }
  return { generatedAt: rep.generatedAt, findings: f, byLevel, byCheck };
}

/** Ids flagged by a validation check (e.g. trait-unparsed) for a season. */
export function flaggedIds(seasonId: string, check: string): Set<string> {
  const rep = loadValidation();
  return new Set((rep?.findings ?? []).filter((x) => x.season === seasonId && x.check === check && x.id).map((x) => x.id as string));
}

/** Unpacked source entries (commit info) that a season cites. */
export function seasonUnpackSources(seasonId: string): SourceEntry[] {
  const { d } = getView(seasonId);
  const m = sourceMap();
  return d.season.sources.map((id) => m.get(id)).filter((s): s is SourceEntry => !!s);
}

export function latestVerifiedAt(d: SeasonData): string | null {
  let best: string | null = null;
  for (const arr of [d.bonds, d.operators, d.strategies, d.equipment, d.events]) for (const x of arr) if (!best || x.verifiedAt > best) best = x.verifiedAt;
  return best;
}

export function stackedBondIds(o: Operator): string[] {
  const s = new Set<string>();
  for (const c of [...o.trait.components.base, ...o.trait.components.elite]) {
    if (c.kind === 'add_layers' || c.kind === 'convert_temp_layers') for (const b of componentBondIds(c)) s.add(b);
  }
  return [...s];
}
export function hasStacking(o: Operator): boolean {
  return [...o.trait.components.base, ...o.trait.components.elite].some((c) => c.kind === 'add_layers' || c.kind === 'convert_temp_layers');
}

/** Relation degree (number of ID-based links). Used only for "高关联度" ordering; NOT usage rate. */
export function opDegree(v: View, o: Operator): number {
  return o.bondIds.length + stackedBondIds(o).length + (v.r.opStrategies.get(o.id)?.length ?? 0) + o.equipmentRefIds.length;
}
export function stratDegree(s: Strategy): number {
  return new Set(s.relatedBondIds).size + s.operatorRefIds.length + s.equipmentRefIds.length;
}

/** Curated mechanics research (optional file produced by the mechanics researcher). */
/** All registered sources incl. curated extras, for the sources page. */
export function allSources(): SourceEntry[] { return [...sourceMap().values()]; }

export function loadMechanics(seasonId: string): unknown | null {
  return loadCurated<unknown | null>(seasonId, 'mechanics.json', null);
}