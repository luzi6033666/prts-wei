/**
 * Data for the 开局 decision flow on the season home (ban → 大盟约 → 流派).
 * Everything here is a lookup over existing layers, assembled at build time and handed to the client component
 * as props: the research layer (community consensus, D), community archetypes with their run guides (D), and the
 * strategies' unpacked bond declarations (B). No score is computed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadCurated, loadSeason } from './data';
import { loadCoreBondStacks, loadRunGuides, orderedPairs } from './research';

export interface StartBond { id: string; name: string; kind: 'core' | 'additional'; slug: string }
export interface StartArchetype {
  id: string; slug: string; name: string; partial: boolean;
  /** bonds of the archetype's final lineup (derived/archetype-bonds.json), core bonds first */
  bondIds: string[];
  /** strategy (分队) names the community plays it with */
  strategies: { id: string; name: string; slug: string }[];
  /** 回合 / 本 of each stage, in order; empty = unknown */
  tempo: string[];
  /** operator names of the final lineup as written; empty = unknown */
  lineup: string[];
  hasRun: boolean;
  sources: number;
}
export interface StartData {
  bonds: StartBond[];
  /** core bond id -> additional bonds the community explicitly stacks with it (D) */
  stacks: Record<string, string[]>;
  archetypes: StartArchetype[];
  /** core bond id -> strategies whose unpacked data declares that bond (B) */
  declared: Record<string, { id: string; name: string; slug: string }[]>;
}

const slugOf = (id: string) => id.slice(id.indexOf('.') + 1);

export function loadStartData(season: string): StartData | null {
  const stacks = loadCoreBondStacks(season);
  const community = loadCurated<{ items: { id: string; name: string; bonds: { id: string | null }[]; strategies: { id: string | null }[]; sources: unknown[] }[] } | null>(season, 'community.json', null);
  if (!stacks || !community) return null;
  const d = loadSeason(season);
  const abP = path.join(process.cwd(), 'data', 'derived', season, 'archetype-bonds.json');
  const ab: Record<string, { bondIds: string[] }> = fs.existsSync(abP) ? JSON.parse(fs.readFileSync(abP, 'utf8')) : {};
  const guides = new Map((loadCurated<{ items: { archetypeId: string; completeness?: string }[] } | null>(season, 'guides.json', null)?.items ?? []).map((g) => [g.archetypeId, g]));
  const runs = new Map((loadRunGuides(season)?.archetypes ?? []).map((a) => [a.archetypeId, a]));
  const strat = new Map(d.strategies.map((s) => [s.id, s]));
  const known = new Set(d.bonds.map((b) => b.id));
  const sRef = (id: string) => ({ id, name: strat.get(id)!.name, slug: slugOf(id) });
  return {
    bonds: d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind as 'core' | 'additional', slug: slugOf(b.id) })),
    stacks: Object.fromEntries(Object.entries(stacks.bonds).map(([id, v]) => [id, orderedPairs(v.pairs).filter((p) => p.evidenceLevel === 'strong' && known.has(p.additionalBondId)).map((p) => p.additionalBondId)])),
    archetypes: community.items.map((it) => {
      const run = runs.get(it.id);
      const bondIds = (ab[it.id]?.bondIds?.length ? ab[it.id].bondIds : it.bonds.map((b) => b.id).filter((x): x is string => !!x)).filter((b) => known.has(b));
      return {
        id: it.id, slug: it.id.replace(/^community\./, ''), name: it.name, partial: guides.get(it.id)?.completeness === 'partial',
        bondIds: [...new Set(bondIds)],
        strategies: [...new Set(it.strategies.map((s) => s.id).filter((x): x is string => !!x && strat.has(x)))].map(sRef),
        tempo: run?.stayRounds.map((s) => s.when) ?? [],
        lineup: run?.finalLineup?.operators ?? [],
        hasRun: !!run, sources: it.sources.length,
      };
    }),
    declared: Object.fromEntries(d.bonds.filter((b) => b.kind === 'core').map((b) => [b.id, d.strategies.filter((s) => s.declaredBondIds.includes(b.id)).map((s) => sRef(s.id))])),
  };
}
