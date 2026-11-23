import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';
import { loadStartData } from '@/lib/start';
import { loadUpdates } from '@/lib/research';
import { Prov, Tag } from './ui';
import StartFlow from './StartFlow';

/**
 * Season home (DESIGN.md §4–5). For the current season: a short intro with the season's numbers, the 开局 flow
 * (ban → 大盟约 → 流派) — the question a player actually arrives with — then the reference areas and the latest
 * community posts. Historical seasons have no guide layer and show the reference entry only.
 */
const STAT_PATH: Record<string, string> = { 盟约: 'bonds', 干员: 'operators', 策略: 'strategies', 装备: 'equipment' };

export default function SeasonHome({ season }: { season: string }) {
  const { d } = getView(season);
  const s = d.season;
  const hasGuides = !!loadDerived(season);
  const start = hasGuides ? loadStartData(season) : null;
  const updates = hasGuides ? loadUpdates(season) : null;
  const stats: [string, number][] = [['盟约', d.bonds.length], ['干员', d.operators.length], ['策略', d.strategies.length], ['装备', d.equipment.length]];
  const latest = (updates?.posts ?? []).slice(0, 3);

  const area = (to: string, title: React.ReactNode, desc: string, meta: React.ReactNode) => (
    <Link href={to} className="frame frame-hover group block">
      <div className="flex h-full flex-col p-5">
        <span className="flex items-center gap-2 text-base font-semibold text-ink">{title}</span>
        <span className="mt-1.5 text-sm leading-relaxed text-muted">{desc}</span>
        <span className="mt-auto flex items-center justify-between pt-4 text-xs text-dim">
          <span>{meta}</span>
          <span aria-hidden="true" className="text-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent">→</span>
        </span>
      </div>
    </Link>
  );

  return (
    <div>
      <header className="scan mt-6 grid gap-6 md:mt-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone={s.isCurrent ? 'accent' : 'warn'}>{s.isCurrent ? '当前赛季' : '历史赛季'}</Tag>
            <Tag>{PHASE_LABEL[s.phase] ?? s.phase}</Tag>
          </div>
          <h1 className="mt-3 text-[30px] leading-tight md:text-[36px]">
            {s.name}{s.sequence && <span className="ml-2 font-medium text-dim">序列{s.sequence}</span>}
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
            {start ? '先标 ban，再挑大盟约，最后看这个盟约的流派怎么打。'
              : '该赛季的可核实游戏数据。'}
          </p>
          {start && (
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="#sf-1" className="btn btn-primary">从标 ban 开始</a>
              <Link href={'/' + season + '/calculator/'} className="btn">打开阵容计算器</Link>
            </div>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2 md:w-[22rem] md:grid-cols-2" aria-label="本赛季数据量">
          {stats.map(([k, v]) => (
            <Link key={k} href={'/' + season + '/' + STAT_PATH[k] + '/'} className="block rounded-[var(--r-lg)] border border-line bg-panel px-3 py-2.5 hover:border-line2">
              <span className="block text-xs text-dim">{k}</span>
              <span className="num block text-xl font-semibold leading-tight text-ink">{v}</span>
            </Link>
          ))}
        </div>
      </header>

      {!hasGuides && <p className="mt-6 rounded-[var(--r-lg)] border border-warn/40 bg-warn/[0.06] px-4 py-3 text-sm text-warn">该赛季不提供攻略；图鉴为可核实的游戏数据。</p>}

      {start && <StartFlow season={season} data={start} />}

      <section className="sec" id="home-areas">
        <div className="sec-h"><h2>查资料</h2><small>游戏数据和攻略分开放，出处都能查</small></div>
        <div className={'grid gap-3 ' + (hasGuides ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          {area('/' + season + '/wiki/', <>图鉴<Prov k="data" /></>, '盟约、干员、策略、装备、敌人、地图的游戏数据，每条都有出处。',
            <span className="num">{stats.map(([k, v]) => v + ' ' + k).join(' · ')}</span>)}
          {hasGuides && area('/' + season + '/guides/', <>攻略<Prov k="exp" /><Prov k="calc" /></>, '引擎算的阵容和叠层，加上社区流派和道中运营。', '没实测过')}
          {hasGuides && area('/' + season + '/calculator/', '阵容计算器', '勾选手上的干员，算能激活的盟约、每回合叠层和推荐阵容。', '可锁定核心、指定盟约')}
        </div>
      </section>

      {updates && latest.length > 0 && (
        <section className="sec" id="home-updates">
          <div className="sec-h">
            <h2>攻略动态</h2>
            <small>每天从森空岛和 B 站新帖里自动摘录，没人工复查 · 已收录 <span className="num">{updates.posts.length}</span> 篇{updates._meta.lastRun ? '，最近检索 ' + updates._meta.lastRun.slice(0, 10) : ''}</small>
            <Link href={'/' + season + '/guides/updates/'} className="lnk ml-auto text-sm">全部动态 →</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {latest.map((p) => (
              <Link key={p.postId} href={'/' + season + '/guides/updates/#' + encodeURIComponent(p.postId)} className="frame frame-hover block">
                <div className="flex h-full flex-col p-4">
                  <span className="line-clamp-2 text-sm font-medium leading-snug text-ink">{p.title || '（无标题）'}</span>
                  <span className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted">{p.claims[0]?.statement}</span>
                  <span className="mt-auto pt-3 text-xs text-dim">{p.platform}{p.author ? ' · ' + p.author : ''} · <span className="num">{p.date}</span> · {p.claims.length} 条结论</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
