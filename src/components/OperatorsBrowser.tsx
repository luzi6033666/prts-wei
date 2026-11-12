'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PROF_NAME, PROF_ORDER, href, tierLabel } from '@/lib/format';
import { BondChip } from './BondChip';
import { FilterBar, ResultCount, Seg, Select, SearchBox, includesCI } from './filters';

export interface OpRow {
  id: string; name: string; en: string | null; prof: string | null; profName: string | null; tier: number; rarity: number | null;
  bondIds: string[]; traitType: string | null; trait: string; stack: string[]; hasStack: boolean; special: boolean;
}
export interface BondLite { id: string; name: string; kind: string }

export default function OperatorsBrowser({ season, rows, bonds }: { season: string; rows: OpRow[]; bonds: BondLite[] }) {
  const [q, setQ] = useState('');
  const [prof, setProf] = useState('');
  const [tier, setTier] = useState(0);
  const [rarity, setRarity] = useState(0);
  const [bond, setBond] = useState('');
  const [tt, setTt] = useState('');
  const [stack, setStack] = useState<'all' | 'yes' | 'no'>('all');
  const [stackTarget, setStackTarget] = useState('');
  const [view, setView] = useState<'table' | 'card'>('table');
  useEffect(() => { if (window.innerWidth < 768) setView('card'); }, []);
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const traitTypes = useMemo(() => [...new Set(rows.map((r) => r.traitType ?? ''))].filter(Boolean), [rows]);
  const profs = useMemo(() => PROF_ORDER.filter((p) => rows.some((r) => r.prof === p)), [rows]);
  const rarities = useMemo(() => [...new Set(rows.map((r) => r.rarity).filter((x): x is number => x !== null))].sort(), [rows]);

  const list = rows.filter((r) => (!prof || r.prof === prof) && (!tier || r.tier === tier) && (!rarity || r.rarity === rarity)
    && (!bond || r.bondIds.includes(bond)) && (!tt || r.traitType === tt)
    && (stack === 'all' || (stack === 'yes') === r.hasStack) && (!stackTarget || r.stack.includes(stackTarget))
    && (includesCI(r.name, q) || includesCI(r.en, q) || includesCI(r.trait, q)));

  const bondChips = (ids: string[]) => ids.map((id) => { const b = bmap.get(id); return b ? <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} /> : null; });

  return (
    <div>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="干员名 / 英文代号 / 特质关键词" />
        <Seg label="职业" value={prof} onChange={setProf} options={[{ v: '', label: '全部' }, ...profs.map((p) => ({ v: p, label: PROF_NAME[p] ?? p }))]} />
        <Seg label="卫戍阶级" value={tier} onChange={setTier} options={[{ v: 0, label: '全部' }, ...[1, 2, 3, 4, 5, 6].map((t) => ({ v: t, label: tierLabel(t), title: '卫戍阶级（非星级）' }))]} />
        <Seg label="星级" value={rarity} onChange={setRarity} options={[{ v: 0, label: '全部' }, ...rarities.map((t) => ({ v: t, label: t + '★', title: '干员原本星级' }))]} />
        <Select label="盟约" value={bond} onChange={setBond} options={[{ v: '', label: '全部' }, ...bonds.map((b) => ({ v: b.id, label: (b.kind === 'core' ? '核心·' : '附加·') + b.name }))]} />
        <Select label="特质类型" value={tt} onChange={setTt} options={[{ v: '', label: '全部' }, ...traitTypes.map((t) => ({ v: t, label: t }))]} />
        <Seg label="叠层能力" value={stack} onChange={setStack} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '有', title: '特质含 add_layers / convert_temp_layers 组件' }, { v: 'no', label: '无' }]} />
        <Select label="叠层目标盟约" value={stackTarget} onChange={setStackTarget} options={[{ v: '', label: '不限' }, ...bonds.map((b) => ({ v: b.id, label: b.name }))]} />
        <Seg label="视图" value={view} onChange={setView} options={[{ v: 'table', label: '表格' }, { v: 'card', label: '卡片' }]} />
      </FilterBar>
      <ResultCount n={list.length} total={rows.length} />
      {view === 'table' ? (
        <div className="overflow-x-auto border border-line bg-panel">
          <table className="tbl min-w-[880px]">
            <thead><tr><th>干员</th><th>阶级</th><th>星级</th><th>职业</th><th>盟约</th><th>特质类型</th><th>普通特质</th><th>叠层目标</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap"><Link href={href.op(season, r.id)} className="hover:text-accent">{r.name}</Link>{r.special && <span className="ml-1 border border-accent2/60 px-1 text-[10px] text-accent2">特殊</span>}</td>
                  <td className="num text-accent">{tierLabel(r.tier)}</td>
                  <td className="num text-muted">{r.rarity ? r.rarity + '★' : '—'}</td>
                  <td className="whitespace-nowrap">{r.profName ?? '—'}</td>
                  <td><div className="flex flex-wrap gap-1">{bondChips(r.bondIds)}</div></td>
                  <td className="whitespace-nowrap text-xs text-muted">{r.traitType ?? '—'}</td>
                  <td className="max-w-md text-xs text-muted">{r.trait}</td>
                  <td><div className="flex flex-wrap gap-1">{r.stack.length ? bondChips(r.stack) : r.hasStack ? <span className="text-[11px] text-dim">泛指</span> : null}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => (
            <Link key={r.id} href={href.op(season, r.id)} className="frame frame-hover cut block">
              <div className="cut h-full bg-panel p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{r.name}</span>
                  <span className="num text-xs"><span className="text-accent">{tierLabel(r.tier)}阶</span> <span className="text-muted">{r.profName}</span> <span className="text-dim">{r.rarity ? r.rarity + '★' : ''}</span></span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">{r.bondIds.map((id) => { const b = bmap.get(id); return b ? <span key={id} className="border border-line2 px-1 text-[10px] text-muted">{b.name}</span> : null; })}</div>
                <p className="mt-1 line-clamp-3 text-xs text-muted">{r.trait}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}