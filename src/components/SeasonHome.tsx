import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';
import { Tag } from './ui';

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

      <p className="mt-6 text-xs text-dim">
        <Link href="/data-status/" className="lnk">数据状态与缺口 →</Link>
        <span className="ml-2">图鉴为 B/C 级可核实数据，攻略为 D 级引擎推导，未经实测。</span>
      </p>
    </div>
  );
}
