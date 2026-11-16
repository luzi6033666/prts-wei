'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GuideZoneNote } from './ui';

type Tab = 'play' | 'data';

/**
 * Two-tab layout for detail pages: 「数据 · 图鉴」 (B/C raw data, default) and 「玩法 · 攻略」 (D: engine analysis + community).
 * Both panels are server-rendered; only visibility is toggled. URL hash selects the tab:
 * #analysis / #play → 玩法, #data → 数据, any other hash → the tab containing that element.
 */
export default function DetailTabs({ play, data, playNote, dataNote, defaultTab = 'data' }: { play: ReactNode; data: ReactNode; playNote?: string; dataNote?: string; defaultTab?: 'play' | 'data' }) {
  const pathname = usePathname() ?? '';
  const season = pathname.split('/').filter(Boolean)[0] ?? '';
  const [tab, setTab] = useState<Tab>(defaultTab);
  const playRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h) return;
      let next: Tab | null = null;
      if (h === 'data') next = 'data';
      else if (h === 'play' || h === 'analysis') next = 'play';
      else {
        const el = document.getElementById(h);
        if (el && dataRef.current?.contains(el)) next = 'data';
        else if (el && playRef.current?.contains(el)) next = 'play';
      }
      if (!next) return;
      setTab(next);
      requestAnimationFrame(() => document.getElementById(h === 'play' || h === 'data' ? 'tabs' : h)?.scrollIntoView());
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const select = (t: Tab) => {
    setTab(t);
    history.replaceState(null, '', t === 'data' ? '#data' : '#play');
  };
  const btn = (t: Tab, label: string, note?: string) => (
    <button
      type="button"
      role="tab"
      id={'tab-' + t}
      aria-selected={tab === t}
      aria-controls={'panel-' + t}
      onClick={() => select(t)}
      className={'px-4 py-2 text-sm transition-colors ' + (tab === t ? 'bg-ink text-bg font-bold shadow-[inset_0_-3px_0_var(--color-accent)]' : 'text-muted hover:bg-ink/10 hover:text-ink')}
    >
      {label}{note && <span className="ml-1.5 hidden text-[11px] opacity-60 sm:inline">{note}</span>}
    </button>
  );

  return (
    <div id="tabs" className="mt-6 scroll-mt-24">
      <div role="tablist" aria-label="页面内容" className="flex border-b border-line2">
        {btn('data', '数据 · 图鉴', dataNote)}
        {btn('play', '玩法 · 攻略', playNote)}
      </div>
      <div ref={playRef} id="panel-play" role="tabpanel" aria-labelledby="tab-play" className="tabpanel" hidden={tab !== 'play'}>
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-conf-d bg-conf-d/5 px-3 py-2" id="play-zone-note">
          <GuideZoneNote>这里是攻略：本站推算和玩家经验，未经实测，不是游戏数据；游戏数据见「数据」标签</GuideZoneNote>
          <a href={'/' + season + '/guides/'} className="lnk text-xs">到攻略区查看 →</a>
        </div>
        {play}
        <p className="mt-6 text-xs text-muted">原始效果文本、数值参数与来源见 <button type="button" className="lnk" onClick={() => { select('data'); document.getElementById('tabs')?.scrollIntoView(); }}>「数据」</button>。</p>
      </div>
      <div ref={dataRef} id="panel-data" role="tabpanel" aria-labelledby="tab-data" className="tabpanel" hidden={tab !== 'data'}>
        {data}
      </div>
    </div>
  );
}
