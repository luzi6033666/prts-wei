'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

type Tab = 'play' | 'data';

/**
 * Two-tab layout for detail pages: 「玩法」 (engine analysis, default) and 「数据」 (raw data).
 * Both panels are server-rendered; only visibility is toggled. URL hash selects the tab:
 * #analysis / #play → 玩法, #data → 数据, any other hash → the tab containing that element.
 */
export default function DetailTabs({ play, data, playNote, dataNote }: { play: ReactNode; data: ReactNode; playNote?: string; dataNote?: string }) {
  const [tab, setTab] = useState<Tab>('play');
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
      className={'-mb-px border-b-2 px-4 py-2 text-sm ' + (tab === t ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink')}
    >
      {label}{note && <span className="ml-1.5 text-[11px] text-dim">{note}</span>}
    </button>
  );

  return (
    <div id="tabs" className="mt-6 scroll-mt-24">
      <div role="tablist" aria-label="页面内容" className="flex border-b border-line2">
        {btn('play', '玩法', playNote)}
        {btn('data', '数据', dataNote)}
      </div>
      <div ref={playRef} id="panel-play" role="tabpanel" aria-labelledby="tab-play" className="tabpanel" hidden={tab !== 'play'}>
        {play}
        <p className="mt-6 text-xs text-muted">原始效果文本、数值参数与来源见 <button type="button" className="lnk" onClick={() => { select('data'); document.getElementById('tabs')?.scrollIntoView(); }}>「数据」</button>。</p>
      </div>
      <div ref={dataRef} id="panel-data" role="tabpanel" aria-labelledby="tab-data" className="tabpanel" hidden={tab !== 'data'}>
        {data}
      </div>
    </div>
  );
}
