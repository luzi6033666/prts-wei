'use client';
import { useState } from 'react';

export interface HpRow { href: string; name: string; icon: string | null; hp: (number | null)[]; hidden: { href: string; hp: (number | null)[] } | null }

/** Leader HP for one selected mode. hp[i] is null when the leader does not appear in mode i. */
export default function BossHpTable({ modes, rows, initial = 0 }: { modes: { id: string; name: string }[]; rows: HpRow[]; initial?: number }) {
  const [i, setI] = useState(initial);
  const fmt = (n: number | null) => (n === null ? '—' : n.toLocaleString('en-US'));
  const anyHidden = rows.some((r) => r.hidden && r.hidden.hp[i] !== null);
  return (
    <div>
      <label className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">模式</span>
        <select aria-label="选择模式" value={i} onChange={(e) => setI(Number(e.target.value))} className="border border-line2 bg-panel px-2 py-1 text-sm text-ink outline-none focus:border-accent">
          {modes.map((m, k) => <option key={m.id} value={k}>{m.name}</option>)}
        </select>
        {!anyHidden && <span className="text-xs text-dim">该模式没有隐秘核心回合</span>}
      </label>
      <div className="max-w-full overflow-x-auto border border-line bg-panel">
        <table className="tbl">
          <thead><tr><th>领袖</th><th className="text-right">生命值</th><th className="text-right"><span className="text-[#ff9a9a]">隐秘核心</span> 生命值</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.href}>
                <td>
                  <a href={r.href} className="flex items-center gap-2 hover:text-accent">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.icon ? <img src={r.icon} alt="" width={28} height={28} loading="lazy" className="bg-panel2" /> : <span className="grid h-7 w-7 place-items-center bg-panel2 text-[11px] text-dim">{r.name.slice(0, 1)}</span>}
                    <span>{r.name}</span>
                  </a>
                </td>
                <td className="num text-right">{fmt(r.hp[i])}</td>
                <td className="num text-right">{r.hidden ? <a href={r.hidden.href} className="text-[#ff9a9a] hover:underline">{fmt(r.hidden.hp[i])}</a> : <span className="text-dim">无</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}