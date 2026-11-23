'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import ThemeToggle from './ThemeToggle';

export interface NavSeason { id: string; name: string; sequence: string | null; isCurrent: boolean; phase: string }

/** Every season is 卫戍协议: the picker drops that prefix so the part that differs fits a phone header. */
const shortSeason = (name: string) => name.replace(/^卫戍协议\s*[·：:]\s*/, '');

/**
 * Header (DESIGN.md §5): 56px bar — mark + site name, five primary destinations, season picker and theme switch —
 * and a second row with the pages of the current section as underline tabs.
 *   开局   the season home: ban → 大盟约 → 流派 decision flow
 *   攻略   engine guides, community archetypes, run guides, updates (player experience / engine output)
 *   图鉴   unpacked game data
 *   计算器 / 搜索
 */
type Section = 'start' | 'guides' | 'wiki' | 'calculator' | 'global';
const PRIMARY: { key: Section; label: string; to: (s: string) => string }[] = [
  { key: 'start', label: '开局', to: (s) => `/${s}/` },
  { key: 'guides', label: '攻略', to: (s) => `/${s}/guides/` },
  { key: 'wiki', label: '图鉴', to: (s) => `/${s}/wiki/` },
  { key: 'calculator', label: '计算器', to: (s) => `/${s}/calculator/` },
  { key: 'global', label: '搜索', to: () => '/search/' },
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
  const primCls = (active: boolean) => 'inline-flex h-8 items-center whitespace-nowrap rounded-[var(--r-md)] px-3 text-[14px] font-medium '
    + (active ? 'bg-panel2 text-ink' : 'text-muted hover:bg-panel2/60 hover:text-ink');
  const secCls = (active: boolean) => 'relative inline-flex h-10 items-center whitespace-nowrap px-3 text-[13.5px] '
    + (active ? 'font-medium text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-[2px] after:rounded-full after:bg-accent' : 'text-dim hover:text-ink');
  const primaryLinks = PRIMARY.map((p) => (
    <Link key={p.key} href={p.to(season)} className={primCls(section === p.key)} aria-current={section === p.key ? 'true' : undefined} onClick={() => setOpen(false)}>
      {p.label}
    </Link>
  ));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/75">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 md:px-8 lg:gap-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" onClick={() => setOpen(false)}>
          <img src="/brand/logo.svg" alt="" aria-hidden="true" width={26} height={26} className="h-[26px] w-[26px] shrink-0" />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-[0.01em] text-ink">卫戍协议研究所</span>
        </Link>
        <div id="nav-primary" role="navigation" aria-label="主导航" className="hidden items-center gap-1 lg:flex">{primaryLinks}</div>
        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center">
            <span className="sr-only">切换赛季</span>
            <select
              aria-label="切换赛季"
              value={season}
              onChange={(e) => switchTo(e.target.value)}
              className={'h-8 max-w-[6.5rem] rounded-[var(--r-md)] border bg-panel px-2 text-[13px] text-ink outline-none sm:max-w-[15rem] '
                + (sObj && !sObj.isCurrent ? 'border-warn text-warn' : 'border-line2 hover:border-field')}
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>{shortSeason(s.name)}{s.sequence ? ' 序列' + s.sequence : ''}{s.isCurrent ? '' : '（历史）'}</option>
              ))}
            </select>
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
          <div className="-mx-3 flex flex-wrap items-center lg:flex-nowrap lg:overflow-x-auto">
            {secondary.map((l) => <Link key={l.to} href={l.to} className={secCls(l.active)} aria-current={l.active ? 'page' : undefined} onClick={() => setOpen(false)}>{l.label}</Link>)}
          </div>
        </div>
      </nav>
    </header>
  );
}
