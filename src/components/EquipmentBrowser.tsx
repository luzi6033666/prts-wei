'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { hitKw } from '@/lib/nicknames';
import { href, tierLabel } from '@/lib/format';
import { Seg, Select, StickyFilters, includesCI, useFilters } from './filters';
import type { BondLite } from './OperatorsBrowser';
import { BondChip } from './BondChip';
import { GameText, Tag } from './ui';

export interface EquipRow {
  /** search key, see hitKw */ kw: string;
  id: string; name: string; tier: number; price: number | null; base: string | null; adv: string | null;
  theme: string | null; fuse: boolean; producers: number; hidden: boolean;
  img: string | null; // thumbnail path from assetPath() on the server
}

export default function EquipmentBrowser({ season, rows, bonds }: { season: string; rows: EquipRow[]; bonds: BondLite[] }) {
  const [f, set, clear] = useFilters({ q: '', tier: 0, theme: '', fuse: 'all', made: 'all' }, (k, v) => (
    k === 'tier' ? rows.some((r) => r.tier === v) : k === 'theme' ? v === '-' || rows.some((r) => r.theme === v) : v === 'yes' || (k === 'fuse' && v === 'no')));
  const { q, tier, theme, fuse, made: prod } = f;
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const themes = [...new Set(rows.map((r) => r.theme).filter((x): x is string => !!x))];
  const list = rows.filter((r) => (!tier || r.tier === tier) && (!theme || (theme === '-' ? !r.theme : r.theme === theme))
    && (fuse === 'all' || (fuse === 'yes') === r.fuse) && (prod === 'all' || r.producers > 0)
    && (hitKw(r.kw, q) || includesCI(r.base, q) || includesCI(r.adv, q)));
  const active = [tier, theme, fuse !== 'all', prod !== 'all'].filter(Boolean).length;
  return (
    <div>
      <StickyFilters id="equip-filters" q={q} onQ={set('q')} placeholder="装备名、拼音或效果关键词" label="搜索装备" active={active} onClear={() => clear()} n={list.length} total={rows.length}>
        <Seg label="等阶" value={tier} onChange={set('tier')} options={[{ v: 0, label: '全部' }, ...[1, 2, 3, 4, 5, 6].map((t) => ({ v: t, label: tierLabel(t) }))]} />
        <Select label="主题盟约（推测）" value={theme} onChange={set('theme')} options={[{ v: '', label: '不限' }, { v: '-', label: '无主题' }, ...themes.map((t) => ({ v: t, label: bmap.get(t)?.name ?? t }))]} />
        <Seg label="可合成" value={fuse} onChange={set('fuse')} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '是' }, { v: 'no', label: '否' }]} />
        <Seg label="有干员产出" value={prod} onChange={set('made')} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '是', title: '有干员特质会产出/引用该装备' }]} />
      </StickyFilters>
      <div className="mt-1 overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel md:mt-3">
        <table className="tbl tbl-stack tbl-stack-row sm:min-w-[800px]">
          <thead><tr><th>装备</th><th>等阶</th><th className="text-right">售价</th><th>基础效果</th><th>进阶效果</th><th>主题盟约</th><th>标记</th></tr></thead>
          <tbody className="stag">
            {list.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap"><Link href={href.equip(season, r.id)} className="inline-flex items-center gap-2 hover:text-accent">{/* eslint-disable-next-line @next/next/no-img-element */}{r.img ? <img src={r.img} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 rounded-[4px] bg-panel2" /> : null}{r.name}</Link></td>
                <td className="num text-accent">{tierLabel(r.tier)}</td>
                <td className="num sm:text-right" data-label="售价">{r.price ?? '—'}</td>
                <td className="max-w-xs text-xs text-muted max-sm:!block max-sm:!pr-3 max-sm:!py-1">{r.base ? <GameText text={r.base} /> : '—'}</td>
                <td className={'max-w-xs text-xs text-muted max-sm:!block max-sm:!pr-3 max-sm:!py-1' + (r.adv ? '' : ' max-sm:!hidden')} data-label="进阶">{r.adv ? <GameText text={r.adv} /> : <span className="text-dim" title="游戏数据里没有单独的进阶效果">—</span>}</td>
                <td className={'text-xs' + (r.theme && bmap.get(r.theme) ? '' : ' max-sm:!hidden')}>{r.theme && bmap.get(r.theme) ? <BondChip season={season} id={r.theme} name={bmap.get(r.theme)!.name} kind={bmap.get(r.theme)!.kind} link={false} small /> : <span className="text-dim">—</span>}</td>
                <td className={'text-xs' + (r.fuse || r.producers > 0 || r.hidden ? '' : ' max-sm:!hidden')}>
                  <span className="flex flex-wrap gap-1">
                  {r.fuse && <Tag tone="accent" title="可以和别的装备合成">合成</Tag>}
                  {r.producers > 0 && <Tag title={'有 ' + r.producers + ' 名干员的特质会产出或用到它'}>干员产出 {r.producers}</Tag>}
                  {r.hidden && <Tag tone="yellow" title="商店里不出现">商店隐藏</Tag>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="mt-2 text-sm text-muted">没有符合条件的装备。</p>}
    </div>
  );
}
