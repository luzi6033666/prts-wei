import type { Metadata } from 'next';
import GraphExplorer, { type GGroup, type GNode, type GraphData } from '@/components/GraphExplorer';
import { PageHead } from '@/components/ui';
import { getView, seasonParams, stackedBondIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '数据关系图' };

function buildGraph(season: string): GraphData {
  const { d, r } = getView(season);
  const nodes: Record<string, GNode> = {};
  for (const b of d.bonds) nodes[b.id] = { n: b.name, t: 'bond', k: b.kind };
  for (const o of d.operators) nodes[o.id] = { n: o.name, t: 'op', tier: o.tier };
  for (const s of d.strategies) nodes[s.id] = { n: s.name, t: 'strat' };
  for (const e of d.equipment) nodes[e.id] = { n: e.name, t: 'equip', tier: e.tier };
  const tierSort = (ids: string[]) => [...ids].sort((a, b) => (nodes[a]?.tier ?? 0) - (nodes[b]?.tier ?? 0));
  const adj: Record<string, GGroup[]> = {};
  for (const b of d.bonds) {
    const members = r.bondMembers.get(b.id) ?? [];
    const ext = (r.bondStackers.get(b.id) ?? []).filter((o) => !members.includes(o));
    const ov = [...(r.bondOverlap.get(b.id) ?? new Map<string, string[]>()).entries()].sort((x, y) => y[1].length - x[1].length);
    adj[b.id] = [
      { label: '成员干员', ids: tierSort(members) },
      { label: '外部叠层干员', ids: tierSort(ext) },
      { label: '关联策略', ids: r.bondStrategies.get(b.id) ?? [] },
      { label: '关联装备', ids: tierSort(r.bondEquipment.get(b.id) ?? []) },
      { label: '重合盟约', ids: ov.map(([k]) => k), w: ov.map(([, v]) => v.length) },
    ];
  }
  for (const o of d.operators) {
    adj[o.id] = [
      { label: '所属盟约', ids: o.bondIds },
      { label: '叠层目标盟约', ids: stackedBondIds(o).filter((x) => !o.bondIds.includes(x)) },
      { label: '点名策略', ids: r.opStrategies.get(o.id) ?? [] },
      { label: '涉及装备', ids: o.equipmentRefIds },
    ];
  }
  for (const s of d.strategies) {
    adj[s.id] = [
      { label: '关联盟约', ids: [...new Set(s.relatedBondIds)] },
      { label: '点名干员', ids: s.operatorRefIds },
      { label: '涉及装备', ids: s.equipmentRefIds },
    ];
  }
  for (const e of d.equipment) {
    adj[e.id] = [
      { label: '盟约', ids: r.equipBonds.get(e.id) ?? [] },
      { label: '产出干员', ids: r.equipOperators.get(e.id) ?? [] },
      { label: '关联策略', ids: r.equipStrategies.get(e.id) ?? [] },
      { label: '合成', ids: [e.fuse?.with, e.fuse?.result].filter((x): x is string => !!x && !!nodes[x]) },
    ];
  }
  const first = d.bonds.find((b) => b.kind === 'core') ?? d.bonds[0];
  return { nodes, adj, defaultFocus: first.id };
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return (
    <div>
      <PageHead kicker="RELATION GRAPH" title="数据关系图" sub="以一个盟约 / 干员 / 策略 / 装备为中心，按关系类型分组展示。关系由数据 ID 建立（成员名单、特质组件、策略关联字段等）。" />
      <GraphExplorer season={season} data={buildGraph(season)} />
    </div>
  );
}
