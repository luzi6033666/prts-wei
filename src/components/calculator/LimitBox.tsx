'use client';
import { useState } from 'react';
import type { Operator, SeasonData } from '@/lib/schema';
import { hitKw } from '@/lib/nicknames';
import { BondChip } from '@/components/BondChip';

/** 这局限制: the absent bonds and banned operators of this run's briefing. They are left out of every lineup. */
export function LimitBox({ season, d, ops, absent, banned, fromBrief, onBond, onOp, onClear }: {
  season: string; d: SeasonData & { kw?: Record<string, string> }; ops: Operator[]; absent: string[]; banned: string[];
  /** filled in from 开局 (a link from there, or the same tab) */ fromBrief: boolean;
  onBond: (id: string) => void; onOp: (id: string) => void; onClear: () => void;
}) {
  const [q, setQ] = useState('');
  const nq = q.trim();
  const hits = nq ? ops.filter((o) => !banned.includes(o.id) && hitKw(d.kw?.[o.id] ?? o.name, nq)).slice(0, 8) : [];
  const n = absent.length + banned.length;
  const add = (id: string) => { onOp(id); setQ(''); };
  const bonds = (kind: string) => d.bonds.filter((b) => b.kind === kind).map((b) => {
    const off = absent.includes(b.id);
    return (
      <button key={b.id} type="button" data-limit-bond={b.id} aria-pressed={off} onClick={() => onBond(b.id)} title={off ? '再点一下取消' : '点一下标为这局缺席'}
        className={'rounded-[var(--r-sm)] text-[13px] ' + (off ? 'outline outline-1 outline-offset-1 outline-warn/70' : 'hover:opacity-80')}>
        <BondChip season={season} id={b.id} name={b.name} kind={b.kind} link={false} small off={off} />
      </button>
    );
  });
  return (
    <details className="frame group" id="calc-limits">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 sm:px-4 [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-medium">这局缺席和禁用</span>
        <span className="flex items-center gap-2 text-[11px]">
          {n > 0
            ? <span className="text-warn" id="calc-limit-count">缺席 <b className="num">{absent.length}</b> 盟约，禁用 <b className="num">{banned.length}</b> 人</span>
            : <span className="text-dim">没填，按都能用算</span>}
          <svg viewBox="0 0 12 12" width={10} height={10} aria-hidden="true" className="text-dim transition-transform group-open:rotate-180"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </summary>
      <div className="space-y-2.5 px-3 pb-3 sm:px-4 sm:pb-4">
        {n > 0 && (
          <p className="flex flex-wrap gap-x-3 text-[11px] text-muted">
            {fromBrief && <span>从开局简报带过来的。</span>}
            <button type="button" className="mini" onClick={onClear}>全部清掉</button>
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">{bonds('core')}</div>
        <div className="flex flex-wrap gap-1.5">{bonds('additional')}</div>
        <div>
          <input type="search" aria-label="禁用干员" value={q} onChange={(e) => setQ(e.target.value)} placeholder="禁用干员：名字、外号或拼音"
            onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); add(hits[0].id); } }}
            className="h-8 w-full rounded-[var(--r-md)] border border-line2 bg-panel px-2.5 text-[13px]" />
          {hits.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{hits.map((o) => <button key={o.id} type="button" onClick={() => add(o.id)} className="rounded-[var(--r-sm)] border border-line2 bg-panel2 px-2 py-0.5 text-xs text-muted hover:text-ink">{o.name}</button>)}</div>}
          {banned.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1" id="calc-banned-ops">
              {banned.map((id) => ops.find((o) => o.id === id)).filter((o): o is Operator => !!o).map((o) => (
                <button key={o.id} type="button" onClick={() => onOp(o.id)} title="点一下取消禁用" aria-label={'取消禁用' + o.name} className="rounded-[var(--r-sm)] border border-warn/50 bg-warn/5 px-2 py-0.5 text-xs text-ink"><s className="decoration-warn">{o.name}</s> ×</button>
              ))}
            </div>
          )}
        </div>
        <p className="text-[11px] text-dim">缺席的盟约不会被激活，禁用的干员不进阵容。只属于缺席盟约的干员会不会出现，游戏数据里没写，没点名禁用就当能用。</p>
      </div>
    </details>
  );
}
