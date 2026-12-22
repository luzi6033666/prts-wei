'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import ThemeToggle from './ThemeToggle';
import { useGlide } from '@/lib/motion';

export interface NavSeason { id: string; name: string; sequence: string | null; isCurrent: boolean; phase: string; label?: string }

/** Every season is 卫戍协议: the picker drops that prefix so the part that differs fits a phone header. */
const shortSeason = (name: string) => name.replace(/^卫戍协议\s*[·：:]\s*/, '');

/**
 * Header (DESIGN.md §5): 56px bar — mark + site name, four primary destinations, a search box, season picker and
 * theme switch — and a second row with the pages of the current section as underline tabs. Every page belongs to
 * exactly one section, so the highlighted section never jumps when you follow a tab.
 *   开局   the season home (简报 → 大盟约 → 流派) and 挑指令
 *   攻略   engine guides, community archetypes, run guides, updates (player experience / engine output)
 *   图鉴   unpacked game data
 *   工具   calculator, manual lineup builder, combo scores, stacking ranking, relation graph, player-made tools
 */
type Section = 'start' | 'guides' | 'wiki' | 'tools' | 'global';
const PRIMARY: { key: Section; label: string; to: (s: string) => string }[] = [
  { key: 'start', label: '开局', to: (s) => `/${s}/` },
  { key: 'guides', label: '攻略', to: (s) => `/${s}/guides/` },
  { key: 'wiki', label: '图鉴', to: (s) => `/${s}/wiki/` },
  { key: 'tools', label: '工具', to: (s) => `/${s}/calculator/` },
];
/** [path under the season, label]; '' = the season home */
const SECONDARY: Record<Section, [string, string][]> = {
  start: [['', '开局流程'], ['guides/ban', '挑指令']],
  guides: [['guides', '攻略中心'], ['guides/core-stacks', '大盟约叠什么'], ['guides/multi', '多盟约流派'], ['guides/run', '道中运营'], ['guides/community', '社区流派'], ['guides/updates', '攻略动态']],
  wiki: [['wiki', '总览'], ['bonds', '盟约'], ['operators', '干员'], ['strategies', '策略'], ['equipment', '装备'], ['diy', '自选干员'], ['enemies', '敌人'], ['maps', '地图'], ['events', '机变'], ['modes', '模式']],
  tools: [['calculator', '阵容计算器'], ['builder', '手动配队'], ['guides/combos', '组合评分'], ['guides/stacking', '叠层排行'], ['graph', '关系图'], ['tools', '社区工具']],
  global: [],
};
const GLOBAL_LINKS: [string, string][] = [['/search/', '搜索'], ['/sources/', '来源'], ['/data-status/', '数据状态'], ['/methodology/', '方法']];
// 'changes' (版本变化) belongs to 图鉴 but is reached from the overview and the notices, not the second row
const WIKI_KEYS = new Set(['wiki', 'bonds', 'operators', 'strategies', 'equipment', 'enemies', 'maps', 'diy', 'events', 'modes', 'changes']);
const START_SUBS = new Set(['', 'guides/ban']);
const TOOL_SUBS = new Set(['calculator', 'builder', 'guides/combos', 'guides/stacking', 'graph', 'tools']);

function SearchIcon() {
  return <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden="true" className="shrink-0"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth={1.6} /><path d="M10.4 10.4 14 14" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" /></svg>;
}

