/**
 * npm run build:multi — engine lineups for the community multi-bond archetypes (data/curated/<season>/multi-bond.json)
 * → data/derived/<season>/multi-bond-lineups.json. Grade D (引擎推导，未经实测).
 * Not part of prebuild: the 变形同构体 search runs the solver dozens of times per archetype (about 7 minutes for 25).
 *
 * --incremental (nightly refresh): reuse the stored lineup of an archetype when its id is unchanged (the id encodes the bond
 * set and the strategy) and the fingerprint matches — a hash of the engine sources, the season data and this script.
 * Any engine / data / script change makes every archetype recompute. `_meta.dataVersion` is the season data the lineups
 * were solved for; validate:data refuses lineups for another data version (derived-stale).
 * usage: tsx scripts/build/build-multi-bond.ts [season] [--incremental]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadSeasonForTest } from '../../tests/helpers';
import { calculate, suggestConversions, ISOMORPH_LIMITATION } from '../../src/engine/lineup';
import { summarize } from '../../src/engine/guides';

const args = process.argv.slice(2);
const index = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
const sid: string = args.find((a) => !a.startsWith('--')) ?? index.current;
const incremental = args.includes('--incremental');
const d = loadSeasonForTest(sid);
const cur = JSON.parse(fs.readFileSync(path.join('data', 'curated', sid, 'multi-bond.json'), 'utf8')) as { items: { id: string; name: string; bondIds: string[]; strategyId: string | null }[] };
const outPath = path.join('data', 'derived', sid, 'multi-bond-lineups.json');

/** 变形同构体 assumed available per strategy (assumption, shown on the page):
 *  变形同构「变形者集群」: “每5回合获得1件特殊装备<变形同构体>” → rounds 5/10/15 → 3;
 *  森蚺「暴躁铁皮」: none from the strategy; 2 assumed from 缪尔赛思 (精锐 gives 2) or the 6-tier shop. */
const ISOMORPHS: Record<string, { n: number; why: string }> = {
  'strat.band_damaztic': { n: 3, why: '策略原文“每5回合获得1件变形同构体”，按第 5/10/15 回合计 3 件' },
  'strat.band_mech': { n: 2, why: '策略本身不给；按缪尔赛思（精锐时获得 2 件）或 6 阶商店拿到 2 件假设' },
};

function fingerprint(): string {
  const h = crypto.createHash('sha1');
  const files = [
    ...fs.readdirSync('src/engine').filter((f) => f.endsWith('.ts')).sort().map((f) => path.join('src/engine', f)),
    ...fs.readdirSync(path.join('data', 'seasons', sid)).filter((f) => f.endsWith('.json')).sort().map((f) => path.join('data', 'seasons', sid, f)),
    'scripts/build/build-multi-bond.ts',
  ];
  for (const f of files) h.update(f).update(fs.readFileSync(f));
  return h.digest('hex').slice(0, 16);
}

const fp = fingerprint();
type Stored = { _meta?: { fingerprint?: string; generatedAt?: string }; items: Record<string, unknown> };
const prev = incremental && fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) as Stored : null;
const reuse = prev?._meta?.fingerprint === fp ? prev.items : {};
if (incremental) console.log(prev ? (prev._meta?.fingerprint === fp ? 'fingerprint unchanged: reusing stored lineups' : 'fingerprint changed: recomputing all') : 'no stored lineups: computing all');

const ops = new Map(d.operators.map((o) => [o.id, o]));
/** members' bonds after conversion, so a converted unit is not labelled as a non-member */
const withConversions = (cs: { opId: string; bondId: string }[]) => {
  const m = new Map(ops);
  for (const c of cs) { const o = m.get(c.opId); if (o) m.set(c.opId, { ...o, bondIds: [...new Set([...o.bondIds, c.bondId])] }); }
  return m;
};
const out: Record<string, unknown> = {};
const t0 = Date.now();
let computed = 0;
for (const it of cur.items) {
  if (reuse[it.id]) { out[it.id] = reuse[it.id]; continue; }
  const input = { targetBondIds: it.bondIds, strategyIds: it.strategyId ? [it.strategyId] : [] };
  const iso = it.strategyId ? ISOMORPHS[it.strategyId] : undefined;
  const r0 = calculate(d, input);
  const r = iso ? suggestConversions(d, input, iso.n) : null;
  out[it.id] = {
    targets: it.bondIds,
    base: summarize(r0.best.overall, it.bondIds, ops),
    baseInfeasible: r0.infeasibleReason ?? null,
    isomorphs: iso ? { assumed: iso.n, why: iso.why } : null,
    converted: r && r.conversions?.length ? summarize(r.best.overall, it.bondIds, withConversions(r.conversions)) : null,
    conversions: r?.conversions ?? [],
    convertedInfeasible: r?.infeasibleReason ?? null,
  };
  computed++;
  console.log(it.id, Date.now() - t0, 'ms', r?.conversions?.length ?? 0, 'conversions');
}
fs.writeFileSync(outPath, JSON.stringify({
  _meta: { grade: 'D', dataVersion: d.season.dataVersion, generatedAt: computed || !prev?._meta?.generatedAt ? new Date().toISOString() : prev._meta.generatedAt, fingerprint: fp,
    note: '引擎按流派的盟约组合与策略求解的阵容（综合最优）；变形同构体数量为假设，见每条的 isomorphs.why。', isomorphLimitation: ISOMORPH_LIMITATION },
  items: out,
}));
console.log(`done ${cur.items.length} archetypes, computed ${computed}, reused ${cur.items.length - computed}, ${Date.now() - t0} ms`);
