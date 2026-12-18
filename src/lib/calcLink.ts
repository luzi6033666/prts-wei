/** Links that open a guide's lineup in the calculator (server only: the engine checks at build time that the link leads to a result). */
import fs from 'node:fs';
import path from 'node:path';
import { calculate, type Conversion } from '@/engine/lineup';
import { encodeConversions } from './convParam';
import { loadMultiLineups } from './multiBond';
import { loadRunGuides } from './research';
import { getView } from './view';

export function calcHref(season: string, x: { bondIds: readonly string[]; pool?: readonly string[]; strategyId?: string | null; conversions?: readonly Conversion[] }): string {
  const p = new URLSearchParams();
  if (x.bondIds.length) p.set('bonds', x.bondIds.join(','));
  if (x.pool?.length) p.set('owned', x.pool.map((id) => id.replace(/^op\./, '')).join(','));
  if (x.strategyId) p.set('strategy', x.strategyId);
  if (x.conversions?.length) p.set('conv', encodeConversions(x.conversions));
  return `/${season}/calculator/?` + p.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
}

const cache = new Map<string, { href: string; roster: boolean } | null>();
/**
 * A community archetype in the calculator: its bonds, and its final lineup as the pool when the engine finds a lineup that
 * activates every one of them with today's data (`roster`). Otherwise only the bonds are passed: several guides were
 * written before a balance update moved their operators to other bonds. null when the archetype names no bond.
 */
export function archetypeCalc(season: string, id: string): { href: string; roster: boolean } | null {
  const k = season + '/' + id;
  if (cache.has(k)) return cache.get(k)!;
  const { d, r } = getView(season);
  const p = path.join(process.cwd(), 'data', 'derived', season, 'archetype-bonds.json');
  const ab: Record<string, { bondIds: string[] }> = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
  const bondIds = (ab[id]?.bondIds ?? []).filter((b) => r.bond.has(b));
  const run = loadRunGuides(season)?.archetypes.find((a) => a.archetypeId === id);
  const refs = (run?.opRefs ?? {}) as Record<string, { id: string | null } | undefined>;
  const pool = [...new Set((run?.finalLineup?.operators ?? []).map((n) => refs[n]?.id).filter((x): x is string => !!x && r.op.has(x)))];
  let out: { href: string; roster: boolean } | null = null;
  if (bondIds.length) {
    const roster = pool.length >= 6 && !!calculate(d, { targetBondIds: bondIds, pool, boardSize: d.season.constants.maxBoard ?? 8, requireRealActivation: true, beamWidth: 40 }).best.overall?.metrics.feasible;
    out = { href: calcHref(season, { bondIds, pool: roster ? pool : undefined }), roster };
  }
  cache.set(k, out);
  return out;
}

/** a 多盟约流派 in the calculator: the bonds, strategy and conversions of its engine lineup */
export function multiCalc(season: string, it: { id: string; strategyId: string | null; bondIds: string[] }): string {
  const lu = loadMultiLineups(season)?.items[it.id];
  return calcHref(season, { bondIds: lu?.targets ?? it.bondIds, strategyId: it.strategyId, conversions: lu?.converted ? lu.conversions : undefined });
}
