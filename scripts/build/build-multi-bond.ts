/**
 * npm run build:multi — engine lineups for the community multi-bond archetypes (data/curated/<season>/multi-bond.json)
 * → data/derived/<season>/multi-bond-lineups.json. Grade D (引擎推导，未经实测).
 * Not part of prebuild: the 变形同构体 search runs the solver dozens of times per archetype (minutes in total);
 * rerun after build_multi_bond.py or engine changes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadSeasonForTest } from '../../tests/helpers';
import { calculate, suggestConversions, ISOMORPH_LIMITATION } from '../../src/engine/lineup';
import { summarize } from '../../src/engine/guides';

const index = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
const sid: string = process.argv[2] ?? index.current;
const d = loadSeasonForTest(sid);
const cur = JSON.parse(fs.readFileSync(path.join('data', 'curated', sid, 'multi-bond.json'), 'utf8')) as { items: { id: string; name: string; bondIds: string[]; strategyId: string | null }[] };
/** 变形同构体 assumed available per strategy (assumption, shown on the page):
 *  变形同构「变形者集群」: “每5回合获得1件特殊装备<变形同构体>” → rounds 5/10/15 → 3;
 *  森蚺「暴躁铁皮」: none from the strategy; 2 assumed from 缪尔赛思 (精锐 gives 2) or the 6-tier shop. */
const ISOMORPHS: Record<string, { n: number; why: string }> = {
  'strat.band_damaztic': { n: 3, why: '策略原文“每5回合获得1件变形同构体”，按第 5/10/15 回合计 3 件' },
  'strat.band_mech': { n: 2, why: '策略本身不给；按缪尔赛思（精锐时获得 2 件）或 6 阶商店拿到 2 件假设' },
};
const ops = new Map(d.operators.map((o) => [o.id, o]));
const withConversions = (cs: { opId: string; bondId: string }[]) => {
  const m = new Map(ops);
  for (const c of cs) { const o = m.get(c.opId); if (o) m.set(c.opId, { ...o, bondIds: [...new Set([...o.bondIds, c.bondId])] }); }
  return m;
};
const out: Record<string, unknown> = {};
const t0 = Date.now();
for (const it of cur.items) {
  const input = { targetBondIds: it.bondIds, strategyIds: it.strategyId ? [it.strategyId] : [] };
  const iso = it.strategyId ? ISOMORPHS[it.strategyId] : undefined;
  const r0 = calculate(d, input);
  const r = iso ? suggestConversions(d, input, iso.n) : null;
  out[it.id] = {
    targets: it.bondIds,
    base: summarize(r0.best.overall, it.bondIds, ops),
    baseInfeasible: r0.infeasibleReason ?? null,
    isomorphs: iso ? { assumed: iso.n, why: iso.why } : null,
    // members' bonds after conversion, so a converted unit is not labelled as a non-member
    converted: r && r.conversions?.length ? summarize(r.best.overall, it.bondIds, withConversions(r.conversions)) : null,
    conversions: r?.conversions ?? [],
    convertedInfeasible: r?.infeasibleReason ?? null,
  };
  console.log(it.id, Date.now() - t0, 'ms', r?.conversions?.length ?? 0, 'conversions');
}
fs.writeFileSync(path.join('data', 'derived', sid, 'multi-bond-lineups.json'), JSON.stringify({
  _meta: { grade: 'D', generatedAt: new Date().toISOString(), note: '引擎按流派的盟约组合与策略求解的阵容（综合最优）；变形同构体数量为假设，见每条的 isomorphs.why。', isomorphLimitation: ISOMORPH_LIMITATION },
  items: out,
}));
console.log('done', cur.items.length, 'archetypes', Date.now() - t0, 'ms');
