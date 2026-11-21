'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import ThemeToggle from './ThemeToggle';

export interface NavSeason { id: string; name: string; sequence: string | null; isCurrent: boolean; phase: string }

/**
 * Navigation = five primary destinations + one contextual row.
 *   开局   the season home: ban → 大盟约 → 流派 decision flow
 *   攻略   everything grade D (engine guides, community archetypes, run guides, updates)
 *   图鉴   everything grade B/C (unpacked data)
 *   计算器 / 搜索
 * The second row lists only the pages of the section you are in, so a visitor sees at most ~7 links at a time
 * instead of the previous 13 always-on links. 来源 / 数据状态 / 方法 moved to the footer (and stay in the
 * second row while you are on one of them).
 */
type Section = 'start' | 'guides' | 'wiki' | 'calculator' | 'global';
const PRIMARY: { key: Section; en: string; label: string; to: (s: string) => string }[] = [
  { key: 'start', en: 'START', label: '开局', to: (s) => `/${s}/` },
  { key: 'guides', en: 'GUIDES', label: '攻略', to: (s) => `/${s}/guides/` },
  { key: 'wiki', en: 'ARCHIVE', label: '图鉴', to: (s) => `/${s}/wiki/` },
  { key: 'calculator', en: 'CALC', label: '计算器', to: (s) => `/${s}/calculator/` },
  { key: 'global', en: 'SEARCH', label: '搜索', to: () => '/search/' },
];
/** [path under the season, label]; '' = the section's own landing page */
const SECONDARY: Record<Section, [string, string][]> = {
  start: [['guides/ban', '模拟 ban 位'], ['guides/run', '道中运营'], ['guides/core-stacks', '大盟约叠什么'], ['guides/updates', '攻略动态']],
  guides: [['guides', '攻略中心'], ['guides/run', '道中运营'], ['guides/community', '社区流派'], ['guides/multi', '多盟约流派'], ['guides/core-stacks', '大盟约叠什么'], ['guides/ban', '模拟 ban 位'], ['guides/updates', '攻略动态']],
  wiki: [['wiki', '总览'], ['bonds', '盟约'], ['operators', '干员'], ['strategies', '策略'], ['equipment', '装备'], ['enemies', '敌人'], ['maps', '地图'], ['diy', '自选干员']],
  calculator: [['calculator', '阵容计算器'], ['guides/combos', '盟约组合'], ['guides/stacking', '叠层排行']],
  global: [],
};
const GLOBAL_LINKS: [string, string][] = [['/search/', '搜索'], ['/sources/', '来源'], ['/data-status/', '数据状态'], ['/methodology/', '方法']];
const WIKI_KEYS = new Set(['wiki', 'bonds', 'operators', 'strategies', 'equipment', 'enemies', 'maps', 'diy', 'events', 'modes', 'graph']);
const CALC_GUIDES = new Set(['combos', 'stacking']);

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
    : !segs[1] ? 'start'
      : segs[1] === 'calculator' || (segs[1] === 'guides' && CALC_GUIDES.has(segs[2] ?? '')) ? 'calculator'
        : segs[1] === 'guides' ? 'guides'
          : WIKI_KEYS.has(segs[1]) ? 'wiki' : 'start';

  // keep the page when switching seasons if that page exists for every season (all listed ones do)
  const switchTo = (id: string) => {
    const keep = sub && [...SECONDARY.guides, ...SECONDARY.wiki, ...SECONDARY.calculator].some(([k]) => k === sub) ? sub + '/' : sub && WIKI_KEYS.has(sub) ? sub + '/' : '';
    setOpen(false);
    router.push('/' + id + '/' + keep);
  };

  const secondary = section === 'global' ? GLOBAL_LINKS.map(([to, label]) => ({ to, label, active: path === to || path + '/' === to }))
    : SECONDARY[section].map(([k, label]) => ({ to: `/${season}/${k}/`, label, active: sub === k }));
  const primCls = (active: boolean) => 'group relative block whitespace-nowrap px-3.5 py-1.5 leading-none transition-colors ' + (active ? 'text-accent' : 'text-ink hover:text-accent');
  const secCls = (active: boolean) => 'block whitespace-nowrap px-2.5 py-1.5 text-sm transition-colors ' + (active ? 'text-accent font-semibold' : 'text-muted hover:text-ink');
  // official-site idiom: ENGLISH in heavy capitals with the Chinese label underneath
  const primaryLinks = PRIMARY.map((p) => (
    <Link key={p.key} href={p.to(season)} className={primCls(section === p.key)} aria-current={section === p.key ? 'true' : undefined} onClick={() => setOpen(false)}>
      <span className="disp block text-[17px] font-bold tracking-[0.04em]">{p.en}</span>
      <span className="mt-1 block text-[11px] font-medium tracking-[0.2em]">{p.label}</span>
    </Link>
  ));

  return (
    <header className="sticky top-0 z-40 border-b border-line2 bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2 md:px-6 lg:gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2" onClick={() => setOpen(false)}>
          <img src="/brand/logo.svg" alt="" aria-hidden="true" width={32} height={32} className="h-8 w-8 shrink-0" />
          <span className="leading-tight">
            <span className="disp block text-[15px] font-bold uppercase leading-none tracking-[0.1em] sm:text-[17px] sm:tracking-[0.12em]">Protocol Lab</span>
            <span className="mt-1 block text-[10px] font-medium leading-none tracking-[0.2em] text-muted sm:text-[11px] sm:tracking-[0.32em]">卫戍协议研究所</span>
          </span>
        </Link>
        <div id="nav-primary" role="navigation" aria-label="主导航" className="hidden items-center lg:flex">{primaryLinks}</div>
        <span className="ml-auto hidden sm:block"><ThemeToggle /></span>
        <label className="ml-auto flex items-center gap-1 text-xs text-muted sm:ml-0">
          <span className="hidden sm:inline">赛季</span>
          <select
            aria-label="切换赛季"
            value={season}
            onChange={(e) => switchTo(e.target.value)}
            className={'max-w-[7.5rem] border bg-panel sm:max-w-[14rem] px-1.5 py-1 text-xs text-ink outline-none focus:border-accent ' + (sObj && !sObj.isCurrent ? 'border-warn text-warn' : 'border-line2')}
          >
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>{s.name}{s.sequence ? ' 序列' + s.sequence : ''}{s.isCurrent ? '（当前）' : '（历史）'}</option>
            ))}
          </select>
        </label>
        <button type="button" className="shrink-0 whitespace-nowrap border border-line2 px-2 py-1 text-xs text-ink lg:hidden" aria-expanded={open} aria-label={open ? '收起导航' : '展开导航'} onClick={() => setOpen((v) => !v)}>
          {open ? '收起' : '菜单'}
        </button>
      </div>
      {/* second row: pages of the current section (always present on desktop so the header height is constant) */}
      <nav aria-label="分区导航" className={(open ? 'block' : 'hidden') + ' border-t border-line lg:block'}>
        <div className="mx-auto max-w-7xl px-3 py-1 md:px-6 lg:flex lg:items-center lg:gap-0.5 lg:overflow-x-auto lg:py-0">
          <div className="flex flex-wrap items-center border-b border-line pb-1 lg:hidden">{primaryLinks}<span className="ml-auto sm:hidden"><ThemeToggle /></span></div>
          <div className="flex flex-wrap items-center pt-1 lg:pt-0">
            {secondary.map((l) => <Link key={l.to} href={l.to} className={secCls(l.active)} onClick={() => setOpen(false)}>{l.label}</Link>)}
          </div>
        </div>
      </nav>
      {/* remounted on every navigation: a cyan line runs under the header, like the official site's loading bar */}
      <span key={path} className="route-bar" aria-hidden="true" />
    </header>
  );
}
