import type { Metadata } from 'next';
import { RELIABILITY_LABEL, type Reliability } from '@/engine/stacking';
import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { BAND_TYPE_LABEL, href } from '@/lib/format';
import { Picker, type PickOption } from '@/components/DecisionPickers';
import { loadCommunity } from '@/components/analysis/community';
import { PageHead, Section, TableWrap, Missing } from '@/components/ui';
import { names, EngineNote, OpLink, BondLink, GradeTag } from '@/components/analysis/common';
import { GRADE_LABEL } from '@/engine/synergy';

export const metadata: Metadata = { title: '攻略中心 · GUIDES' };

function QuickCard({ n, title, desc, children }: { n: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="frame cut">
      <div className="cut flex h-full flex-col gap-3 bg-panel p-4">
        <div>
          <div className="num text-[11px] tracking-[0.2em] text-accent">{n}</div>
          <h3 className="mt-1 text-base font-semibold">{title}</h3>
          <p className="mt-1 text-xs text-muted">{desc}</p>
        </div>
        <div className="mt-auto">{children}</div>
      </div>
    </div>
  );
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  const { d } = getView(season);
  if (!der) return (<div><PageHead kicker="GUIDES" title="攻略中心" /><Missing reason="历史版本不提供攻略分析" /></div>);
  const { op, strat } = names(season);
  const core = d.bonds.filter((b) => b.kind === 'core');
  const add = d.bonds.filter((b) => b.kind === 'additional');
  const bondUrl = (id: string) => '/' + season + '/guides/bonds/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/';
  const bondOpts: PickOption[] = [...core, ...add].map((b) => ({ v: bondUrl(b.id), label: b.name + '（' + b.activation.count + ' 人激活）', group: b.kind === 'core' ? '核心盟约' : '附加盟约' }));
  const grades = Object.entries(GRADE_LABEL).map(([g, l]) => [l, der.pairs.filter((p) => p.grade === g).length] as const);
  const top = der.pairs.filter((p) => p.grade === 'S').slice(0, 12);
  const st = der.stacking;
  const community = loadCommunity(season);
  const stratOpts: PickOption[] = [...d.strategies].sort((a, b) => a.name.localeCompare(b.name, 'zh')).map((x) => ({ v: href.strat(season, x.id) + '#analysis', label: x.name + (x.initiator ? '（' + x.initiator + '）' : ''), group: x.bandType ? BAND_TYPE_LABEL[x.bandType] ?? x.bandType : '其他' }));
  const byCore = new Map<string, typeof d.strategies>();
  for (const x of d.strategies) { const k = der.strategies[x.id]?.routes[0]?.coreId ?? ''; byCore.set(k, [...(byCore.get(k) ?? []), x]); }
  return (
    <div>
      <PageHead kicker="GUIDES · 攻略中心" title="攻略中心" sub={<><span className="num mr-2 border border-conf-d px-1 text-conf-d" title="D 级：引擎推导，未经游戏内实测">D 级</span>攻略内容由引擎根据 B 级数据推导，未经实测 · 当前版本 {d.season.name}【序列{d.season.sequence}】· 数据版本 <span className="num">{d.season.dataVersion}</span> · 引擎生成于 <span className="num">{der.meta.generatedAt.slice(0, 10)}</span></>} />

      <Section code="D" title="快捷决策 · 怎么玩（D）" note="D 级 · 引擎推导，未经实测；可核实的 B/C 级数据见「图鉴」区">
        <a href={`/${season}/guides/ban/`} className="frame frame-hover cut mb-3 block">
          <div className="cut flex flex-wrap items-center gap-x-3 gap-y-1 bg-panel p-3">
            <span className="tg w" title="D 级：引擎推导 / 社区摘录，未经实测">D 级</span>
            <span className="text-sm font-medium text-accent">模拟 ban 位 · 自选可用盟约 → 快速推荐指令</span>
            <span className="text-xs text-muted">勾选本局可用盟约（大/小盟约），即时看指令亲和度排序与后续攻略速览</span>
            <span className="lnk ml-auto text-xs">打开 →</span>
          </div>
        </a>
        <div className="mb-3 grid gap-3 md:grid-cols-2" id="guide-research-entries">
          <a href={`/${season}/guides/run/`} className="frame frame-hover cut block">
            <div className="cut flex h-full flex-wrap items-center gap-x-3 gap-y-1 bg-panel p-3">
              <span className="tg w" title="D 级：玩家经验，未经实测">D 级</span>
              <span className="text-sm font-medium text-accent">道中运营</span>
              <span className="text-xs text-muted">几本停几回合、每阶段抓谁、最终阵容与站位（含阿戈尔站位规则）</span>
              <span className="lnk ml-auto text-xs">打开 →</span>
            </div>
          </a>
          <a href={`/${season}/guides/core-stacks/`} className="frame frame-hover cut block">
            <div className="cut flex h-full flex-wrap items-center gap-x-3 gap-y-1 bg-panel p-3">
              <span className="tg w" title="D 级：玩家经验，未经实测">D 级</span>
              <span className="text-sm font-medium text-accent">大盟约适合叠什么小盟约</span>
              <span className="text-xs text-muted">10 个大盟约的社区共识一览，每条附原帖引文</span>
              <span className="lnk ml-auto text-xs">打开 →</span>
            </div>
          </a>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <QuickCard n="01" title="我选了一个策略" desc="选出开局策略后，看首选/次选核心盟约、附加盟约、阵容路线与装备。">
            <Picker id="pick-strategy" options={stratOpts} placeholder={'选择策略（共 ' + d.strategies.length + ' 个）'} action="怎么玩 →" />
          </QuickCard>
          <QuickCard n="02" title="我想玩某个盟约" desc="看这个盟约的成型条件、叠层干员排行、推荐阵容、联动策略与装备。">
            <Picker id="pick-bond" options={bondOpts} placeholder={'选择盟约（共 ' + d.bonds.length + ' 个）'} action="怎么玩 →" />
            <div className="mt-2 flex flex-wrap gap-1">{core.map((b) => <a key={b.id} href={bondUrl(b.id)} className="chip">{b.name}</a>)}</div>
          </QuickCard>
          <QuickCard n="03" title="我手上有这些干员" desc="勾选已有干员（可锁定核心、指定盟约），计算可激活的盟约与层数，给出阵容方案。">
            <Link href={'/' + season + '/calculator/'} className="block border border-accent bg-accent/10 px-3 py-2 text-center text-sm text-accent hover:bg-accent/20">打开阵容计算器 →</Link>
          </QuickCard>
        </div>
        <p className="mt-2 text-[11px] text-dim">以上入口由攻略引擎根据 B 级数据推导（D 级），未经实测；可核实的数据见 <Link href={'/' + season + '/wiki/'} className="lnk">图鉴区 →</Link></p>
      </Section>

      <EngineNote>
        <Link href={`/${season}/calculator/`} className="text-accent hover:underline">阵容计算器</Link>
      </EngineNote>

      <a href={`/${season}/guides/community/`} className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-line bg-panel px-3 py-2 text-sm hover:border-accent">
        <span className="text-accent">社区流派 →</span>
        <span className="text-xs text-muted">{community ? '已收录 ' + community.items.length + ' 个玩家流派与运营路线，' : '玩家流派与运营路线（资料收录中），'}D 级：玩家经验，未经实测，与引擎推荐分开展示</span>
      </a>

      <Section code="01" title="当前版本推荐体系" note="每个核心盟约的「理论最优」阵容摘要；完整攻略含实战稳定 / 低成本 / 高上限路线">
        <div className="grid gap-2 lg:grid-cols-2">
          {core.map((b) => {
            const gd = der.bonds[b.id];
            const l = gd?.lineup.routes.theory;
            return (
              <div key={b.id} className="border border-line bg-panel p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <BondLink season={season} id={b.id} />
                  {gd?.lineup.partnerId && <>+<BondLink season={season} id={gd.lineup.partnerId} /></>}
                  <a href={`/${season}/guides/bonds/${encodeURIComponent(b.id.slice(5))}/`} className="lnk ml-auto text-xs">完整攻略 →</a>
                </div>
                {l ? (
                  <>
                    <div className="mt-2 leading-6">{l.opIds.map((id, i) => <span key={id}>{i > 0 && <span className="text-dim"> · </span>}<a href={href.op(season, id)} className="hover:text-accent">{op.get(id)?.name ?? id}</a></span>)}</div>
                    <div className="num mt-1 text-muted">典型叠层/回合 <b className="text-ink">{l.stackTypical}</b> · 购买资金 <b className="text-ink">{l.cost}</b> · 激活盟约 <b className="text-ink">{l.activeBondIds.length}</b>{!l.feasible && <span className="ml-2 text-warn">不可行</span>}</div>
                  </>
                ) : <div className="mt-2"><Missing reason="无可行阵容" /></div>}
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
        <div className="max-w-xl"><Picker id="guides-pick-strategy" options={stratOpts} placeholder={'选择策略（共 ' + d.strategies.length + ' 个）'} action="怎么玩 →" /></div>
        <div className="mt-3 text-xs text-muted">按引擎给出的首选核心盟约分组：</div>
        <div className="mt-1 grid gap-2 md:grid-cols-2">
          {[...byCore.entries()].map(([coreId, list]) => (
            <div key={coreId} className="border border-line bg-panel p-2 text-xs">
              <div className="mb-1 flex items-center gap-2">{coreId ? <BondLink season={season} id={coreId} /> : <span className="text-muted">无首选</span>}<span className="num text-muted">{list.length}</span></div>
              <div className="leading-6">{list.map((x, i) => <span key={x.id}>{i > 0 && <span className="text-dim"> · </span>}<a href={href.strat(season, x.id) + '#analysis'} className="hover:text-accent">{x.name}</a></span>)}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section code="05" title="强度排行榜（叠层效率）" note="按典型每回合叠层排序；依赖可调假设，非实测">
        <TableWrap>
          <table className="tbl"><thead><tr><th>#</th><th>干员</th><th>盟约</th><th className="text-right">典型/回合</th><th>可靠性</th></tr></thead>
            <tbody>{st.highEfficiency.map((x, i) => (<tr key={x.opId + x.bondId}><td className="num">{i + 1}</td><td><OpLink season={season} id={x.opId} /></td><td><BondLink season={season} id={x.bondId} /></td><td className="num text-right text-accent">{x.typical}</td><td className="text-xs text-muted">{RELIABILITY_LABEL[x.reliability as Reliability] ?? x.reliability}</td></tr>))}</tbody></table>
        </TableWrap>
        <p className="mt-2 text-[11px] text-dim">没有任何官方或社区使用率数据接入，本站不提供“热门”排行。{op.size} 名干员、{strat.size} 个策略全部参与计算。</p>
      </Section>
    </div>
  );
}