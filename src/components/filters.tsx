'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGlide } from '@/lib/motion';

export function SearchBox({ value, onChange, placeholder, wide = false }: { value: string; onChange: (v: string) => void; placeholder?: string; wide?: boolean }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? '搜索…'}
      className={'h-9 w-full border border-line2 bg-panel px-3 text-sm text-ink outline-none placeholder:text-dim focus:border-accent' + (wide ? '' : ' md:w-72')}
    />
  );
}

export function Seg<T extends string | number>({ label, value, options, onChange }: { label?: string; value: T; options: { v: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void }) {
  const group = useGlide<HTMLSpanElement>('[data-thumb]', value);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {label && <span className="text-xs text-muted">{label}</span>}
      <span ref={group} role="group" aria-label={label} className="relative inline-flex flex-wrap rounded-[var(--r-md)] bg-panel2 p-0.5">
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            title={o.title}
            aria-pressed={o.v === value}
            onClick={() => onChange(o.v)}
            className={'relative isolate rounded-[var(--r-sm)] px-2 py-0.5 text-xs leading-5 ' + (o.v === value ? 'font-medium text-ink' : 'text-muted hover:text-ink')}
          >
            {o.v === value && <span data-thumb aria-hidden="true" className="absolute inset-0 -z-10 rounded-[var(--r-sm)] bg-panel shadow-[0_0_0_1px_var(--color-line)]" />}
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}

export function Select({ label, value, options, onChange }: { label: string; value: string; options: { v: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 max-w-[12rem] border bg-panel px-2 text-[13px] text-ink outline-none focus:border-accent">
        {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-2 rounded-[var(--r-lg)] border border-line bg-panel p-3 md:flex-row md:flex-wrap md:items-center md:gap-x-5">{children}</div>;
}

export function ResultCount({ n, total }: { n: number; total: number }) {
  return <div className="num mb-2 text-xs text-muted">显示 {n} / {total}</div>;
}

/**
 * Filter state mirrored into the URL, so a filtered list can be shared, bookmarked and found again with the back button.
 * `init` holds the defaults (a default is left out of the URL); `ok` rejects values that are not options of this list.
 */
export function useFilters<T extends Record<string, string | number>>(init: T, ok: (k: keyof T, v: string | number) => boolean = () => true): [T, <K extends keyof T>(k: K) => (v: T[K]) => void, (keep?: (keyof T)[]) => void] {
  const def = useRef(init);
  const [f, setF] = useState<T>(init);
  const [ready, setReady] = useState(false);
  const check = useRef(ok);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const next = { ...def.current };
    for (const k of Object.keys(next) as (keyof T & string)[]) {
      const raw = p.get(k);
      if (raw === null) continue;
      const v = typeof next[k] === 'number' ? Number(raw) : raw;
      if (v !== '' && !Number.isNaN(v) && (k === 'q' || check.current(k, v))) next[k] = v as T[typeof k];
    }
    setF(next); setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams(window.location.search);
    for (const k of Object.keys(def.current)) { const v = typeof f[k] === 'string' ? (f[k] as string).trim() : f[k]; if (v !== def.current[k]) p.set(k, String(v)); else p.delete(k); }
    const s = p.toString();
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : '') + window.location.hash);
  }, [f, ready]);
  const set = <K extends keyof T>(k: K) => (v: T[K]) => setF((x) => ({ ...x, [k]: v }));
  const clear = (keep: (keyof T)[] = ['q']) => setF((x) => { const n = { ...def.current }; for (const k of keep) n[k] = x[k]; return n; });
  return [f, set, clear];
}

export const includesCI = (hay: string | null | undefined, q: string) => !q || (hay ?? '').toLowerCase().includes(q.trim().toLowerCase());

/**
 * Search row that stays under the nav while the list scrolls, with the filters inline on md+ and in a full-screen
 * drawer (“筛选” / “完成”) on phones. Used by the long 图鉴 lists.
 */
export function StickyFilters({ id, q, onQ, placeholder, label, active, onClear, n, total, children }: {
  id: string; q: string; onQ: (v: string) => void; placeholder: string; label: string;
  /** how many filters are set (shown on the phone button) */ active: number; onClear: () => void;
  n: number; total: number; children?: ReactNode;
}) {
  const [drawer, setDrawer] = useState(false);
  return (
    <>
      <div className="sticky top-[var(--nav-h)] z-30 -mx-3 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur md:mx-0 md:px-0">
        <div className="flex items-center gap-2">
          <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} aria-label={label}
            className="h-9 min-w-0 flex-1 rounded-[var(--r-md)] border border-line2 bg-panel px-3 text-sm text-ink outline-none placeholder:text-dim focus:border-accent md:max-w-sm" />
          {children && (
            <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls={id} className="h-9 shrink-0 rounded-[var(--r-md)] border border-line2 bg-panel px-3 text-sm text-ink md:hidden">
              筛选{active > 0 && <span className="ml-1 text-accent">{active}</span>}
            </button>
          )}
          {active > 0 && <button type="button" onClick={onClear} className="enter mini shrink-0">清除筛选</button>}
          <span className="ml-auto hidden md:block"><ResultCount n={n} total={total} /></span>
        </div>
      </div>
      {children && (
        <div id={id}
          className={(drawer ? 'enter fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-50 flex flex-col overflow-y-auto bg-bg p-3' : 'hidden') + ' md:static md:z-auto md:mt-3 md:flex md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:gap-y-2 md:overflow-visible md:rounded-[var(--r-lg)] md:border md:border-line md:bg-panel md:p-3'}>
          <div className="mb-3 flex items-center justify-between md:hidden">
            <span className="text-sm font-medium">筛选</span>
            <button type="button" onClick={() => setDrawer(false)} className="btn btn-primary">完成（{n}）</button>
          </div>
          <div className="flex flex-col gap-3 md:contents">{children}</div>
        </div>
      )}
      <div className="mt-3 md:hidden"><ResultCount n={n} total={total} /></div>
    </>
  );
}
