'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { bondColor, href } from '@/lib/format';
import { FilterBar, ResultCount, Seg, SearchBox, includesCI } from './filters';

export interface BondRow {
  id: string; name: string; kind: string; count: number; phaseCounts: number[]; condition: string | null;
  members: number; stackers: number; strategies: number; milestones: string[]; hasLayerMs: boolean; text: string;
}

export default function BondsBrowser({ season, rows }: { season: string; rows: BondRow[] }) {
  const [kind, setKind] = useState<'all' | 'core' | 'additional'>('all');
  const [q, setQ] = useState('');
  const [count, setCount] = useState<number | 0>(0);
  const [ms, setMs] = useState<'all' | 'yes' | 'no'>('all');
  const counts = useMemo(() => [...new Set(rows.map((r) => r.count))].sort((a, b) => a - b), [rows]);
  const list = rows.filter((r) => (kind === 'all' || r.kind === kind) && (!count || r.count === count)
    && (ms === 'all' || (ms === 'yes') === r.hasLayerMs)
    && (includesCI(r.name, q) || includesCI(r.text, q)));
  return (
    <div>
      <FilterBar>
        <Seg value={kind} onChange={setKind} options={[{ v: 'all', label: '全部' }, { v: 'core', label: '核心盟约' }, { v: 'additional', label: '附加盟约' }]} />
        <SearchBox value={q} onChange={setQ} placeholder="名称或效果关键词，如：层数、法术伤害" />
        <Seg label="激活人数" value={count} onChange={setCount} options={[{ v: 0, label: '不限' }, ...counts.map((c) => ({ v: c, label: c + ' 人' }))]} />
        <Seg label="层数里程碑" value={ms} onChange={setMs} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '有', title: '效果文本中存在“每N层/达到N层”节点' }, { v: 'no', label: '无' }]} />
      </FilterBar>
      <ResultCount n={list.length} total={rows.length} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((b) => {
          const c = bondColor(b.id, b.kind);
          return (
            <Link key={b.id} href={href.bond(season, b.id)} className="frame frame-hover cut block">
              <div className="cut h-full bg-panel p-3" style={{ boxShadow: 'inset 3px 0 0 ' + c }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="cut-sm grid h-8 w-8 place-items-center text-sm font-bold" style={{ background: c + '26', color: c, border: '1px solid ' + c + '88' }}>{b.name.slice(0, 1)}</span>
                    <div>
                      <div className="font-medium">{b.name}</div>
                      <div className="text-[11px] text-muted">{b.kind === 'core' ? '核心盟约' : '附加盟约'}</div>
                    </div>
                  </div>
                  <div className="num text-right text-[11px] text-muted">
                    <div><span className="text-ink">{b.count}</span> 人激活</div>
                    <div>成员 {b.members} · 叠层 {b.stackers} · 策略 {b.strategies}</div>
                  </div>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-muted">{b.text}</p>
                {b.milestones.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{b.milestones.map((m, i) => <span key={i} className="border border-accent2/50 px-1 text-[10px] text-accent2">{m}</span>)}</div>}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}