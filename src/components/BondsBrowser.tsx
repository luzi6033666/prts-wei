'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { hitKw } from '@/lib/nicknames';
import { href } from '@/lib/format';
import { FilterBar, ResultCount, Seg, SearchBox, includesCI, useFilters } from './filters';
import { BondBlock } from './BondChip';

export interface BondRow {
  /** search key, see hitKw */ kw: string;
  id: string; name: string; kind: string; count: number; phaseCounts: number[]; condition: string | null;
  members: number; stackers: number; strategies: number; milestones: string[]; hasLayerMs: boolean; text: string;
}

export default function BondsBrowser({ season, rows }: { season: string; rows: BondRow[] }) {
  const [f, set] = useFilters({ q: '', kind: 'all', count: 0, ms: 'all' }, (k, v) => (
    k === 'kind' ? v === 'core' || v === 'additional' : k === 'count' ? rows.some((r) => r.count === v) : v === 'yes' || v === 'no'));
  const { q, kind, count, ms } = f;
  const counts = useMemo(() => [...new Set(rows.map((r) => r.count))].sort((a, b) => a - b), [rows]);
  const list = rows.filter((r) => (kind === 'all' || r.kind === kind) && (!count || r.count === count)
    && (ms === 'all' || (ms === 'yes') === r.hasLayerMs)
    && (hitKw(r.kw, q) || includesCI(r.text, q)));
  return (
    <div>
      <FilterBar>
        <Seg value={kind} onChange={set('kind')} options={[{ v: 'all', label: '全部' }, { v: 'core', label: '核心盟约' }, { v: 'additional', label: '附加盟约' }]} />
        <SearchBox value={q} onChange={set('q')} placeholder="盟约名、拼音或效果关键词" />
        <Seg label="激活人数" value={count} onChange={set('count')} options={[{ v: 0, label: '不限' }, ...counts.map((c) => ({ v: c, label: c + ' 人' }))]} />
        <Seg label="层数里程碑" value={ms} onChange={set('ms')} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '有', title: '效果文本中存在“每N层/达到N层”节点' }, { v: 'no', label: '无' }]} />
      </FilterBar>
      <ResultCount n={list.length} total={rows.length} />
      <div className="stag grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((b) => {
          return (
            <Link key={b.id} href={href.bond(season, b.id)} className="frame frame-hover block">
              <div className="h-full p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BondBlock id={b.id} name={b.name} kind={b.kind} size={32} />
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
                {b.milestones.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{b.milestones.map((m, i) => <span key={i} className="tg y">{m}</span>)}</div>}
              </div>
            </Link>
          );
        })}
      </div>
      {!list.length && <p className="text-sm text-muted">没有符合条件的盟约。</p>}
    </div>
  );
}