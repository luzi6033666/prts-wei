'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useState } from 'react';

export interface NavSeason { id: string; name: string; sequence: string | null; isCurrent: boolean; phase: string }

const WIKI_LINKS: [string, string][] = [['wiki', '图鉴'], ['bonds', '盟约'], ['operators', '干员'], ['strategies', '策略'], ['equipment', '装备']];
const GUIDE_LINKS: [string, string][] = [['guides', '攻略'], ['guides/run', '道中运营'], ['guides/community', '社区流派']];
const TOOL_LINKS: [string, string][] = [['calculator', '计算器']];
const GLOBAL_LINKS: [string, string][] = [['/search/', '搜索'], ['/sources/', '来源'], ['/data-status/', '数据状态'], ['/methodology/', '方法']];

/** All season section keys (used by switchTo to preserve the current section across seasons).
 * Also include the six sections folded into the wiki hub grid (diy/events/enemies/maps/modes/graph):
 * they are not top-level nav links, but their segs[1] is still a valid section to keep across seasons. */
const ALL_SEASON_KEYS = [
  ...WIKI_LINKS, ...GUIDE_LINKS, ...TOOL_LINKS,
].map(([k]) => k).concat(['diy', 'events', 'enemies', 'maps', 'modes', 'graph']);

const NAV_GROUPS: { label: string; links: [string, string][] }[] = [
  { label: '图鉴 WIKI', links: WIKI_LINKS },
  { label: '攻略 GUIDES', links: GUIDE_LINKS },
  { label: '工具 TOOLS', links: TOOL_LINKS },
];

export default function SiteNav({ seasons, current }: { seasons: NavSeason[]; current: string }) {
  const path = usePathname() ?? '/';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const segs = path.split('/').filter(Boolean);
  const inSeason = seasons.some((s) => s.id === segs[0]);
  const season = inSeason ? segs[0] : current;
  const section = inSeason ? (segs[1] === 'guides' && (segs[2] === 'community' || segs[2] === 'run') ? 'guides/' + segs[2] : segs[1] ?? '') : path === '/' ? '' : null;
  const sObj = seasons.find((s) => s.id === season);

  const switchTo = (id: string) => {
    const sec = section && ALL_SEASON_KEYS.includes(section) ? section + '/' : '';
    setOpen(false);
    router.push('/' + id + '/' + sec);
  };

  const linkCls = (active: boolean) =>
    'block whitespace-nowrap px-2.5 py-1.5 text-sm transition-colors ' + (active ? 'text-accent bg-accent/10 border-b border-accent lg:border-b-2' : 'text-muted hover:text-ink');
  const groupLabelCls = 'num mr-1 py-1.5 text-[10px] uppercase tracking-[0.15em] text-dim';
  const divider = <span className="mx-2 hidden h-4 w-px shrink-0 bg-line2 lg:block" />;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2 md:px-6 lg:gap-3">
        <Link href="/" className="flex shrink-0 items-center gap-2" onClick={() => setOpen(false)}>
          <img src="/brand/logo.svg" alt="" aria-hidden="true" width={32} height={32} className="h-8 w-8 shrink-0" />
          <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-wider">卫戍协议研究所</span>
            <span className="num block text-[10px] tracking-[0.18em] text-dim">PROTOCOL LAB</span>
          </span>
        </Link>
        <label className="ml-auto flex items-center gap-1 text-xs text-muted lg:ml-4">
          <span className="hidden sm:inline">赛季</span>
          <select
            aria-label="切换赛季"
            value={season}
            onChange={(e) => switchTo(e.target.value)}
            className={'max-w-[9.5rem] border bg-panel sm:max-w-[14rem] px-1.5 py-1 text-xs text-ink outline-none focus:border-accent ' + (sObj && !sObj.isCurrent ? 'border-warn text-warn' : 'border-line2')}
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
      <nav className={(open ? 'block' : 'hidden') + ' border-t border-line lg:block'}>
        <div className="mx-auto flex max-w-7xl flex-col px-3 py-1 md:px-6 lg:flex-row lg:items-center lg:gap-0.5 lg:overflow-x-auto lg:py-0">
          {NAV_GROUPS.map((g, i) => (
            <Fragment key={g.label}>
              {i > 0 && divider}
              <div role="group" aria-label={g.label} className="flex flex-wrap items-center">
                <span className={groupLabelCls}>{g.label}</span>
                {g.links.map(([k, label]) => (
                  <Link key={k} href={'/' + season + '/' + k + '/'} className={linkCls(section === k)} onClick={() => setOpen(false)}>{label}</Link>
                ))}
              </div>
            </Fragment>
          ))}
          {divider}
          <div className="flex flex-wrap items-center">
            {GLOBAL_LINKS.map(([to, label]) => (
              <Link key={to} href={to} className={linkCls(path === to || path + '/' === to)} onClick={() => setOpen(false)}>{label}</Link>
            ))}
          </div>
        </div>
      </nav>
    </header>
  );
}
