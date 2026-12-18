/** Pins for “本局” (lib/run.ts), built at build time from the same data the opening flow lists (server only). */
import { eraOfItem } from './eras';
import { multiCalc } from './calcLink';
import { loadMultiBond, multiHref } from './multiBond';
import { pinOfArchetype, pinOfFresh } from './pinOf';
import type { RunPin } from './run';
import { loadStartData, type StartData } from './start';
import { assetPath } from './assets';
import { getView } from './view';

const cache = new Map<string, StartData | null>();
const start = (season: string) => { if (!cache.has(season)) cache.set(season, loadStartData(season)); return cache.get(season)!; };

/** a community archetype (道中速查 / 完整攻略 / 逐条引文 pages) */
export function communityPin(season: string, id: string): RunPin | null {
  const d = start(season);
  const a = d?.archetypes.find((x) => x.id === id);
  return d && a ? pinOfArchetype(season, d, a) : null;
}

/** a 多盟约流派 page: every one of them, not only those with claims since the update */
export function multiPin(season: string, id: string): RunPin | null {
  const d = start(season);
  const it = loadMultiBond(season)?.items.find((x) => x.id === id);
  if (!d || !it) return null;
  const st = it.strategyId ? getView(season).d.strategies.find((s) => s.id === it.strategyId) : undefined;
  return pinOfFresh(season, d, {
    id: it.id, href: multiHref(season, it.id), name: it.name, bondIds: it.bondIds.filter((b) => d.bonds.some((x) => x.id === b)),
    strategy: st ? { id: st.id, name: st.name, slug: st.id.slice(st.id.indexOf('.') + 1), img: assetPath(season, 'strat', st.id) } : null,
    calc: multiCalc(season, it), era: eraOfItem(season, it.claims),
  });
}
