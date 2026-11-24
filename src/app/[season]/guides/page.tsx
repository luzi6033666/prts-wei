import { BondChip } from '@/components/BondChip';
import { Thumb } from '@/components/Thumb';
import type { Metadata } from 'next';
import { RELIABILITY_LABEL, type Reliability } from '@/engine/stacking';
import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { BAND_TYPE_LABEL, href } from '@/lib/format';
import { Picker, type PickOption } from '@/components/DecisionPickers';
import { loadCommunity } from '@/components/analysis/community';
import { GuideZoneNote, Missing, PageHead, Section, TableWrap } from '@/components/ui';
import { names, EngineNote, OpLink, BondLink, GradeTag } from '@/components/analysis/common';
import { GRADE_LABEL } from '@/engine/synergy';

export const metadata: Metadata = { title: '攻略中心 · GUIDES' };

function QuickCard({ title, desc, extra, children }: { n?: string; title: string; desc: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="frame">
      <div className="flex h-full flex-col gap-3 p-4">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">{desc}</p>
          {extra}
        </div>
        <div className="mt-auto">{children}</div>
      </div>
    </div>
  );
}

/** One entry in the 从哪开始 grid: title, one line, arrow. */
function Entry({ to, title, desc }: { to: string; title: string; desc: string }) {
  return (
    <a href={to} className="frame frame-hover group block">
      <span className="flex h-full flex-col p-4">
        <span className="flex items-center justify-between gap-2 text-[15px] font-medium text-ink group-hover:text-accent">{title}<span aria-hidden="true" className="text-dim group-hover:text-accent">→</span></span>
        <span className="mt-1 text-[13px] leading-relaxed text-muted">{desc}</span>
      </span>
    </a>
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
      <PageHead kicker="GUIDES · 攻略中心" title="攻略中心" sub={<><GuideZoneNote /><span className="mt-1 block text-xs text-dim">当前版本 {d.season.name}【序列{d.season.sequence}】· 数据版本 <span className="num">{d.season.dataVersion}</span> · 引擎生成于 <span className="num">{der.meta.generatedAt.slice(0, 10)}</span></span></>} />

      <Section code="00" title="从哪开始" note="游戏数据在「图鉴」">
        <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" id="guide-research-entries">
          <Entry to={`/${season}/guides/ban/`} title="模拟 ban 位，挑指令" desc="勾上这局能用的盟约，看哪些指令合适" />
          <Entry to={`/${season}/guides/run/`} title="道中运营" desc="几本停几回合、每阶段抓谁、最后怎么站" />
          <Entry to={`/${season}/guides/core-stacks/`} title="大盟约叠什么小盟约" desc="10 个大盟约的社区说法，附原帖引文" />
          <Entry to={`/${season}/guides/community/`} title="社区流派" desc={community ? '已收录 ' + community.items.length + ' 个玩家流派和运营路线' : '玩家流派和运营路线（还在收录）'} />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <QuickCard n="01" title="我选了一个策略" desc="选了开局策略后，看该玩哪个大盟约、配什么小盟约、阵容和装备。">
            <Picker id="pick-strategy" options={stratOpts} placeholder={'选择策略（共 ' + d.strategies.length + ' 个）'} action="怎么玩 →" />
          </QuickCard>
          <QuickCard n="02" title="我想玩某个盟约" desc="看这个盟约怎么成型、谁叠层快、推荐阵容和搭配的策略、装备。"
            extra={<div className="mt-2 flex flex-wrap gap-1">{core.map((b) => <a key={b.id} href={bondUrl(b.id)} className="inline-flex hover:opacity-80"><BondChip season={season} id={b.id} name={b.name} kind={b.kind} link={false} small /></a>)}</div>}>
            <Picker id="pick-bond" options={bondOpts} placeholder={'选择盟约（共 ' + d.bonds.length + ' 个）'} action="怎么玩 →" />
          </QuickCard>
          <QuickCard n="03" title="我手上有这些干员" desc="勾上手里的干员，算能开哪些盟约、叠多少层，给出阵容。">
            <Link href={'/' + season + '/calculator/'} className="btn btn-primary w-full">打开阵容计算器 →</Link>
          </QuickCard>
        </div>
      </Section>

      <EngineNote>
        <Link href={`/${season}/calculator/`} className="text-accent hover:underline">阵容计算器</Link>
      </EngineNote>


      <Section code="01" title="当前版本推荐体系" note="每个大盟约的理论最优阵容。完整攻略里还有稳妥、低成本、高上限三条路线">
        <div className="grid gap-2 lg:grid-cols-2">
          {core.map((b) => {
            const gd = der.bonds[b.id];
            const l = gd?.lineup.routes.theory;
            return (
              <div key={b.id} className="border border-line bg-panel p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <BondLink season={season} id={b.id} />
                  {gd?.lineup.partnerId && <><span className="text-dim">+</span><BondLink season={season} id={gd.lineup.partnerId} /></>}
                  <a href={`/${season}/guides/bonds/${encodeURIComponent(b.id.slice(5))}/`} className="lnk ml-auto text-xs">完整攻略 →</a>
                </div>
                {l ? (
                  <>
                    <div className="mt-2 leading-6">{l.opIds.map((id, i) => <span key={id}>{i > 0 && <span className="text-dim"> · </span>}<a href={href.op(season, id)} className="inline-flex items-center gap-1 align-middle hover:text-accent"><Thumb season={season} kind="op" id={id} />{op.get(id)?.name ?? id}</a></span>)}</div>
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
                <td className="whitespace-nowrap"><span className="inline-flex items-center gap-1.5"><BondLink season={season} id={p.a} /><span className="text-dim">+</span><BondLink season={season} id={p.b} /></span></td>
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

      <Section code="04" title="策略专属攻略" note="选了这个策略该怎么玩">
        <div className="max-w-xl"><Picker id="guides-pick-strategy" options={stratOpts} placeholder={'选择策略（共 ' + d.strategies.length + ' 个）'} action="怎么玩 →" /></div>
        <div className="mt-3 text-xs text-muted">按引擎推荐的大盟约分组：</div>
        <div className="mt-1 grid gap-2 md:grid-cols-2">
          {[...byCore.entries()].map(([coreId, list]) => (
            <div key={coreId} className="border border-line bg-panel p-2 text-xs">
              <div className="mb-1 flex items-center gap-2">{coreId ? <BondLink season={season} id={coreId} /> : <span className="text-muted">无首选</span>}<span className="num text-muted">{list.length}</span></div>
              <div className="leading-6">{list.map((x, i) => <span key={x.id}>{i > 0 && <span className="text-dim"> · </span>}<a href={href.strat(season, x.id) + '#analysis'} className="inline-flex items-center gap-1 align-middle hover:text-accent"><Thumb season={season} kind="strat" id={x.id} />{x.name}</a></span>)}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section code="05" title="叠层速度排行" note="按每回合典型叠层排序，不代表强度：每层的价值因盟约而异（炎每层攻击 +0.9%，坚守每层全体生命 +1.2%），不能跨盟约比。用了可调的假设，没实测过">
        <TableWrap>
          <table className="tbl"><thead><tr><th>#</th><th>干员</th><th>盟约</th><th className="text-right">典型/回合</th><th>可靠性</th></tr></thead>
            <tbody>{st.highEfficiency.map((x, i) => (<tr key={x.opId + x.bondId}><td className="num">{i + 1}</td><td><OpLink season={season} id={x.opId} /></td><td><BondLink season={season} id={x.bondId} /></td><td className="num text-right text-accent">{x.typical}</td><td className="text-xs text-muted">{RELIABILITY_LABEL[x.reliability as Reliability] ?? x.reliability}</td></tr>))}</tbody></table>
        </TableWrap>
        <p className="mt-2 text-[11px] text-dim">没有官方或社区的使用率数据，所以不做“热门”排行。{op.size} 名干员、{strat.size} 个策略都参与计算。</p>
      </Section>
    </div>
  );
}