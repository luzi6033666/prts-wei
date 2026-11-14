import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';
import { Tag } from './ui';
import { BondChip } from './BondChip';
import { loadCoreBondStacks, loadRunGuides, loadUpdates, orderedPairs } from '@/lib/research';

function EntryCard({ n, kicker, title, sub, counts, to }: { n: string; kicker: string; title: string; sub: string; counts?: string; to: string }) {
  return (
    <Link href={to} className="frame frame-hover cut block">
      <div className="cut flex h-full flex-col gap-3 bg-panel p-5">
        <div>
          <div className="num text-[11px] tracking-[0.2em] text-accent">{n} / {kicker}</div>
          <h2 className="mt-1 text-xl font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{sub}</p>
          {counts && <div className="num mt-2 text-xs text-dim">{counts}</div>}
        </div>
        <div className="mt-auto text-sm text-accent">进入 →</div>
      </div>
    </Link>
  );
}

export default function SeasonHome({ season }: { season: string }) {
  const { d } = getView(season);
  const s = d.season;
  const hasGuides = !!loadDerived(season);
  const stacks = hasGuides ? loadCoreBondStacks(season) : null;
  const runs = hasGuides ? loadRunGuides(season) : null;
  const updates = hasGuides ? loadUpdates(season) : null;
  const kind = new Map(d.bonds.map((b) => [b.id, b]));
  const quick: { to: string; title: string; sub: string }[] = hasGuides ? [
    { to: '/' + season + '/guides/ban/', title: '模拟 ban 位', sub: '勾选本局可用盟约，看哪些大盟约还好打、推荐哪些指令' },
    ...(runs ? [{ to: '/' + season + '/guides/run/', title: '道中运营', sub: `${runs.archetypes.length} 个流派：几本停几回合、每阶段抓谁、最终阵容与站位` }] : []),
    { to: '/' + season + '/calculator/', title: '阵容计算器', sub: '勾选手上的干员，算能激活的盟约与层数' },
    { to: '/' + season + '/guides/community/', title: '社区流派', sub: '玩家整理的成套打法与原帖出处' },
  ] : [];

  return (
    <div>
      <header className="scan mb-5 border-b border-line pb-3 pt-4">
        <div className="num text-[11px] uppercase tracking-[0.2em] text-accent">{s.subtitle}</div>
        <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xl font-semibold tracking-wide md:text-3xl">
          {s.name}{s.sequence && <span className="text-accent">序列{s.sequence}</span>}
          <span className="flex flex-wrap gap-2 text-sm font-normal"><Tag tone={s.phase === 'open' ? 'accent' : 'warn'}>{PHASE_LABEL[s.phase] ?? s.phase}</Tag>{s.isCurrent ? <Tag tone="accent">当前赛季</Tag> : <Tag tone="warn">历史赛季</Tag>}</span>
        </h1>
      </header>

      {!hasGuides && <p className="mb-3 border border-warn/60 bg-warn/10 p-2 text-xs text-warn">该赛季不提供攻略引擎分析（D 级）；图鉴为可核实的 B/C 级解包数据。</p>}

      <div className={'grid gap-3 ' + (hasGuides ? 'md:grid-cols-2' : '')}>
        <EntryCard
          n="01" kicker="WIKI" title="图鉴"
          sub="B/C 级 · 解包数据 / PRTS 原文 / 逐字段来源与可信度 · 可核实"
          counts={`${d.bonds.length} 盟约 · ${d.operators.length} 干员 · ${d.strategies.length} 策略 · ${d.equipment.length} 装备`}
          to={'/' + season + '/wiki/'}
        />
        {hasGuides && <EntryCard
          n="02" kicker="GUIDES" title="攻略"
          sub="D 级 · 引擎推导 + 社区经验，未经实测 · 决策导向（怎么玩 / 第几回合升本 / 靠谁叠层）"
          to={'/' + season + '/guides/'}
        />}
      </div>

      {quick.length > 0 && (
        <section className="mt-6" id="home-quick">
          <div className="sec-h"><h2>开一局之前</h2><small><span className="tg w mr-1">D 级</span>攻略与社区经验，未经实测</small></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quick.map((q) => (
              <Link key={q.to} href={q.to} className="frame frame-hover cut block">
                <div className="cut flex h-full flex-col gap-1 bg-panel p-3">
                  <span className="text-sm font-medium text-accent">{q.title} →</span>
                  <span className="text-xs text-muted">{q.sub}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {stacks && (
        <section className="mt-6" id="home-core-stacks">
          <div className="sec-h"><h2>大盟约速查：一般叠什么</h2><small><span className="tg w mr-1">D 级</span>社区共识，只列原帖明确推荐的小盟约 · <Link href={'/' + season + '/guides/core-stacks/'} className="lnk">总览与说明 →</Link></small></div>
          <div className="grid gap-2 md:grid-cols-2">
            {d.bonds.filter((b) => b.kind === 'core' && stacks.bonds[b.id]).map((b) => {
              const strong = orderedPairs(stacks.bonds[b.id].pairs).filter((p) => p.evidenceLevel === 'strong');
              return (
                <div key={b.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 border border-line bg-panel px-3 py-2" data-home-core={b.id}>
                  <BondChip season={season} id={b.id} name={b.name} kind={b.kind} />
                  <span className="text-dim">→</span>
                  <span className="flex flex-wrap gap-1">{strong.length ? strong.map((p) => { const x = kind.get(p.additionalBondId); return x ? <BondChip key={x.id} season={season} id={x.id} name={x.name} kind={x.kind} /> : null; }) : <span className="text-xs text-dim">语料中没有明确推荐</span>}</span>
                  <Link href={'/' + season + '/guides/bonds/' + encodeURIComponent(b.id.slice(b.id.indexOf('.') + 1)) + '/#core-stacks'} className="lnk ml-auto text-xs">引文 →</Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {updates && updates.posts.length > 0 && (
        <p className="mt-4 border border-line bg-panel px-3 py-2 text-sm" id="home-updates">
          <Link href={'/' + season + '/guides/updates/'} className="lnk">攻略动态 →</Link>
          <span className="ml-2 text-xs text-muted">定期检索新帖，已收录 {updates.posts.length} 篇{updates._meta.lastRun ? '，最近检索 ' + updates._meta.lastRun.slice(0, 10) : ''} · 自动抽取，未经人工复查</span>
        </p>
      )}

      <p className="mt-6 text-xs text-dim">
        <Link href="/data-status/" className="lnk">数据状态与缺口 →</Link>
        <span className="ml-2">图鉴为 B/C 级可核实数据，攻略为 D 级引擎推导，未经实测。</span>
      </p>
    </div>
  );
}
