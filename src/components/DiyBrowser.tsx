'use client';
import { useMemo, useState } from 'react';
import { PROF_NAME, PROF_ORDER } from '@/lib/format';
import { normName } from '@/lib/nicknames';
import { BondChip } from './BondChip';
import { ResultCount, Seg, Select } from './filters';
import { ProfIcon, ProfLabel } from './ProfIcon';

export interface DiyRow {
  id: string; charId: string; name: string; en: string | null; prof: string; profName: string | null; position: string | null;
  bondIds: string[]; altBondIds: string[] | null; via: 'faction' | 'fallback'; system: boolean; nick: string[];
  powers: string; community: 'match' | 'split' | 'mismatch' | 'not-listed'; communityNote?: string; prts: boolean;
}
export interface DiyBond { id: string; name: string; kind: string }

const POS: Record<string, string> = { MELEE: '近战', RANGED: '远程' };

/** 自选候选：按盟约分组；搜索匹配正式名、英文代号与社区昵称（昵称规则同 nicknames.ts）。 */
export default function DiyBrowser({ season, rows, bonds }: { season: string; rows: DiyRow[]; bonds: DiyBond[] }) {
  const [q, setQ] = useState('');
  const [prof, setProf] = useState('');
  const [bond, setBond] = useState('');
  const [only, setOnly] = useState<'all' | 'disputed' | 'system'>('all');
  const bmap = useMemo(() => new Map(bonds.map((b) => [b.id, b])), [bonds]);
  const profs = PROF_ORDER.filter((p) => rows.some((r) => r.prof === p));
  const nq = normName(q);
  const list = rows.filter((r) => (!prof || r.prof === prof) && (!bond || r.bondIds.includes(bond))
    && (only === 'all' || (only === 'disputed' ? !!r.altBondIds : r.system))
    && (!nq || normName(r.name).includes(nq) || normName(r.en).includes(nq) || r.nick.some((n) => normName(n).includes(nq))));
  const groups = useMemo(() => {
    const m = new Map<string, DiyRow[]>();
    for (const r of list) for (const b of r.bondIds) m.set(b, [...(m.get(b) ?? []), r]);
    return [...m.entries()].sort((a, b) => (bmap.get(a[0])?.kind === 'core' ? 0 : 1) - (bmap.get(b[0])?.kind === 'core' ? 0 : 1) || b[1].length - a[1].length);
  }, [list, bmap]);
  const bondOpts = [...new Set(rows.flatMap((r) => r.bondIds))].map((id) => ({ v: id, label: bmap.get(id)?.name ?? id }));
  const chip = (id: string) => { const b = bmap.get(id); return b ? <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} /> : <span key={id} className="num">{id}</span>; };

  return (
    <div>
      <div className="sticky top-[var(--nav-h)] z-30 -mx-3 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur md:mx-0 md:px-0">
        <div className="flex items-center gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="干员名 / 英文代号 / 昵称（如 火陈、推王）" aria-label="搜索自选干员"
            className="min-w-0 flex-1 border border-line2 bg-panel px-3 py-1.5 text-sm text-ink outline-none placeholder:text-dim focus:border-accent md:max-w-sm" />
          <span className="ml-auto"><ResultCount n={list.length} total={rows.length} /></span>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-3 border border-line bg-panel/80 p-3 md:flex-row md:flex-wrap md:items-center md:gap-x-5">
        <Seg label="职业" value={prof} onChange={setProf} options={[{ v: '', label: '全部' }, ...profs.map((p) => ({ v: p, label: <span className="inline-flex items-center gap-1"><ProfIcon prof={p} size={12} />{PROF_NAME[p] ?? p}</span> }))]} />
        <Select label="盟约" value={bond} onChange={setBond} options={[{ v: '', label: '全部' }, ...bondOpts]} />
        <Seg label="只看" value={only} onChange={setOnly} options={[{ v: 'all', label: '全部' }, { v: 'disputed', label: '盟约存疑', title: '两种阵营匹配写法结果不同' }, { v: 'system', label: '系统特派', title: 'constData.systemCustomChar，无需持有' }]} />
      </div>
      {groups.length === 0 && <p className="mt-4 text-sm text-muted">没有匹配的候选。</p>}
      {groups.map(([b, rs]) => (
        <section key={b} className="mt-5">
          <h3 className="mb-2 flex items-center gap-2 text-sm">{chip(b)}<span className="num text-xs text-muted">{rs.length} 名</span>
            {bmap.get(b)?.kind !== 'core' && <span className="text-xs text-dim">没有可匹配的核心盟约时分配</span>}</h3>
          <div className="overflow-x-auto">
            <table className="tbl min-w-[720px]">
              <thead><tr><th>干员</th><th>职业</th><th>位置</th><th>盟约</th><th>阵营字段</th><th>昵称</th><th>备注</th></tr></thead>
              <tbody>
                {rs.map((r) => (
                  <tr key={r.id + b} id={r.charId}>
                    <td className="whitespace-nowrap"><span className="text-ink">{r.name}</span>{r.en && <span className="ml-1 text-[11px] text-dim">{r.en}</span>}</td>
                    <td className="whitespace-nowrap text-xs"><ProfLabel prof={r.prof} name={r.profName ?? PROF_NAME[r.prof] ?? r.prof} /></td>
                    <td className="whitespace-nowrap text-xs">{r.position ? POS[r.position] ?? r.position : '—'}</td>
                    <td className="whitespace-nowrap">{r.bondIds.map(chip)}</td>
                    <td className="num text-[11px] text-muted">{r.powers}</td>
                    <td className="text-xs">{r.nick.length ? r.nick.join('、') : <span className="text-dim">—</span>}</td>
                    <td className="text-xs">
                      {r.system && <span className="tg a mr-1" title="系统提供，无需持有">系统特派</span>}
                      {r.altBondIds && <span className="tg y mr-1" title={'另一种匹配写法（各级阵营字段都参与）的结果：' + r.altBondIds.map((x) => bmap.get(x)?.name ?? x).join('/')}>存疑：另一写法为 {r.altBondIds.map((x) => bmap.get(x)?.name ?? x).join('/')}</span>}
                      {r.community === 'match' && <span className="tg mr-1" title="与森空岛两张一图流（6467449、6456357）的名单一致（玩家经验）">社区名单一致</span>}
                      {r.community === 'split' && <span className="tg y mr-1" title="两张社区一图流说法不一，推导与其中一张一致（玩家经验）">{r.communityNote ?? '社区两图有分歧'}</span>}
                      {r.community === 'mismatch' && <span className="tg w mr-1" title="与两张社区一图流的名单都不一致（玩家经验）">{r.communityNote ?? '社区名单不一致'}</span>}
                      {!r.prts && !r.system && <span className="tg w" title="PRTS 无干员页面，可能未在国服实装">PRTS 无页面</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}