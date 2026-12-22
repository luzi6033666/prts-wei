'use client';
import { useMemo } from 'react';
import { hitKw } from '@/lib/nicknames';
import { PROF_NAME, PROF_ORDER, href, tierLabel } from '@/lib/format';
import { Seg, Select, StickyFilters, includesCI, useFilters } from './filters';
import { BondChip, BondBlock } from './BondChip';
import { ProfIcon, ProfLabel } from './ProfIcon';

export interface OpRow {
  img?: string | null;
  /** search key, see hitKw */ kw: string;
  id: string; name: string; en: string | null; prof: string | null; profName: string | null; tier: number; rarity: number | null;
  bondIds: string[]; traitType: string | null; trait: string; stack: string[]; hasStack: boolean; special: boolean;
}
export interface BondLite { id: string; name: string; kind: string }

/**
 * Compact one-row-per-operator list. The search row is sticky; the filter panel is inline on md+ and a drawer on phones.
 */
export default function OperatorsBrowser({ season, rows, bonds }: { season: string; rows: OpRow[]; bonds: BondLite[] }) {
  const [f, set, clear] = useFilters({ q: '', prof: '', tier: 0, rarity: 0, bond: '', trait: '', stack: 'all', to: '' }, (k, v) => (
    k === 'prof' ? rows.some((r) => r.prof === v) : k === 'tier' ? rows.some((r) => r.tier === v) : k === 'rarity' ? rows.some((r) => r.rarity === v)
      : k === 'trait' ? rows.some((r) => r.traitType === v) : k === 'stack' ? v === 'yes' || v === 'no' : bonds.some((b) => b.id === v)));
  const { q, prof, tier, rarity, bond, trait: tt, stack, to: stackTarget } = f;
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const traitTypes = useMemo(() => [...new Set(rows.map((r) => r.traitType ?? ''))].filter(Boolean), [rows]);
  const profs = useMemo(() => PROF_ORDER.filter((p) => rows.some((r) => r.prof === p)), [rows]);
  const rarities = useMemo(() => [...new Set(rows.map((r) => r.rarity).filter((x): x is number => x !== null))].sort(), [rows]);

  const list = rows.filter((r) => (!prof || r.prof === prof) && (!tier || r.tier === tier) && (!rarity || r.rarity === rarity)
    && (!bond || r.bondIds.includes(bond)) && (!tt || r.traitType === tt)
    && (stack === 'all' || (stack === 'yes') === r.hasStack) && (!stackTarget || r.stack.includes(stackTarget))
    && (hitKw(r.kw, q) || includesCI(r.trait, q)));
  const active = [prof, tier, rarity, bond, tt, stack !== 'all', stackTarget].filter(Boolean).length;
  const bname = (id: string) => bmap.get(id)?.name ?? id;

  return (
    <div>
      <StickyFilters id="op-filters" q={q} onQ={set('q')} placeholder="干员名、外号、拼音或特质关键词" label="搜索干员" active={active} onClear={() => clear()} n={list.length} total={rows.length}>
        <Seg label="职业" value={prof} onChange={set('prof')} options={[{ v: '', label: '全部' }, ...profs.map((p) => ({ v: p, label: <span className="inline-flex items-center gap-1"><ProfIcon prof={p} size={12} />{PROF_NAME[p] ?? p}</span> }))]} />
        <Seg label="卫戍阶级" value={tier} onChange={set('tier')} options={[{ v: 0, label: '全部' }, ...[1, 2, 3, 4, 5, 6].map((t) => ({ v: t, label: tierLabel(t), title: '卫戍阶级（非星级）' }))]} />
        <Seg label="星级" value={rarity} onChange={set('rarity')} options={[{ v: 0, label: '全部' }, ...rarities.map((t) => ({ v: t, label: t + '★', title: '干员原本星级' }))]} />
        <Select label="盟约" value={bond} onChange={set('bond')} options={[{ v: '', label: '全部' }, ...bonds.map((b) => ({ v: b.id, label: (b.kind === 'core' ? '核心·' : '附加·') + b.name }))]} />
        <Select label="特质类型" value={tt} onChange={set('trait')} options={[{ v: '', label: '全部' }, ...traitTypes.map((t) => ({ v: t, label: t }))]} />
        <Seg label="叠层能力" value={stack} onChange={set('stack')} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '有', title: '特质含叠层组件' }, { v: 'no', label: '无' }]} />
        <Select label="叠层目标盟约" value={stackTarget} onChange={set('to')} options={[{ v: '', label: '不限' }, ...bonds.map((b) => ({ v: b.id, label: b.name }))]} />
      </StickyFilters>
      <ul className="stag mt-1 divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-panel md:mt-3">
        <li aria-hidden="true" className="hidden grid-cols-[2.5rem_9rem_4rem_2.5rem_17rem_1fr] items-center gap-x-2 bg-panel2 px-3 py-2 text-xs font-medium text-muted md:grid">
          <span>阶级</span><span>干员</span><span>职业</span><span>星级</span><span>盟约 · 叠层</span><span>卫戍特质</span>
        </li>
        {list.map((r) => (
          <li key={r.id}>
            <a href={href.op(season, r.id)} className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-2 px-3 py-2 hover:bg-panel2 md:grid-cols-[2.5rem_9rem_4rem_2.5rem_17rem_1fr]">
              <span className="tier justify-self-start">{tierLabel(r.tier)}</span>
              <span className="flex min-w-0 items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.img ? <img src={r.img} alt="" width={24} height={24} loading="lazy" className="th h-6 w-6" /> : <span className="th h-6 w-6" />}
                <span className="truncate text-ink">{r.name}{r.special && <span className="ml-1 text-[10px] text-accent2">特殊</span>}</span>
              </span>
              <ProfLabel prof={r.prof} name={r.profName} className="text-xs text-muted md:order-none" />
              <span className="num hidden text-xs text-dim md:block">{r.rarity ? r.rarity + '★' : ''}</span>
              <span className="col-start-2 col-end-4 truncate text-[11px] text-muted md:col-auto">
                <span className="inline-flex flex-wrap items-center gap-1 align-middle">
                  {r.bondIds.map((id) => { const b = bmap.get(id); return b ? <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} link={false} small /> : null; })}
                  {r.hasStack && <span className="inline-flex items-center gap-0.5 text-accent2" title={'叠层目标：' + (r.stack.length ? r.stack.map(bname).join('、') : '泛指（自身所属盟约等）')}>叠层→{r.stack.length ? r.stack.map((id) => { const b = bmap.get(id); return b ? <BondBlock key={id} id={id} name={b.name} kind={b.kind} size={16} /> : null; }) : '泛指'}</span>}
                </span>
              </span>
              <span className="hidden truncate text-xs text-muted md:block" title={r.trait}>{r.trait}</span>
            </a>
          </li>
        ))}
      </ul>
      {!list.length && <p className="mt-2 text-sm text-muted">没有符合条件的干员。</p>}
    </div>
  );
}