/** “本局” pins from the opening flow's own entries. Safe in client components. */
import type { RunPin } from './run';
import type { StartArchetype, StartData, StartFresh, StartStrat } from './start';

type Ctx = Pick<StartData, 'bonds' | 'label'>;
const bondsOf = (d: Ctx, ids: string[]) => ids.flatMap((id) => { const b = d.bonds.find((x) => x.id === id); return b ? [{ id, name: b.name, kind: b.kind as string }] : []; });
const stratOf = (season: string, s: StartStrat) => ({ name: s.name, href: `/${season}/strategies/${encodeURIComponent(s.slug)}/#analysis`, img: s.img });

export function pinOfArchetype(season: string, d: Ctx, a: StartArchetype): RunPin {
  const slug = encodeURIComponent(a.slug), run = `/${season}/guides/run/${slug}/`, full = `/${season}/guides/community/${slug}/`;
  return {
    id: a.id, name: a.name, href: a.hasRun ? run : full,
    links: a.hasRun ? [['道中速查', run], ['完整攻略', full]] : [['完整攻略', full]],
    bonds: bondsOf(d, a.bondIds), strats: a.strategies.map((s) => stratOf(season, s)),
    tempo: a.tempo, lineup: a.lineup.map((name, i) => ({ name, id: a.lineupIds[i] ?? null })),
    calc: a.calc, era: a.era, label: d.label,
  };
}

export function pinOfFresh(season: string, d: Ctx, f: Pick<StartFresh, 'id' | 'href' | 'name' | 'bondIds' | 'strategy' | 'calc' | 'era'>): RunPin {
  return {
    id: f.id, name: f.name, href: f.href, links: [['流派页', f.href]],
    bonds: bondsOf(d, f.bondIds), strats: f.strategy ? [stratOf(season, f.strategy)] : [],
    tempo: [], lineup: [], calc: f.calc, era: f.era, label: d.label,
  };
}
