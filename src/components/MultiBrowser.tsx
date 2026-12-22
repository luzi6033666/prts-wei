'use client';
import { useMemo, useState } from 'react';
import { hitKw } from '@/lib/nicknames';
import { useReorder } from '@/lib/motion';
import { useRun } from '@/lib/run';
import { byFit, fitOf } from '@/lib/runFit';
import { FitLine, RunFitBar } from './RunFitBar';
import { BondChip } from './BondChip';
import { FilterBar, ResultCount, SearchBox, Seg, Select, useFilters } from './filters';
import { ImpactLine, VersionChip, type ChipEra } from './VersionChip';

export interface MultiCardData {
  /** search key: name, nicknames, its bonds and strategy (hitKw) */ kw: string;
  id: string; href: string; name: string; aliases: string[]; bondIds: string[];
  strat: { id: string; name: string; img: string | null } | null;
  conversion: boolean; claims: number;
  /** claims from posts after the latest balance update, and where the archetype's posts stand against it (src/lib/eras.ts) */
  claimsSince: number; era: ChipEra; impact: string[] | null;
  /** engine lineup: faces, typical stacks per round; null with the reason when there is none */
  lineup: { faces: { id: string; name: string; img: string | null }[]; stack: number; converted: boolean } | null;
  noLineup: string | null;
}

/** cards shown before “展开全部” when nothing is filtered */
const FIRST = 12;

/** 多盟约流派 list: filter by a bond, by conversion, or by name / nickname; each card opens the archetype's own page. */
export default function MultiBrowser({ season, items, bonds, update = null }: { season: string; items: MultiCardData[]; bonds: Record<string, { n: string; k: string }>; update?: string | null }) {
  const [f, set] = useFilters({ q: '', bond: '', conv: '' }, (k, v) => (k === 'bond' ? !!bonds['bond.' + v] : v === 'yes' || v === 'no'));
  const [all, setAll] = useState(false);
  const [only, setOnly] = useState(false);
  const { q, conv } = f, bond = f.bond && 'bond.' + f.bond;   // the URL says ?bond=egirShip

  // bonds that appear in at least one archetype, core first, then by how many archetypes use them
  const bondOpts = useMemo(() => {
    const n = new Map<string, number>();
    for (const it of items) for (const b of it.bondIds) n.set(b, (n.get(b) ?? 0) + 1);
    return [...n.entries()].filter(([b]) => bonds[b])
      .sort((a, b) => (bonds[a[0]].k === bonds[b[0]].k ? b[1] - a[1] : bonds[a[0]].k === 'core' ? -1 : 1))
      .map(([b, c]) => ({ v: b, label: (bonds[b].k === 'core' ? '核心·' : '附加·') + bonds[b].n + '（' + c + '）' }));
  }, [items, bonds]);
  const match = items.filter((it) => (!bond || it.bondIds.includes(bond))
    && (!conv || it.conversion === (conv === 'yes'))
    && hitKw(it.kw, q));
  const run = useRun(season);
  const fit = (it: MultiCardData) => fitOf(run, { bondIds: it.bondIds, ops: it.lineup?.faces });
  const ok = match.filter((it) => !fit(it).bonds.length);
  const list = byFit(only ? ok : match, fit);
  const ulRef = useReorder<HTMLUListElement>(list.map((it) => it.id).join());
  const filtered = !!(bond || conv || q.trim() || only);
  const shown = filtered || all ? list : list.slice(0, FIRST);
  const chip = (id: string) => { const b = bonds[id]; return b ? <BondChip key={id} season={season} id={id} name={b.n} kind={b.k} link={false} small /> : null; };

  return (
    <div id="multi-browser">
      <FilterBar>
        <SearchBox value={q} onChange={set('q')} placeholder="流派名、外号、拼音" />
        <Select label="包含盟约" value={bond} onChange={(v) => set('bond')(v.slice(5))} options={[{ v: '', label: '不限' }, ...bondOpts]} />
        <Seg label="转职" value={conv} onChange={set('conv')} options={[{ v: '', label: '全部' }, { v: 'yes', label: '要转职', title: '变形同构（大变）和森蚺（大丑）流派' }, { v: 'no', label: '不转职' }]} />
      </FilterBar>
      <RunFitBar season={season} run={run} only={only} onOnly={setOnly} ok={ok.length} total={match.length} />
      {filtered ? <ResultCount n={list.length} total={items.length} />
        : <div className="num mb-2 text-[11px] text-muted">共 {items.length} 个流派，{update ? `先按 ${update}后的结论条数排，再按总条数` : '按结论条数排'}{!all && list.length > FIRST ? '，先列前 ' + FIRST + ' 个' : ''}</div>}
      {list.length === 0 ? <p className="text-sm text-muted">没有符合条件的流派。</p> : (
        <ul ref={ulRef} className="stag grid items-stretch gap-2 lg:grid-cols-2">
          {shown.map((it) => (
            <li key={it.id} data-multi-card={it.id} data-k={it.id}>
              <a href={it.href} className="frame frame-hover group block h-full">
                <span className="flex h-full flex-col gap-2 p-3">
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-[15px] font-medium text-ink group-hover:text-accent">{it.name}</span>
                    {it.aliases.length > 0 && <span className="text-xs text-dim">又名 {it.aliases.join('、')}</span>}
                    <VersionChip era={it.era} label={update} />
                    <span className="num ml-auto text-xs text-muted">{it.claims} 条结论{update && it.claimsSince > 0 ? `，${update}后 ${it.claimsSince} 条` : ''}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1">
                    {it.bondIds.map(chip)}
                    {it.strat && <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <span className="text-dim">·</span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {it.strat.img && <img src={it.strat.img} alt="" loading="lazy" className="th" />}{it.strat.name}
                    </span>}
                  </span>
                  <FitLine fit={fit(it)} name={(b) => bonds[b]?.n ?? b} lineup="引擎阵容" />
                  <ImpactLine label={update} names={it.impact} />
                  {it.lineup ? (
                    <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="flex flex-wrap gap-0.5" aria-label="引擎阵容">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {it.lineup.faces.map((f, i) => f.img ? <img key={i} src={f.img} alt={f.name} title={f.name} loading="lazy" className="th" /> : null)}
                      </span>
                      <span>典型叠层 <b className="num text-ink">{it.lineup.stack}</b>/回合{it.lineup.converted && <span className="text-dim"> · 含转职</span>}</span>
                    </span>
                  ) : <span className="mt-auto text-xs text-dim">{it.noLineup ?? '引擎没有找到阵容'}</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {!filtered && list.length > FIRST && (
        <button type="button" onClick={() => setAll((v) => !v)} className="btn mt-3 w-full text-sm" id="multi-more">
          {all ? '收起' : '展开全部 ' + list.length + ' 个流派'}
        </button>
      )}
    </div>
  );
}
