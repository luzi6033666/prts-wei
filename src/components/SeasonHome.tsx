import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';
import { loadStartData } from '@/lib/start';
import { loadUpdates } from '@/lib/research';
import { Tag } from './ui';
import StartFlow from './StartFlow';

/**
 * Season home. For the current season this is the 开局 flow (ban → 大盟约 → 流派) — the question a player
 * actually arrives with — followed by the two reference areas. Historical seasons have no guide layer and
 * show the reference entry only.
 */
export default function SeasonHome({ season }: { season: string }) {
  const { d } = getView(season);
  const s = d.season;
  const hasGuides = !!loadDerived(season);
  const start = hasGuides ? loadStartData(season) : null;
  const updates = hasGuides ? loadUpdates(season) : null;
  const counts = `${d.bonds.length} 盟约 · ${d.operators.length} 干员 · ${d.strategies.length} 策略 · ${d.equipment.length} 装备`;

  return (
    <div>
      <header className="scan mb-2 border-b border-line pb-3 pt-4">
        <span className="ghost" aria-hidden="true">Protocol</span>
        <div className="disp text-xs font-bold uppercase tracking-[0.22em] text-accent">{(s.subtitle ?? '').replace(/:\s*/g, ' // ')}</div>
        <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-3xl font-extrabold tracking-wide md:text-4xl">
          {s.name}{s.sequence && <span className="text-accent">序列{s.sequence}</span>}
          <span className="flex flex-wrap gap-2 text-sm font-normal"><Tag tone={s.phase === 'open' ? 'accent' : 'warn'}>{PHASE_LABEL[s.phase] ?? s.phase}</Tag>{s.isCurrent ? <Tag tone="accent">当前赛季</Tag> : <Tag tone="warn">历史赛季</Tag>}</span>
        </h1>
        {start && <p className="mt-2 text-sm text-muted">开一局：先标 ban，再选大盟约，然后照着流派打。</p>}
      </header>

      {!hasGuides && <p className="mb-3 mt-3 border border-warn/60 bg-warn/10 p-2 text-xs text-warn">该赛季不提供攻略（D 级）；图鉴为可核实的 B/C 级解包数据。</p>}

      {start && <StartFlow season={season} data={start} />}

      <section className="sec" id="home-areas">
        <div className="sec-h"><h2>查资料</h2></div>
        <div className={'grid gap-3 ' + (hasGuides ? 'md:grid-cols-3' : '')}>
          <Link href={'/' + season + '/wiki/'} className="frame frame-hover cut block">
            <div className="cut flex h-full flex-col gap-1 bg-panel p-4">
              <span className="flex items-center gap-2 text-base font-semibold"><span className="cb B">B/C</span>图鉴</span>
              <span className="text-sm text-muted">解包数据与 PRTS 原文，逐字段标来源与可信度</span>
              <span className="num mt-1 text-xs text-dim">{counts}</span>
            </div>
          </Link>
          {hasGuides && (
            <Link href={'/' + season + '/guides/'} className="frame frame-hover cut block">
              <div className="cut flex h-full flex-col gap-1 bg-panel p-4">
                <span className="flex items-center gap-2 text-base font-semibold"><span className="cb D">D</span>攻略</span>
                <span className="text-sm text-muted">引擎推导的阵容与叠层，加上社区流派、道中运营</span>
                <span className="mt-1 text-xs text-dim">未经实测，与图鉴分开</span>
              </div>
            </Link>
          )}
          {hasGuides && (
            <Link href={'/' + season + '/calculator/'} className="frame frame-hover cut block">
              <div className="cut flex h-full flex-col gap-1 bg-panel p-4">
                <span className="text-base font-semibold">阵容计算器</span>
                <span className="text-sm text-muted">勾选手上的干员，算能激活的盟约、层数和阵容</span>
                <span className="mt-1 text-xs text-dim">可锁定核心、指定盟约</span>
              </div>
            </Link>
          )}
        </div>
        {updates && updates.posts.length > 0 && (
          <p className="mt-3 border border-line bg-panel px-3 py-2 text-sm" id="home-updates">
            <Link href={'/' + season + '/guides/updates/'} className="lnk">攻略动态 →</Link>
            <span className="ml-2 text-xs text-muted">定期检索新帖，已收录 {updates.posts.length} 篇{updates._meta.lastRun ? '，最近检索 ' + updates._meta.lastRun.slice(0, 10) : ''} · 自动抽取，未经人工复查</span>
          </p>
        )}
      </section>
    </div>
  );
}
