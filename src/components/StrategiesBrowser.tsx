'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { hitKw } from '@/lib/nicknames';
import { BAND_TYPE_LABEL, SKILL_TYPE_LABEL, href } from '@/lib/format';
import { Seg, Select, StickyFilters, includesCI, useFilters } from './filters';
import type { BondLite } from './OperatorsBrowser';
import { BondChip } from './BondChip';
import { GameText } from './ui';

/** circle-slash: banned in some modes */
export function LimitIcon({ title }: { title: string }) {
  return (
    <span className="inline-grid h-4 w-4 shrink-0 place-items-center text-warn" title={title} role="img" aria-label={title}>
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="8" cy="8" r="6" /><path d="M3.8 12.2l8.4-8.4" /></svg>
    </span>
  );
}

export interface StratRow {
  img?: string | null;
  /** search key, see hitKw */ kw: string;
  id: string; name: string; initiator: string | null; hp: number | null; bandType: string | null; skillType: string | null;
  cost: number | null; avail: string | null; effect: string; bonds: string[]; inactive: number; unlock: string | null;
}

export default function StrategiesBrowser({ season, rows, bonds }: { season: string; rows: StratRow[]; bonds: BondLite[] }) {
  const [f, set, clear] = useFilters({ q: '', type: '', skill: '', bond: '', limited: 'all' }, (k, v) => (
    k === 'type' ? rows.some((r) => r.bandType === v) : k === 'skill' ? rows.some((r) => r.skillType === v) : k === 'limited' ? v === 'yes' || v === 'no' : bonds.some((b) => b.id === v)));
  const { q, type: bt, skill: st, bond, limited: lim } = f;
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const bandTypes = [...new Set(rows.map((r) => r.bandType ?? ''))].filter(Boolean);
  const skillTypes = [...new Set(rows.map((r) => r.skillType ?? ''))].filter(Boolean);
  const list = rows.filter((r) => (!bt || r.bandType === bt) && (!st || r.skillType === st) && (!bond || r.bonds.includes(bond))
    && (lim === 'all' || (lim === 'yes') === r.inactive > 0)
    && (hitKw(r.kw, q) || includesCI(r.initiator, q) || includesCI(r.effect, q)));
  const active = [bt, st, bond, lim !== 'all'].filter(Boolean).length;
  return (
    <div>
      <StickyFilters id="strat-filters" q={q} onQ={set('q')} placeholder="策略名、拼音、发起人或效果关键词" label="搜索策略" active={active} onClear={() => clear()} n={list.length} total={rows.length}>
        <Seg label="类型" value={bt} onChange={set('type')} options={[{ v: '', label: '全部' }, ...bandTypes.map((x) => ({ v: x, label: BAND_TYPE_LABEL[x] ?? x }))]} />
        {skillTypes.length > 0 && <Seg label="技能" value={st} onChange={set('skill')} options={[{ v: '', label: '全部' }, ...skillTypes.map((x) => ({ v: x, label: SKILL_TYPE_LABEL[x] ?? x }))]} />}
        <Select label="关联盟约" value={bond} onChange={set('bond')} options={[{ v: '', label: '全部' }, ...bonds.map((b) => ({ v: b.id, label: b.name }))]} />
        <Seg label="有禁用模式" value={lim} onChange={set('limited')} options={[{ v: 'all', label: '不限' }, { v: 'yes', label: '有' }, { v: 'no', label: '无' }]} />
      </StickyFilters>
      <div className="mt-1 overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel md:mt-3">
        <table className="tbl tbl-stack tbl-stack-row sm:min-w-[860px]">
          <thead><tr><th>策略</th><th>发起人</th><th className="text-right">初始生命</th><th>类型</th><th>技能</th><th className="text-right">消耗</th><th>效果</th><th>关联盟约</th></tr></thead>
          <tbody className="stag">
            {list.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap"><Link href={href.strat(season, r.id)} className="inline-flex items-center gap-2 hover:text-accent">{/* eslint-disable-next-line @next/next/no-img-element */}{r.img ? <img src={r.img} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 rounded-[4px] bg-panel2" /> : null}{r.name}</Link>{r.inactive > 0 && <span className="ml-1 inline-flex align-middle"><LimitIcon title={'有 ' + r.inactive + ' 个模式禁用'} /></span>}</td>
                <td className="whitespace-nowrap text-muted">{r.initiator ?? '—'}</td>
                <td className="num sm:text-right" data-label="初始生命">{r.hp ?? '—'}</td>
                <td className="whitespace-nowrap text-xs">{r.bandType ? BAND_TYPE_LABEL[r.bandType] ?? r.bandType : '—'}</td>
                <td className="whitespace-nowrap text-xs">{r.skillType ? SKILL_TYPE_LABEL[r.skillType] ?? r.skillType : <span className="text-dim">未收录</span>}{r.avail && <div className="text-[10px] text-dim">{r.avail}</div>}</td>
                <td className="num sm:text-right" data-label="消耗">{r.cost ?? '—'}</td>
                <td className="max-w-md whitespace-pre-line text-xs text-muted max-sm:!block max-sm:!pr-3 max-sm:!py-1"><div className="max-sm:line-clamp-3"><GameText text={r.effect} /></div></td>
                <td className={r.bonds.length ? undefined : 'max-sm:!hidden'}><div className="flex flex-wrap gap-1">{r.bonds.map((b) => { const x = bmap.get(b); return x ? <BondChip key={b} season={season} id={b} name={x.name} kind={x.kind} link={false} small /> : <span key={b} className="num text-xs text-dim">{b}</span>; })}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="mt-2 text-sm text-muted">没有符合条件的策略。</p>}
    </div>
  );
}