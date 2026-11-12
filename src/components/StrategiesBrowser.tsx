'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BAND_TYPE_LABEL, SKILL_TYPE_LABEL, href } from '@/lib/format';
import { FilterBar, ResultCount, Seg, Select, SearchBox, includesCI } from './filters';
import type { BondLite } from './OperatorsBrowser';

export interface StratRow {
  img?: string | null;
  id: string; name: string; initiator: string | null; hp: number | null; bandType: string | null; skillType: string | null;
  cost: number | null; avail: string | null; effect: string; bonds: string[]; inactive: number; unlock: string | null;
}

export default function StrategiesBrowser({ season, rows, bonds }: { season: string; rows: StratRow[]; bonds: BondLite[] }) {
  const [q, setQ] = useState('');
  const [bt, setBt] = useState('');
  const [st, setSt] = useState('');
  const [bond, setBond] = useState('');
  const [lim, setLim] = useState<'all' | 'yes' | 'no'>('all');
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const bandTypes = [...new Set(rows.map((r) => r.bandType ?? ''))].filter(Boolean);
  const skillTypes = [...new Set(rows.map((r) => r.skillType ?? ''))].filter(Boolean);
  const list = rows.filter((r) => (!bt || r.bandType === bt) && (!st || r.skillType === st) && (!bond || r.bonds.includes(bond))
    && (lim === 'all' || (lim === 'yes') === r.inactive > 0)
    && (includesCI(r.name, q) || includesCI(r.initiator, q) || includesCI(r.effect, q)));
  return (
    <div>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="策略名 / 发起人 / 效果关键词" />
        <Seg label="类型" value={bt} onChange={setBt} options={[{ v: '', label: '全部' }, ...bandTypes.map((x) => ({ v: x, label: BAND_TYPE_LABEL[x] ?? x }))]} />
        {skillTypes.length > 0 && <Seg label="技能" value={st} onChange={setSt} options={[{ v: '', label: '全部' }, ...skillTypes.map((x) => ({ v: x, label: SKILL_TYPE_LABEL[x] ?? x }))]} />}
        <Select label="关联盟约" value={bond} onChange={setBond} options={[{ v: '', label: '全部' }, ...bonds.map((b) => ({ v: b.id, label: b.name }))]} />
        <Seg label="有禁用模式" value={lim} onChange={setLim} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '有' }, { v: 'no', label: '无' }]} />
      </FilterBar>
      <ResultCount n={list.length} total={rows.length} />
      <div className="overflow-x-auto border border-line bg-panel">
        <table className="tbl min-w-[860px]">
          <thead><tr><th>策略</th><th>发起人</th><th className="text-right">初始生命</th><th>类型</th><th>技能</th><th className="text-right">消耗</th><th>效果</th><th>关联盟约</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap"><Link href={href.strat(season, r.id)} className="inline-flex items-center gap-2 hover:text-accent">{/* eslint-disable-next-line @next/next/no-img-element */}{r.img ? <img src={r.img} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 bg-panel2" /> : null}{r.name}</Link>{r.inactive > 0 && <span className="ml-1 border border-warn/60 px-1 text-[10px] text-warn" title="部分模式中不可用">限</span>}</td>
                <td className="whitespace-nowrap text-muted">{r.initiator ?? '—'}</td>
                <td className="num text-right">{r.hp ?? '—'}</td>
                <td className="whitespace-nowrap text-xs">{r.bandType ? BAND_TYPE_LABEL[r.bandType] ?? r.bandType : '—'}</td>
                <td className="whitespace-nowrap text-xs">{r.skillType ? SKILL_TYPE_LABEL[r.skillType] ?? r.skillType : <span className="text-dim">未收录</span>}{r.avail && <div className="text-[10px] text-dim">{r.avail}</div>}</td>
                <td className="num text-right">{r.cost ?? '—'}</td>
                <td className="max-w-md whitespace-pre-line text-xs text-muted">{r.effect}</td>
                <td><div className="flex flex-wrap gap-1">{r.bonds.map((b) => <span key={b} className="border border-line2 px-1 text-[10px] text-muted">{bmap.get(b)?.name ?? b}</span>)}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}