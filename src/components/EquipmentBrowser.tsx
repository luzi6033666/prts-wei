'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { href, tierLabel } from '@/lib/format';
import { FilterBar, ResultCount, Seg, Select, SearchBox, includesCI } from './filters';
import type { BondLite } from './OperatorsBrowser';

export interface EquipRow {
  id: string; name: string; tier: number; price: number | null; base: string | null; adv: string | null;
  theme: string | null; fuse: boolean; producers: number; hidden: boolean;
  img: string | null; // thumbnail path from assetPath() on the server
}

export default function EquipmentBrowser({ season, rows, bonds }: { season: string; rows: EquipRow[]; bonds: BondLite[] }) {
  const [q, setQ] = useState('');
  const [tier, setTier] = useState(0);
  const [theme, setTheme] = useState('');
  const [fuse, setFuse] = useState<'all' | 'yes' | 'no'>('all');
  const [prod, setProd] = useState<'all' | 'yes'>('all');
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const themes = [...new Set(rows.map((r) => r.theme).filter((x): x is string => !!x))];
  const list = rows.filter((r) => (!tier || r.tier === tier) && (!theme || (theme === '-' ? !r.theme : r.theme === theme))
    && (fuse === 'all' || (fuse === 'yes') === r.fuse) && (prod === 'all' || r.producers > 0)
    && (includesCI(r.name, q) || includesCI(r.base, q) || includesCI(r.adv, q)));
  return (
    <div>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="装备名 / 效果关键词" />
        <Seg label="等阶" value={tier} onChange={setTier} options={[{ v: 0, label: '全部' }, ...[1, 2, 3, 4, 5, 6].map((t) => ({ v: t, label: tierLabel(t) }))]} />
        <Select label="主题盟约（推测）" value={theme} onChange={setTheme} options={[{ v: '', label: '不限' }, { v: '-', label: '无主题' }, ...themes.map((t) => ({ v: t, label: bmap.get(t)?.name ?? t }))]} />
        <Seg label="可合成" value={fuse} onChange={setFuse} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '是' }, { v: 'no', label: '否' }]} />
        <Seg label="有干员产出" value={prod} onChange={setProd} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '是', title: '有干员特质会产出/引用该装备' }]} />
      </FilterBar>
      <ResultCount n={list.length} total={rows.length} />
      <div className="overflow-x-auto border border-line bg-panel">
        <table className="tbl min-w-[800px]">
          <thead><tr><th>装备</th><th>等阶</th><th className="text-right">售价</th><th>基础效果</th><th>进阶效果</th><th>主题盟约</th><th>标记</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap"><Link href={href.equip(season, r.id)} className="inline-flex items-center gap-2 hover:text-accent">{/* eslint-disable-next-line @next/next/no-img-element */}{r.img ? <img src={r.img} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 bg-panel2" /> : null}{r.name}</Link></td>
                <td className="num text-accent">{tierLabel(r.tier)}</td>
                <td className="num text-right">{r.price ?? '—'}</td>
                <td className="max-w-xs text-xs text-muted">{r.base ?? '—'}</td>
                <td className="max-w-xs text-xs text-muted">{r.adv ?? <span className="text-dim">同基础 / 无</span>}</td>
                <td className="text-xs">{r.theme ? bmap.get(r.theme)?.name ?? r.theme : <span className="text-dim">—</span>}</td>
                <td className="whitespace-nowrap text-[10px]">
                  {r.fuse && <span className="mr-1 border border-accent/60 px-1 text-accent">合成</span>}
                  {r.producers > 0 && <span className="mr-1 border border-line2 px-1 text-muted">干员产出 {r.producers}</span>}
                  {r.hidden && <span className="border border-accent2/60 px-1 text-accent2">商店隐藏</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