export default function SiteNav({ seasons, current }: { seasons: NavSeason[]; current: string }) {
  const path = usePathname() ?? '/';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const segs = path.split('/').filter(Boolean);
  const inSeason = seasons.some((s) => s.id === segs[0]);
  const season = inSeason ? segs[0] : current;
  const sObj = seasons.find((s) => s.id === season);
  // the page inside the season, e.g. 'guides/run' or 'bonds'
  const sub = inSeason ? (segs[1] === 'guides' && segs[2] ? 'guides/' + segs[2] : segs[1] ?? '') : null;
  const section: Section = !inSeason ? (path === '/' ? 'start' : 'global')
    : START_SUBS.has(sub ?? '') ? 'start'
      : TOOL_SUBS.has(sub ?? '') ? 'tools'
        : segs[1] === 'guides' ? 'guides'
          : WIKI_KEYS.has(segs[1]) ? 'wiki' : 'start';
  const searchRef = useRef<HTMLInputElement>(null);
  // "/" jumps to the search box (unless the visitor is typing somewhere)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      if (!searchRef.current || searchRef.current.offsetParent === null) return;
      e.preventDefault();
      searchRef.current.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = searchRef.current?.value.trim() ?? '';
    setOpen(false);
    const p = new URLSearchParams();
    if (v) p.set('q', v);
    if (inSeason && season !== current) p.set('season', season);
    // the search page reads the query once when it mounts; when it is already open, hand the new one over directly
    if (section === 'global' && segs[0] === 'search') window.dispatchEvent(new CustomEvent('site-search', { detail: { q: v, season: p.get('season') } }));
    const qs = p.toString();
    router.push('/search/' + (qs ? '?' + qs : ''));
  };

  // keep the page when switching seasons if that page exists for every season (all listed ones do)
  const switchTo = (id: string) => {
    const keep = sub && Object.values(SECONDARY).flat().some(([k]) => k === sub) ? sub + '/' : '';
    setOpen(false);
    router.push('/' + id + '/' + keep);
  };

  const secondary = section === 'global' ? GLOBAL_LINKS.map(([to, label]) => ({ to, label, active: path === to || path + '/' === to }))
    : SECONDARY[section].map(([k, label]) => ({ to: k ? `/${season}/${k}/` : `/${season}/`, label, active: sub === k || (k === '' && path === '/') }));
  const primCls = (active: boolean) => 'inline-flex h-8 items-center whitespace-nowrap rounded-[var(--r-md)] px-3 text-[14px] font-medium '
    + (active ? 'bg-panel2 text-ink' : 'text-muted hover:bg-panel2/60 hover:text-ink');
  const secCls = (active: boolean) => 'relative inline-flex h-10 items-center whitespace-nowrap px-3 text-[13.5px] '
    + (active ? 'font-medium text-ink' : 'text-dim hover:text-ink');
  // in the bar on desktop; inside the menu on phones, where the bar has no room for it (switching seasons is rare)
  const seasonSelect = (
    <select
              aria-label="切换赛季"
              value={season}
              onChange={(e) => switchTo(e.target.value)}
              className={'h-8 max-w-[6.5rem] rounded-[var(--r-md)] border bg-panel px-2 text-[13px] text-ink outline-none sm:max-w-[15rem] '
                + (sObj && !sObj.isCurrent ? 'border-warn text-warn' : 'border-line2 hover:border-field')}
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>{shortSeason(s.name)}{s.label ? ' ' + s.label : (s.sequence ? ' 序列' + s.sequence : '') + (s.isCurrent ? '' : '（历史）')}</option>
              ))}
            </select>
  );
  const primaryLinks = PRIMARY.map((p) => (
    <Link key={p.key} href={p.to(season)} className={primCls(section === p.key)} aria-current={section === p.key ? 'true' : undefined} onClick={() => setOpen(false)}>
      {p.label}
    </Link>
  ));

  const secRow = useGlide<HTMLDivElement>('[data-ind]', path);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/75">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 md:px-8 lg:gap-6">
        {/* the home page carries the start flow's data (~100 KB); fetch it on hover, not on every page view */}
        <Link href="/" prefetch={false} className="flex shrink-0 items-center gap-2.5" onClick={() => setOpen(false)}>
          <img src="/brand/logo.svg" alt="" aria-hidden="true" width={26} height={26} className="h-[26px] w-[26px] shrink-0" />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-[0.01em] text-ink">卫戍协议研究所</span>
        </Link>
        <div id="nav-primary" role="navigation" aria-label="主导航" className="hidden items-center gap-1 lg:flex">{primaryLinks}</div>
        <div className="ml-auto flex items-center gap-2">
          <form role="search" onSubmit={onSearch} className="hidden md:block" id="nav-search">
            <label className="flex h-8 items-center gap-1.5 rounded-[var(--r-md)] border border-line2 bg-panel px-2 text-dim focus-within:border-accent hover:border-field">
              <SearchIcon />
              <input ref={searchRef} name="q" type="search" placeholder="搜干员、盟约、外号" aria-label="搜索" className="w-36 bg-transparent text-[13px] text-ink outline-none placeholder:text-dim lg:w-40" />
              <kbd className="hidden rounded-[4px] border border-line2 px-1 text-[11px] leading-4 text-dim lg:inline">/</kbd>
            </label>
          </form>
          <Link href="/search/" aria-label="搜索" className="btn h-8 min-h-0 w-8 shrink-0 justify-center px-0 md:hidden" onClick={() => setOpen(false)}><SearchIcon /></Link>
          <label className="hidden items-center lg:flex">
            <span className="sr-only">切换赛季</span>
            {seasonSelect}
          </label>
          <ThemeToggle />
          <button type="button" className="btn h-8 min-h-0 shrink-0 whitespace-nowrap px-2.5 text-[13px] lg:hidden" aria-expanded={open} aria-label={open ? '收起导航' : '展开导航'} onClick={() => setOpen((v) => !v)}>
            {open ? '收起' : '菜单'}
          </button>
        </div>
      </div>
      {/* second row: pages of the current section (always shown on desktop so the header height stays constant) */}
      <nav aria-label="分区导航" className={(open ? 'block' : 'hidden') + ' border-t border-line lg:block'}>
        <div className="mx-auto max-w-[1200px] px-4 md:px-8">
          <div className="flex flex-wrap items-center gap-1 border-b border-line py-2 lg:hidden">{primaryLinks}</div>
          <label className="flex items-center gap-2 border-b border-line py-2 text-xs text-dim lg:hidden">赛季{seasonSelect}</label>
          <div ref={secRow} className="-mx-3 flex flex-wrap items-center lg:flex-nowrap lg:overflow-x-auto">
            {secondary.map((l) => <Link key={l.to} href={l.to} className={secCls(l.active)} aria-current={l.active ? 'page' : undefined} onClick={() => setOpen(false)}>{l.label}{l.active && <span data-ind className="absolute inset-x-0 -bottom-px" aria-hidden="true"><span className="mx-3 block h-[2px] rounded-full bg-accent" /></span>}</Link>)}
          </div>
        </div>
      </nav>
    </header>
  );
}
