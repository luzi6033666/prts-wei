'use client';
import { useEffect, useMemo, useState } from 'react';
import { href } from '@/lib/format';
import type { PairsFile } from '@/app/derived-data/[season]/[file]/route';
import { BondChip } from './BondChip';
import { FilterBar, Seg, Select } from './filters';

const ORDER = ['S', 'A', 'conditional', 'B', 'C', 'not_recommended'];
const TONE: Record<string, string> = { S: 'tg a', A: 'tg a', B: 'tg y', C: 'tg', conditional: 'tg y', not_recommended: 'tg w' };
const PAGE = 30;

/** Pair list loaded from /derived-data/<season>/pairs.json; renders PAGE rows per grade until expanded. */
export default function CombosBrowser({ season }: { season: string }) {
  const [data, setData] = useState<PairsFile | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [grade, setGrade] = useState('');
  const [bond, setBond] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const g = p.get('grade'); if (g && ORDER.includes(g)) setGrade(g);
    const b = p.get('bond'); if (b) setBond(b);
    fetch('/derived-data/' + season + '/pairs.json')
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<PairsFile>; })
      .then(setData)
      .catch((e: unknown) => setErr(String(e)));
  }, [season]);

  const bonds = useMemo(() => (data ? Object.entries(data.bonds).sort((a, b) => (a[1].k === b[1].k ? 0 : a[1].k === 'core' ? -1 : 1)) : []), [data]);
  if (err) return <p className="text-sm text-warn">组合数据加载失败：{err}</p>;
  if (!data) return <p className="text-sm text-muted">正在加载组合数据…</p>;

  const chip = (id: string) => { const b = data.bonds[id]; return b ? <BondChip season={season} id={id} name={b.n} kind={b.k} /> : <span className="num">{id}</span>; };
  const list = data.pairs.filter((p) => (!grade || p.g === grade) && (!bond || p.a === bond || p.b === bond));
  const counts = Object.fromEntries(ORDER.map((g) => [g, data.pairs.filter((p) => p.g === g && (!bond || p.a === bond || p.b === bond)).length]));

  return (
    <div>
      <FilterBar>
        <Seg label="分级" value={grade} onChange={setGrade} options={[{ v: '', label: '全部' }, ...ORDER.filter((g) => counts[g]).map((g) => ({ v: g, label: data.grades[g] + ' ' + counts[g] }))]} />
        <Select label="包含盟约" value={bond} onChange={setBond} options={[{ v: '', label: '不限' }, ...bonds.map(([id, b]) => ({ v: id, label: (b.k === 'core' ? '核心·' : '附加·') + b.n }))]} />
      </FilterBar>
      {ORDER.map((g) => {
        const rows = list.filter((p) => p.g === g);
        if (!rows.length) return null;
        const shown = open[g] ? rows : rows.slice(0, PAGE);
        return (
          <section key={g} className="mt-6">
            <h2 className="mb-2 border-b border-line pb-1 text-base font-semibold">{data.grades[g]} <span className="num text-xs text-muted">{rows.length} 组</span></h2>
            <ul className="space-y-2">
              {shown.map((p) => (
                <li key={p.a + p.b} id={(p.a + '-' + p.b).replace(/\./g, '_')} className="border border-line bg-panel p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {chip(p.a)}<span className="text-muted">+</span>{chip(p.b)}
                    <span className={TONE[p.g] ?? 'tg'}>{data.grades[p.g]}</span>
                    <span className="num text-muted">评分 {p.s.toFixed(1)}</span>
                    <a href={href.bond(season, p.a) + '#analysis'} className="lnk ml-auto">核心盟约玩法 →</a>
                  </div>
                  {(p.r.length > 0 || p.c.length > 0) && <ul className="mt-2 list-disc space-y-0.5 pl-4 text-muted">{p.r.map((x, i) => <li key={i}>{x}</li>)}{p.c.map((x, i) => <li key={'c' + i} className="text-warn">{x}</li>)}</ul>}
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
              ))}
            </ul>
            {rows.length > PAGE && (
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [g]: !o[g] }))} className="mt-2 border border-line2 px-3 py-1 text-xs text-accent hover:border-accent">
                {open[g] ? '收起' : '展开全部 ' + rows.length + ' 组'}
              </button>
            )}
          </section>
        );
      })}
      {!list.length && <p className="text-sm text-muted">没有符合条件的组合。</p>}
    </div>
  );
}
