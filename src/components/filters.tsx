'use client';
import type { ReactNode } from 'react';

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
