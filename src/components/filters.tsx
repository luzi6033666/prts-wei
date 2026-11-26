'use client';
import { useState, type ReactNode } from 'react';

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? '搜索…'}
      className="h-9 w-full rounded-[var(--r-md)] border border-line2 bg-panel px-3 text-sm text-ink outline-none placeholder:text-dim focus:border-accent md:w-72"
    />
  );
}

export function Seg<T extends string | number>({ label, value, options, onChange }: { label?: string; value: T; options: { v: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {label && <span className="text-[11px] text-muted">{label}</span>}
      <span role="group" aria-label={label} className="inline-flex flex-wrap rounded-[var(--r-md)] bg-panel2 p-0.5">
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            title={o.title}
            aria-pressed={o.v === value}
            onClick={() => onChange(o.v)}
            className={'rounded-[var(--r-sm)] px-2 py-0.5 text-xs leading-5 ' + (o.v === value ? 'bg-panel font-medium text-ink shadow-[0_0_0_1px_var(--color-line)]' : 'text-muted hover:text-ink')}
          >
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}

export function Select({ label, value, options, onChange }: { label: string; value: string; options: { v: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-1 text-[11px] text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-7 max-w-[12rem] rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-xs text-ink outline-none focus:border-accent">
        {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-2 rounded-[var(--r-lg)] border border-line bg-panel p-3 md:flex-row md:flex-wrap md:items-center md:gap-x-5">{children}</div>;
}

export function ResultCount({ n, total }: { n: number; total: number }) {
  return <div className="num mb-2 text-[11px] text-muted">显示 {n} / {total}</div>;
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
          {active > 0 && <button type="button" onClick={onClear} className="shrink-0 text-xs text-warn">清除</button>}
          <span className="ml-auto hidden md:block"><ResultCount n={n} total={total} /></span>
        </div>
      </div>
      {children && (
        <div id={id}
          className={(drawer ? 'fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-50 flex flex-col overflow-y-auto bg-bg p-3' : 'hidden') + ' md:static md:z-auto md:mt-3 md:flex md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:gap-y-2 md:overflow-visible md:rounded-[var(--r-lg)] md:border md:border-line md:bg-panel md:p-3'}>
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
