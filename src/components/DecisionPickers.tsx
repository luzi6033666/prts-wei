'use client';
import { useState } from 'react';

export interface PickOption { v: string; label: string; group: string }

/** Native <select> grouped by option.group + a go button (no navigation on change, so keyboard browsing is safe). */
export function Picker({ options, placeholder, action, id }: { options: PickOption[]; placeholder: string; action: string; id: string }) {
  const [v, setV] = useState('');
  const groups = [...new Set(options.map((o) => o.group))];
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => { e.preventDefault(); if (v) window.location.assign(v); }}
    >
      <label htmlFor={id} className="sr-only">{placeholder}</label>
      <select id={id} value={v} onChange={(e) => setV(e.target.value)} className="min-w-0 flex-1 border border-line2 bg-bg px-2 py-2 text-sm text-ink outline-none focus:border-accent">
        <option value="">{placeholder}</option>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {options.filter((o) => o.group === g).map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
          </optgroup>
        ))}
      </select>
      <button type="submit" disabled={!v} className="shrink-0 border border-accent bg-accent/10 px-3 py-2 text-sm text-accent disabled:border-line2 disabled:bg-transparent disabled:text-dim">{action}</button>
    </form>
  );
}
