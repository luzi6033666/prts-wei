'use client';
import { useEffect, useMemo, useState } from 'react';
import { BondChip } from './BondChip';
import { FilterBar, ResultCount, SearchBox, Select, includesCI } from './filters';
import { ImpactLine, VersionChip, type ChipEra } from './VersionChip';

export interface CommunityRow {
  id: string; href: string; name: string; aliases: string[];
  /** 'guide' = written up as a full guide, 'partial' = guide with too few sources, null = summary only */
  guide: 'guide' | 'partial' | null;
  strategies: { id: string; name: string; img: string | null }[];
  bondIds: string[]; bondSrc: string; notModelled: string[];
  claims: number; sources: number; agreement: string | null;
  /** where the archetype's sources stand against the latest balance update (src/lib/eras.ts) */
  era: ChipEra;
  /** what the archetype names that the update changed, when it was written before (UpdateImpact.tsx impactBrief) */
  impact: string[] | null;
}

const FIRST = 12;

/** how many rows carry each key, most first */
function countBy(items: CommunityRow[], get: (it: CommunityRow) => string[]): [string, number][] {
  const n = new Map<string, number>();
  for (const it of items) for (const k of get(it)) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]);
}

/** 社区流派 list: one list filterable by strategy (分队) or bond, instead of a table plus a per-strategy index. */
export default function CommunityBrowser({ season, items, bonds, update = null }: { season: string; items: CommunityRow[]; bonds: Record<string, { n: string; k: string }>; update?: string | null }) {
  const [strat, setStrat] = useState('');
  const [bond, setBond] = useState('');
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const s = p.get('strategy'); if (s && items.some((it) => it.strategies.some((x) => x.id === 'strat.' + s))) setStrat('strat.' + s);
    const b = p.get('bond'); if (b && bonds['bond.' + b]) setBond('bond.' + b);
    const t = p.get('q'); if (t) setQ(t);
  }, [items, bonds]);
  useEffect(() => {
    const p = new URLSearchParams();
    if (strat) p.set('strategy', strat.slice(6));
    if (bond) p.set('bond', bond.slice(5));
    if (q.trim()) p.set('q', q.trim());
    const s = p.toString();
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''));
  }, [strat, bond, q]);

  const stratOpts = useMemo(() => {
    const name = new Map(items.flatMap((it) => it.strategies.map((s) => [s.id, s.name] as const)));
    return countBy(items, (it) => it.strategies.map((s) => s.id)).map(([id, n]) => ({ v: id, label: name.get(id) + '（' + n + '）' }));
  }, [items]);
  const bondOpts = useMemo(() => countBy(items, (it) => it.bondIds).filter(([b]) => bonds[b])
    .sort((a, b) => (bonds[a[0]].k === bonds[b[0]].k ? b[1] - a[1] : bonds[a[0]].k === 'core' ? -1 : 1))
    .map(([b, n]) => ({ v: b, label: (bonds[b].k === 'core' ? '核心·' : '附加·') + bonds[b].n + '（' + n + '）' })), [items, bonds]);

  const list = items.filter((it) => (!strat || it.strategies.some((s) => s.id === strat)) && (!bond || it.bondIds.includes(bond))
    && (!q.trim() || includesCI(it.name, q) || it.aliases.some((a) => includesCI(a, q)) || it.strategies.some((s) => includesCI(s.name, q)) || it.bondIds.some((b) => includesCI(bonds[b]?.n, q))));
  const filtered = !!(strat || bond || q.trim());
  const shown = filtered || all ? list : list.slice(0, FIRST);

  return (
    <div id="community-browser">
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="流派名、外号、策略" />
        <Select label="策略（分队）" value={strat} onChange={setStrat} options={[{ v: '', label: '不限' }, ...stratOpts]} />
        <Select label="包含盟约" value={bond} onChange={setBond} options={[{ v: '', label: '不限' }, ...bondOpts]} />
      </FilterBar>
      {filtered ? <ResultCount n={list.length} total={items.length} />
        : <div className="num mb-2 text-[11px] text-muted">共 {items.length} 个流派{!all && list.length > FIRST ? '，先列前 ' + FIRST + ' 个' : ''}</div>}
      {list.length === 0 ? <p className="text-sm text-muted">没有符合条件的流派。</p> : (
        <ul className="grid items-stretch gap-2 lg:grid-cols-2">
          {shown.map((it) => (
            <li key={it.id} id={it.id} data-community-row={it.id}>
              <a href={it.href} className="frame frame-hover group block h-full">
                <span className="flex h-full flex-col gap-1.5 p-3">
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-[15px] font-medium text-ink group-hover:text-accent">{it.name}</span>
                    {it.guide === 'guide' && <span className="tg a" title="已整理成完整攻略">攻略</span>}
                    {it.guide === 'partial' && <span className="tg y" title="来源或章节不足，达不到成套攻略的标准，只能当作打法线索参考">线索 / 不完整</span>}
                    <VersionChip era={it.era} label={update} />
                    <span className="num ml-auto text-xs text-muted">{it.claims} 条结论 · {it.sources} 个来源</span>
                  </span>
                  {it.strategies.length > 0 && (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {it.strategies.map((s) => <span key={s.id} className="inline-flex items-center gap-1">{s.img && <img src={s.img} alt="" loading="lazy" className="th" />}{s.name}</span>)}
                    </span>
                  )}
                  <span className="flex flex-wrap items-center gap-1" title={it.bondSrc || undefined}>
                    {it.bondIds.length ? it.bondIds.map((b) => bonds[b] ? <BondChip key={b} season={season} id={b} name={bonds[b].n} kind={bonds[b].k} link={false} small /> : null) : <span className="text-xs text-dim">盟约未标注</span>}
                    {it.notModelled.length > 0 && <span className="text-[11px] text-dim">（未计入引擎：{it.notModelled.join('、')}）</span>}
                  </span>
                  {it.agreement && <span className="line-clamp-1 text-xs text-dim">{it.agreement}</span>}
                  <ImpactLine label={update} names={it.impact} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {!filtered && list.length > FIRST && (
        <button type="button" onClick={() => setAll((v) => !v)} className="btn mt-3 w-full text-sm" id="community-more">
          {all ? '收起' : '展开全部 ' + list.length + ' 个流派'}
        </button>
      )}
    </div>
  );
}
