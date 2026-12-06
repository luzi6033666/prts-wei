import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';
import { loadBrief, loadStartData } from '@/lib/start';
import { loadUpdates, updatesHref } from '@/lib/research';
import { Prov, Tag } from './ui';
import StartFlow, { type Face } from './StartFlow';
import { BondBlock } from './BondChip';
import { Thumb } from './Thumb';
import { assetPath, seasonArt } from '@/lib/assets';
import { mapHref } from '@/lib/enemies';

/** battlefields for the 本季战场 strip, picked so they look different (gold hall, ice, city, desert); then the rest in order */
const STRIP_MAPS = ['map.act3autochess_m10', 'map.act3autochess_m09', 'map.act3autochess_m05', 'map.act3autochess_m01'];

/**
 * Season home (DESIGN.md §4–5). For the current season: a short intro with the season's numbers, the 开局 flow
 * (简报 → 大盟约 → 流派) — the question a player actually arrives with — then the reference areas and the latest
 * community posts. Historical seasons have no guide layer and show the reference entry only.
 */
const STAT_PATH: Record<string, string> = { 盟约: 'bonds', 干员: 'operators', 策略: 'strategies', 装备: 'equipment' };

export default function SeasonHome({ season }: { season: string }) {
  const { d, r } = getView(season);
  const s = d.season;
  const hasGuides = !!loadDerived(season);
  const start = hasGuides ? loadStartData(season) : null;
  const brief = start ? loadBrief(season) : null;
  const updates = hasGuides ? loadUpdates(season) : null;
  const stats: [string, number][] = [['盟约', d.bonds.length], ['干员', d.operators.length], ['策略', d.strategies.length], ['装备', d.equipment.length]];
  const latest = (updates?.posts ?? []).slice(0, 3);
  const maps = d.maps ?? [];
  const shot = (m: (typeof maps)[number]) => assetPath(season, 'map', m.id + '_' + m.fields[0].index);
  const withShot = maps.filter(shot);
  const strip = [...STRIP_MAPS.map((id) => withShot.find((m) => m.id === id)), ...withShot].filter((m, i, a): m is (typeof maps)[number] => !!m && a.indexOf(m) === i).slice(0, 4);
  const art = seasonArt(season);
  // a few members of each core bond, highest tier first, for the faces on the 大盟约 cards
  const faces: Record<string, Face[]> = Object.fromEntries(d.bonds.filter((b) => b.kind === 'core').map((b) => [b.id,
    (r.bondMembers.get(b.id) ?? []).map((id) => r.op.get(id)).filter((o): o is NonNullable<typeof o> => !!o && !o.isSpecial)
      .sort((x, y) => (y.tier ?? 0) - (x.tier ?? 0) || (y.rarity ?? 0) - (x.rarity ?? 0))
      .map((o) => ({ id: o.id, name: o.name, img: assetPath(season, 'op', o.id) })).filter((f): f is Face => !!f.img).slice(0, 5)]));
  const stack = (nodes: React.ReactNode[]) => <span className="flex -space-x-1.5" aria-hidden="true">{nodes}</span>;
  const ring = 'rounded-[4px] ring-2 ring-[var(--color-panel)]';
  const pick = <T,>(xs: T[], n: number) => xs.slice(0, n);

  const area = (to: string, title: React.ReactNode, desc: string, meta: React.ReactNode, preview?: React.ReactNode) => (
    <Link href={to} className="frame frame-hover group block">
      <div className="flex h-full flex-col p-5">
        <span className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-base font-semibold text-ink">{title}</span>{preview}</span>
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
      <header className={'scan mt-6 grid gap-8 md:mt-10 ' + (art ? 'lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center' : 'md:grid-cols-[minmax(0,1fr)_auto] md:items-end')}>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone={s.isCurrent ? 'accent' : 'yellow'}>{s.isCurrent ? '当前赛季' : '历史赛季'}</Tag>
            <Tag>{PHASE_LABEL[s.phase] ?? s.phase}</Tag>
          </div>
          <h1 className="mt-3 text-[30px] leading-tight md:text-[36px]">
            {s.name}{s.sequence && <span className="ml-2 font-medium text-dim">序列{s.sequence}</span>}
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
            {start ? '照着开局简报填模式、地图、领袖和缺席的盟约，再挑大盟约，看它的流派怎么打。'
              : (hasGuides ? '该赛季的可核实游戏数据。' : '这一季只有图鉴里的游戏数据，没有攻略。')}
          </p>
          {start && (
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="#sf-1" className="btn btn-primary">从简报开始</a>
              <Link href={'/' + season + '/calculator/'} className="btn">打开阵容计算器</Link>
            </div>
          )}
          {art && (
            <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="本赛季数据量">
              {stats.map(([k, v]) => <Link key={k} href={'/' + season + '/' + STAT_PATH[k] + '/'} className="hover:text-accent"><span className="num font-semibold text-ink">{v}</span> {k}</Link>)}
              {updates?._meta.lastRun && <Link href={'/' + season + '/guides/updates/'} className="hover:text-accent">攻略动态更新到 <span className="num">{updates._meta.lastRun.slice(5, 10)}</span></Link>}
            </p>
          )}
        </div>
        {art ? (
          <figure className="m-0 w-full max-w-[30rem] lg:w-[30rem]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art.path} alt={s.name + ' 赛季主题图'} width={art.width} height={art.height} fetchPriority="high" decoding="async" className="block h-auto w-full rounded-[var(--r-lg)] shadow-[0_6px_24px_-8px_rgb(16_17_20/0.35)]" />
            <figcaption className="mt-2 text-right text-[11px] text-dim">赛季主题图，图源 <a href={art.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-accent">PRTS</a>，版权归上海鹰角网络所有</figcaption>
          </figure>
        ) : (
          <div className="grid grid-cols-4 gap-2 md:w-[22rem] md:grid-cols-2" aria-label="本赛季数据量">
            {stats.map(([k, v]) => (
              <Link key={k} href={'/' + season + '/' + STAT_PATH[k] + '/'} className="block rounded-[var(--r-lg)] border border-line bg-panel px-3 py-2.5 hover:border-line2">
                <span className="block text-xs text-dim">{k}</span>
                <span className="num block text-xl font-semibold leading-tight text-ink">{v}</span>
              </Link>
            ))}
          </div>
        )}
      </header>

      {start && brief && <StartFlow season={season} data={start} brief={brief} faces={faces} />}

      <section className="sec" id="home-areas">
        <div className="sec-h"><h2>查资料</h2><small>游戏数据和攻略分开放，出处都能查</small></div>
        <div className={'grid gap-3 ' + (hasGuides ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          {area('/' + season + '/wiki/', <>图鉴<Prov k="data" /></>, '盟约、干员、策略、装备、敌人、地图的游戏数据，每条都有出处。',
            <span className="num">{stats.map(([k, v]) => v + ' ' + k).join(' · ')}</span>,
            stack([
              ...pick(d.equipment.filter((x) => assetPath(season, 'equip', x.id)), 1).map((x) => <Thumb key={x.id} season={season} kind="equip" id={x.id} size={26} className={ring} />),
              ...pick(d.strategies.filter((x) => assetPath(season, 'strat', x.id)), 1).map((x) => <Thumb key={x.id} season={season} kind="strat" id={x.id} size={26} className={ring} />),
              ...pick((d.bosses ?? []).filter((x) => assetPath(season, 'enemy', x.enemyId ?? '')), 1).map((x) => <Thumb key={x.id} season={season} kind="enemy" id={x.enemyId!} size={26} className={ring} />),
            ]))}
          {hasGuides && area('/' + season + '/guides/', <>攻略<Prov k="exp" /><Prov k="calc" /></>, '引擎算的阵容和叠层，加上社区流派和道中运营。', '没实测过',
            stack(pick(d.bonds.filter((b) => b.kind === 'core'), 3).map((b) => <span key={b.id} className={ring}><BondBlock id={b.id} name={b.name} kind={b.kind} size={26} /></span>)))}
          {hasGuides && area('/' + season + '/calculator/', '阵容计算器', '勾选手上的干员，算能激活的盟约、每回合叠层和推荐阵容。', '可锁定核心、指定盟约',
            stack(Object.values(faces).map((f) => f[0]).filter(Boolean).slice(0, 3).map((f) => <Thumb key={f.id} season={season} kind="op" id={f.id} size={26} className={ring} />)))}
        </div>
      </section>

      {strip.length >= 2 && (
        <section className="sec" id="home-maps">
          <div className="sec-h">
            <h2>本季战场</h2>
            <small>{maps.length} 张战场{new Set(maps.map((m) => m.fields.length)).size === 1 ? `，每张 ${maps[0].fields.length} 个场地` : ''} · 游戏内画面，图源 PRTS</small>
            <Link href={'/' + season + '/maps/'} className="lnk ml-auto text-sm">全部地图 →</Link>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {strip.map((m) => (
              <Link key={m.id} href={mapHref(season, m)} className="group relative block overflow-hidden rounded-[var(--r-lg)] border border-line bg-panel2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shot(m)!} alt={'战场 ' + m.code + ' 游戏内画面'} width={910} height={512} loading="lazy" decoding="async" className="block aspect-[16/9] h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                <span className="absolute bottom-1.5 left-1.5 flex max-w-[calc(100%-12px)] items-center gap-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 text-[11px] text-white">
                  <span className="num font-semibold">{m.code}</span>
                  <span className="truncate opacity-90">{[...m.specialTerrain.map((t) => t.name), ...(m.prts?.devices ?? [])].filter(Boolean).join('、')}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {updates && latest.length > 0 && (
        <section className="sec" id="home-updates">
          <div className="sec-h">
            <h2>攻略动态</h2>
            <small>每天从森空岛和 B 站的新帖里自动摘录，没人工复查。已收录 <span className="num">{updates.posts.length}</span> 篇{updates._meta.lastRun ? '，更新到 ' + updates._meta.lastRun.slice(5, 10) : ''}</small>
            <Link href={'/' + season + '/guides/updates/'} className="lnk ml-auto text-sm">全部动态 →</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {latest.map((p) => (
              <Link key={p.postId} href={updatesHref(season, p)} className="frame frame-hover block">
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
