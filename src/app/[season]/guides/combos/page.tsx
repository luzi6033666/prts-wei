import type { Metadata } from 'next';
import { loadDerived } from '@/lib/derived';
import { PageHead, Section, TableWrap, Missing } from '@/components/ui';
import { EngineNote, BondLink, GradeTag, names } from '@/components/analysis/common';
import { GRADE_LABEL, type PairAnalysis } from '@/engine/synergy';

export const metadata: Metadata = { title: '盟约组合评分' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) return <div><PageHead kicker="COMBOS" title="盟约组合评分" /><Missing reason="历史版本不提供攻略分析" /></div>;
  const { op } = names(season);
  const order: PairAnalysis['grade'][] = ['S', 'A', 'conditional', 'B', 'C', 'not_recommended'];
  return (
    <div>
      <PageHead kicker="COMBOS · 组合分析" title="盟约组合评分" sub="核心盟约 × 其他盟约，全部组合。评分 = 干员重合 + 交叉叠层 + 事件联动 + 叠层效率 + 成型难度（明细见每行）。" />
      <EngineNote />
      {order.map((g) => {
        const list = der.pairs.filter((p) => p.grade === g);
        if (!list.length) return null;
        return (
          <Section key={g} title={GRADE_LABEL[g]} note={`${list.length} 组`}>
            <TableWrap>
              <table className="tbl min-w-[900px]">
                <thead><tr><th>组合</th><th>分级</th><th className="text-right">评分</th><th>评分明细</th><th>理由 / 注意</th><th>事件联动</th></tr></thead>
                <tbody>{list.map((p) => (
                  <tr key={p.a + p.b} id={(p.a + '-' + p.b).replace(/\./g, '_')}>
                    <td className="whitespace-nowrap"><BondLink season={season} id={p.a} /> + <BondLink season={season} id={p.b} /></td>
                    <td><GradeTag g={p.grade} /></td>
                    <td className="num text-right">{p.score.toFixed(1)}</td>
                    <td className="text-[11px] text-muted">{p.breakdown.filter((x) => x.value > 0).map((x) => <div key={x.label}>{x.label} +{x.value.toFixed(1)}：{x.detail}</div>)}</td>
                    <td className="text-xs text-muted">{p.reasons.map((r, i) => <div key={i}>{r}</div>)}{p.cautions.map((r, i) => <div key={'c' + i} className="text-warn">{r}</div>)}</td>
                    <td className="text-[11px] text-muted">{p.links.slice(0, 4).map((l, i) => <div key={i} title={l.evidence}>{l.label}：{l.producer.name} → {l.consumer.name}</div>)}{p.crossStackers.filter((c) => c.direction !== 'both').slice(0, 3).map((c) => <div key={c.opId}>{op.get(c.opId)?.name} 单向叠层（{c.direction}）</div>)}</td>
                  </tr>))}</tbody>
              </table>
            </TableWrap>
          </Section>
        );
      })}
    </div>
  );
}
