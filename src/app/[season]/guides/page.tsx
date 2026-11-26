import { BondChip } from '@/components/BondChip';
import type { Metadata } from 'next';
import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { BAND_TYPE_LABEL, href } from '@/lib/format';
import { Picker, type PickOption } from '@/components/DecisionPickers';
import { loadCommunity } from '@/components/analysis/community';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { loadMultiBond } from '@/lib/multiBond';
import { loadCoreBondStacks, loadRunGuides, loadUpdates } from '@/lib/research';

export const metadata: Metadata = { title: '攻略中心' };

function QuickCard({ title, desc, extra, children }: { title: string; desc: string; extra?: React.ReactNode; children: React.ReactNode }) {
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

/** One guide page in the directory: title, what it answers, how much is in it. */
function Entry({ to, title, desc, count }: { to: string; title: string; desc: string; count?: string | null }) {
  return (
    <a href={to} className="frame frame-hover group block">
      <span className="flex h-full flex-col p-4">
        <span className="flex items-center justify-between gap-2 text-[15px] font-medium text-ink group-hover:text-accent">{title}<span aria-hidden="true" className="text-dim group-hover:text-accent">→</span></span>
        <span className="mt-1 text-[13px] leading-relaxed text-muted">{desc}</span>
        {count && <span className="num mt-2 text-xs text-dim">{count}</span>}
      </span>
    </a>
  );
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  const { d } = getView(season);
  if (!der) return (<div><PageHead kicker="GUIDES" title="攻略中心" /><Missing reason="历史版本不提供攻略分析" /></div>);
  const core = d.bonds.filter((b) => b.kind === 'core');
  const add = d.bonds.filter((b) => b.kind === 'additional');
  const bondUrl = (id: string) => '/' + season + '/guides/bonds/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/';
  const bondOpts: PickOption[] = [...core, ...add].map((b) => ({ v: bondUrl(b.id), label: b.name + '（' + b.activation.count + ' 人激活）', group: b.kind === 'core' ? '核心盟约' : '附加盟约' }));
  const stratOpts: PickOption[] = [...d.strategies].sort((a, b) => a.name.localeCompare(b.name, 'zh')).map((x) => ({ v: href.strat(season, x.id) + '#analysis', label: x.name + (x.initiator ? '（' + x.initiator + '）' : ''), group: x.bandType ? BAND_TYPE_LABEL[x.bandType] ?? x.bandType : '其他' }));
  const stacks = loadCoreBondStacks(season);
  const multi = loadMultiBond(season);
  const run = loadRunGuides(season);
  const community = loadCommunity(season);
  const updates = loadUpdates(season);
  const n = (x: number | undefined, unit: string) => (x ? x + ' ' + unit : null);
  return (
    <div>
      <PageHead kicker="GUIDES · 攻略中心" title="攻略中心" sub={<GuideZoneNote />} />

      <Section title="从哪开始" note="游戏数据在「图鉴」">
        <div className="grid gap-3 md:grid-cols-3">
          <QuickCard title="我选了一个策略" desc="选了开局策略后，看该玩哪个大盟约、配什么小盟约、阵容和装备。">
            <Picker id="pick-strategy" options={stratOpts} placeholder={'选择策略（共 ' + d.strategies.length + ' 个）'} action="怎么玩 →" />
          </QuickCard>
          <QuickCard title="我想玩某个盟约" desc="看这个盟约怎么成型、谁叠层快、推荐阵容和搭配的策略、装备。"
            extra={<div className="mt-2 flex flex-wrap gap-1">{core.map((b) => <a key={b.id} href={bondUrl(b.id)} className="inline-flex hover:opacity-80"><BondChip season={season} id={b.id} name={b.name} kind={b.kind} link={false} small /></a>)}</div>}>
            <Picker id="pick-bond" options={bondOpts} placeholder={'选择盟约（共 ' + d.bonds.length + ' 个）'} action="怎么玩 →" />
          </QuickCard>
          <QuickCard title="我手上有这些干员" desc="勾上手里的干员，算能开哪些盟约、叠多少层，给出阵容。">
            <Link href={'/' + season + '/calculator/'} className="btn btn-primary w-full">打开阵容计算器 →</Link>
          </QuickCard>
        </div>
      </Section>

      <Section id="guide-research-entries" title="全部攻略" note={<>组合评分、叠层排行在<Link href={`/${season}/calculator/`} className="lnk">「工具」</Link></>}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Entry to={`/${season}/guides/core-stacks/`} title="大盟约叠什么" desc="每个大盟约配哪些小盟约，玩家怎么说，附原帖引文" count={stacks ? n(Object.keys(stacks.bonds).length, '个大盟约') : null} />
          <Entry to={`/${season}/guides/multi/`} title="多盟约流派" desc="同时开几个盟约的打法和转职流派，附引擎算的阵容" count={n(multi?.items.length, '个流派')} />
          <Entry to={`/${season}/guides/run/`} title="道中运营" desc="几本停几回合、每阶段抓谁、最后怎么站" count={n(run?.archetypes.length, '个流派的运营路线')} />
          <Entry to={`/${season}/guides/community/`} title="社区流派" desc="玩家整理的流派和完整攻略，按策略分好" count={n(community?.items.length, '个流派')} />
          <Entry to={`/${season}/guides/updates/`} title="攻略动态" desc="每天从森空岛和 B 站新帖里摘出的结论，还没并进上面几页" count={updates?.posts.length ? updates.posts.length + ' 篇' + (updates._meta.lastRun ? '，更新到 ' + updates._meta.lastRun.slice(0, 10) : '') : null} />
          <Entry to={`/${season}/#sf-1`} title="照简报开局" desc="填模式、地图、领袖和缺席的盟约，挑大盟约、看流派" />
        </div>
      </Section>
    </div>
  );
}
