import type { Metadata } from 'next';
import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { href } from '@/lib/format';
import { PageHead, Section, TableWrap, Tag, Missing } from '@/components/ui';
import { names, EngineNote, OpLink, BondLink, GradeTag, LineupCard } from '@/components/analysis/common';
import { GRADE_LABEL } from '@/engine/synergy';

export const metadata: Metadata = { title: '攻略中心' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  const { d } = getView(season);
  if (!der) return (<div><PageHead kicker="GUIDES" title="攻略中心" /><Missing reason="历史版本不提供攻略分析" /></div>);
  const { op, strat } = names(season);
  const core = d.bonds.filter((b) => b.kind === 'core');
  const grades = Object.entries(GRADE_LABEL).map(([g, l]) => [l, der.pairs.filter((p) => p.grade === g).length] as const);
  const top = der.pairs.filter((p) => p.grade === 'S').slice(0, 12);
  const st = der.stacking;
  return (
    <div>
      <PageHead kicker="GUIDES · 攻略中心" title="攻略中心" sub={<>当前版本 {d.season.name}【序列{d.season.sequence}】· 数据版本 <span className="num">{d.season.dataVersion}</span> · 引擎生成于 <span className="num">{der.meta.generatedAt.slice(0, 10)}</span></>} />
      <EngineNote>
        <Link href={`/${season}/calculator/`} className="text-accent hover:underline">阵容计算器</Link>
      </EngineNote>

      <Section code="01" title="当前版本推荐体系" note="每个核心盟约的「理论最优」阵容；点击查看完整盟约攻略（含实战稳定 / 低成本 / 高上限路线）">
        <div className="grid gap-3 lg:grid-cols-2">
          {core.map((b) => {
            const g = der.bonds[b.id];
            const l = g?.lineup.routes.theory;
            return (
              <div key={b.id}>
                <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                  <BondLink season={season} id={b.id} />
                  {g?.lineup.partnerId && <>+<BondLink season={season} id={g.lineup.partnerId} /></>}
                  <Link href={`/${season}/guides/bonds/${encodeURIComponent(b.id.slice(5))}/`} className="ml-auto text-xs text-accent hover:underline">完整攻略 →</Link>
                </div>
                {l ? <LineupCard season={season} kind="theory" l={l} /> : <Missing reason="无可行阵容" />}
              </div>
            );
          })}
        </div>
      </Section>

      <Section code="02" title="盟约组合排行" note={<>共 {der.pairs.length} 组：{grades.map(([l, n]) => `${l} ${n}`).join(' · ')} — <Link href={`/${season}/guides/combos/`} className="text-accent hover:underline">全部组合与评分明细</Link></>}>
        <TableWrap>
          <table className="tbl min-w-[720px]">
            <thead><tr><th>组合</th><th>分级</th><th className="text-right">评分</th><th>理由</th><th className="text-right">最少战场位</th></tr></thead>
            <tbody>{top.map((p) => (
              <tr key={p.a + p.b}>
                <td className="whitespace-nowrap"><BondLink season={season} id={p.a} /> + <BondLink season={season} id={p.b} /></td>
                <td><GradeTag g={p.grade} /></td>
                <td className="num text-right">{p.score.toFixed(1)}</td>
                <td className="text-xs text-muted">{p.reasons.slice(0, 2).join('；')}</td>
                <td className="num text-right">{p.minSlots}{p.minSlotsMilestone ? ` / 满编 ${p.minSlotsMilestone}` : ''}</td>
              </tr>))}</tbody>
          </table>
        </TableWrap>
      </Section>

      <Section code="03" title="盟约叠层攻略" note={<Link href={`/${season}/guides/stacking/`} className="text-accent hover:underline">完整叠层排行</Link>}>
        <div className="grid gap-4 md:grid-cols-2">
          <div><h3 className="mb-2 text-sm">多盟约同时叠层</h3><ul className="space-y-1 text-xs">{st.multiBond.slice(0, 8).map((x) => <li key={x.opId} className="flex flex-wrap items-center gap-1"><OpLink season={season} id={x.opId} />{x.bondIds.map((b) => <BondLink key={b} season={season} id={b} />)}<span className="num text-muted">≈{x.total.toFixed(1)}/回合</span></li>)}</ul></div>
          <div><h3 className="mb-2 text-sm">低成本叠层（Ⅰ~Ⅱ阶）</h3><ul className="space-y-1 text-xs">{st.lowCost.slice(0, 8).map((x) => <li key={x.opId + x.bondId} className="flex flex-wrap items-center gap-1"><OpLink season={season} id={x.opId} /><BondLink season={season} id={x.bondId} /><span className="num text-muted">{x.typical ? `${x.typical}/回合` : ''}{x.oneShot ? ` 一次性 ${x.oneShot}` : ''}</span></li>)}</ul></div>
          <div><h3 className="mb-2 text-sm">最稳定（保底叠层）</h3><ul className="space-y-1 text-xs">{st.steadiest.slice(0, 8).map((x) => <li key={x.opId + x.bondId} className="flex flex-wrap items-center gap-1"><OpLink season={season} id={x.opId} /><BondLink season={season} id={x.bondId} /><span className="num text-muted">保底 {x.floor}/回合</span></li>)}</ul></div>
          <div><h3 className="mb-2 text-sm">后期爆发（随层数成长 / 上限提升）</h3><ul className="space-y-1 text-xs">{st.lateBurst.slice(0, 8).map((x) => <li key={x.opId} className="flex items-start gap-1"><OpLink season={season} id={x.opId} /><span className="text-muted">{x.why}</span></li>)}</ul></div>
        </div>
      </Section>

      <Section code="04" title="策略专属攻略" note="选择策略后应该怎么玩：首选/次选核心盟约、附加盟约、四种路线">
        <TableWrap>
          <table className="tbl min-w-[720px]">
            <thead><tr><th>策略</th><th>发起人</th><th>首选体系</th><th>依据</th></tr></thead>
            <tbody>{d.strategies.map((s) => {
              const g = der.strategies[s.id]; const r = g?.routes[0];
              return (
                <tr key={s.id}>
                  <td className="whitespace-nowrap"><Link href={href.strat(season, s.id) + '#analysis'} className="text-accent hover:underline">{s.name}</Link></td>
                  <td className="text-xs text-muted">{s.initiator}</td>
                  <td className="whitespace-nowrap">{r ? <><BondLink season={season} id={r.coreId} />{r.partnerId && <> + <BondLink season={season} id={r.partnerId} /></>}</> : '—'}</td>
                  <td className="text-xs text-muted">{g?.generic ? <Tag>通用策略</Tag> : null} {r?.evidence[0]}</td>
                </tr>);
            })}</tbody>
          </table>
        </TableWrap>
      </Section>

      <Section code="05" title="强度排行榜（叠层效率）" note="按典型每回合叠层排序；依赖可调假设，非实测">
        <TableWrap>
          <table className="tbl"><thead><tr><th>#</th><th>干员</th><th>盟约</th><th className="text-right">典型/回合</th><th>可靠性</th></tr></thead>
            <tbody>{st.highEfficiency.map((x, i) => (<tr key={x.opId + x.bondId}><td className="num">{i + 1}</td><td><OpLink season={season} id={x.opId} /></td><td><BondLink season={season} id={x.bondId} /></td><td className="num text-right text-accent">{x.typical}</td><td className="text-xs text-muted">{x.reliability}</td></tr>))}</tbody></table>
        </TableWrap>
        <p className="mt-2 text-[11px] text-dim">没有任何官方或社区使用率数据接入，本站不提供“热门”排行。{op.size} 名干员、{strat.size} 个策略全部参与计算。</p>
      </Section>
    </div>
  );
}
