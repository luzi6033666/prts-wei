'use client';
import { useEffect, useMemo, useState } from 'react';
import { href } from '@/lib/format';
import type { PairsFile } from '@/app/derived-data/[season]/[file]/route';
import { BondChip } from './BondChip';
import { Skeleton } from './feedback';
import { FilterBar, Seg, Select } from './filters';

const ORDER = ['S', 'A', 'conditional', 'B', 'C', 'not_recommended'];
const TONE: Record<string, string> = { S: 'tg a', A: 'tg a', B: 'tg y', C: 'tg', conditional: 'tg y', not_recommended: 'tg w' };
const PAGE = 12;
type Pair = PairsFile['pairs'][number];

/**
 * Pair list loaded from /derived-data/<season>/pairs.json. Visitors usually come with one bond in mind, so the page
 * starts with “pick a bond”: with one picked, its partners are listed best first; with none, the pairs by grade.
 */
export default function CombosBrowser({ season }: { season: string }) {
  const [data, setData] = useState<PairsFile | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [grade, setGrade] = useState('');
  const [bond, setBond] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [moved, setMoved] = useState(false);   // only the pairs whose grade the latest update changed

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const g = p.get('grade');
    const b = p.get('bond'); if (b) setBond(b.startsWith('bond.') ? b : 'bond.' + b);
    // nothing asked for: open on the best grade rather than all six lists (about 13 screens on a phone)
    const m = p.get('moved') === '1'; setMoved(m);
    if (g && ORDER.includes(g)) setGrade(g); else if (!b && !m) setGrade('S');
    fetch('/derived-data/' + season + '/pairs.json')
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<PairsFile>; })
      .then(setData)
      .catch((e: unknown) => setErr(String(e)));
  }, [season]);
  useEffect(() => {
    if (!data) return;
    const p = new URLSearchParams();
    if (bond) p.set('bond', bond.slice(5));
    if (grade) p.set('grade', grade);
    if (moved) p.set('moved', '1');
    const s = p.toString();
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : '') + window.location.hash);
  }, [data, bond, grade, moved]);

  const bonds = useMemo(() => (data ? Object.entries(data.bonds).sort((a, b) => (a[1].k === b[1].k ? 0 : a[1].k === 'core' ? -1 : 1)) : []), [data]);
  if (err) return <p className="text-sm text-warn">组合数据加载失败：{err}</p>;
  if (!data) return <Skeleton rows={8} h={96} cols="lg:grid-cols-2" label="正在加载组合数据" />;

  const chip = (id: string) => { const b = data.bonds[id]; return b ? <BondChip season={season} id={id} name={b.n} kind={b.k} /> : <span className="num">{id}</span>; };
  const withBond = (p: Pair) => (!bond || p.a === bond || p.b === bond) && (!moved || !!p.pg);
  const nMoved = data.pairs.filter((p) => p.pg && (!bond || p.a === bond || p.b === bond)).length;
  const was = (p: Pair) => (p.pg === 'new' ? `${data.update}后新出现` : `${data.update}前 ${data.grades[p.pg!] ?? p.pg}`);
  const list = data.pairs.filter((p) => (!grade || p.g === grade) && withBond(p));
  const counts = Object.fromEntries(ORDER.map((g) => [g, data.pairs.filter((p) => p.g === g && withBond(p)).length]));
  const picked = bond ? data.bonds[bond] : undefined;
  // picking a bond shows all of its partners, whatever grade was being looked at
  const pick = (id: string) => { setBond(id); if (id) setGrade(''); };

  /** one pair; with a bond picked, the partner comes first and the picked bond is left out */
  const row = (p: Pair) => (
    <li key={p.a + p.b} id={(p.a + '-' + p.b).replace(/\./g, '_')} className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-xs sm:p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {picked ? chip(p.a === bond ? p.b : p.a) : <>{chip(p.a)}<span className="text-muted">+</span>{chip(p.b)}</>}
        <span className={TONE[p.g] ?? 'tg'}>{data.grades[p.g]}</span>
        <span className="num text-muted">评分 <b className="text-[13px] text-ink">{p.s.toFixed(1)}</b></span>
        {p.pg && data.update && <span className="text-[11px] text-dim" data-prev-grade={p.pg} title={p.ps !== undefined ? `${data.update}前评分 ${p.ps.toFixed(1)}` : undefined}>{was(p)}</span>}
        {!picked && <a href={href.bond(season, p.a) + '#analysis'} className="lnk ml-auto">核心盟约玩法 →</a>}
      </div>
      {(p.r.length > 0 || p.c.length > 0) && <ul className="mt-2 space-y-1 text-[13px] leading-relaxed text-muted">{p.r.map((x, i) => <li key={i}>{x}</li>)}{p.c.map((x, i) => <li key={'c' + i} className="text-warn">{x}</li>)}</ul>}
      {(p.bd.length > 0 || p.l.length > 0 || p.x.length > 0) && (
        <details className="mt-2">
          <summary className="cursor-pointer text-muted hover:text-ink">评分明细与联动</summary>
          <div className="mt-1 grid gap-2 md:grid-cols-2">
            <div className="text-muted">{p.bd.map(([l, v, d]) => <div key={l}>{l} +{v.toFixed(1)}：{d}</div>)}</div>
            <div className="text-muted">
              {p.l.map(([l, a, b, ev], i) => <div key={i} title={ev}>{l}：{a} → {b}</div>)}
              {p.x.map(([n, dir]) => <div key={n}>{n} 单向叠层（{dir}）</div>)}
            </div>
          </div>
        </details>
      )}
    </li>
  );
  const more = (key: string, n: number) => n > PAGE && (
    <button type="button" onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))} className="btn mt-3 w-full text-sm">
      {open[key] ? '收起' : '展开全部 ' + n + ' 组'}
    </button>
  );

  return (
    <div>
      <div className="mb-4" id="combos-pick">
        <div className="mb-2 text-sm font-medium">先选一个盟约，看它和谁搭</div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="核心盟约">
          {bonds.filter(([, b]) => b.k === 'core').map(([id, b]) => (
            <button key={id} type="button" aria-pressed={bond === id} onClick={() => pick(bond === id ? '' : id)}
              className={'rounded-[var(--r-md)] p-0.5 ' + (bond === id ? 'shadow-[0_0_0_2px_var(--color-accent)]' : 'hover:opacity-80')}>
              <BondChip season={season} id={id} name={b.n} kind={b.k} link={false} />
            </button>
          ))}
        </div>
      </div>
      <FilterBar>
        <Select label="盟约" value={bond} onChange={pick} options={[{ v: '', label: '不限' }, ...bonds.map(([id, b]) => ({ v: id, label: (b.k === 'core' ? '核心 ' : '附加 ') + b.n }))]} />
        <Seg label="分级" value={grade} onChange={setGrade} options={[{ v: '', label: '全部' }, ...ORDER.filter((g) => counts[g]).map((g) => ({ v: g, label: data.grades[g] + ' ' + counts[g] }))]} />
        {data.update && (nMoved > 0 || moved) && (
          <span id="combos-moved"><Seg label={data.update} value={moved ? 'moved' : ''} onChange={(v) => { setMoved(v === 'moved'); if (v === 'moved') setGrade(''); }}
            options={[{ v: '', label: '全部' }, { v: 'moved', label: '评级变了 ' + nMoved, title: `只看${data.update}后评级变了的组合` }]} /></span>
        )}
      </FilterBar>
      {picked ? (
        <section className="mt-6" id="combos-partners">
          <h2 className="mb-3 flex flex-wrap items-baseline gap-x-2 text-base font-semibold">【{picked.n}】和谁搭 <span className="num text-xs font-normal text-dim">{list.length} 组，评分从高到低</span>{picked.k === 'core' && <a href={'/' + season + '/guides/bonds/' + encodeURIComponent(bond.slice(5)) + '/'} className="lnk ml-auto text-sm font-normal">【{picked.n}】完整玩法 →</a>}</h2>
          {list.length > 0 && <ul className="stag grid gap-2 lg:grid-cols-2">{[...list].sort((a, b) => b.s - a.s).slice(0, open.picked ? undefined : PAGE).map(row)}</ul>}
          {more('picked', list.length)}
        </section>
      ) : ORDER.map((g) => {
        const rows = list.filter((p) => p.g === g);
        if (!rows.length) return null;
        return (
          <section key={g} className="mt-8">
            <h2 className="mb-3 text-base font-semibold">{data.grades[g]} <span className="num text-xs font-normal text-dim">{rows.length} 组</span></h2>
            <ul className="stag grid gap-2 lg:grid-cols-2">{(open[g] ? rows : rows.slice(0, PAGE)).map(row)}</ul>
            {more(g, rows.length)}
          </section>
        );
      })}
      {!list.length && <p className="text-sm text-muted">没有符合条件的组合。</p>}
    </div>
  );
}
