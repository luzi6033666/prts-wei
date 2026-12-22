'use client';
import { useMemo, useState } from 'react';
import { canUpgrade, isUsedUp, type Gear, type GearInfo } from '@/lib/builder';
import { tierLabel } from '@/lib/format';
import { hitKw } from '@/lib/nicknames';
import type { Operator } from '@/lib/schema';
import { SearchBox, Seg } from './filters';

export function GearIcon({ img, size = 32 }: { img?: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return img ? <img src={img} alt="" loading="lazy" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />
    : <span aria-hidden="true" className="shrink-0 rounded-[var(--r-sm)] bg-panel2" style={{ width: size, height: size }} />;
}

/** 给某人选装备, in the place of the operator list. */
export default function BuilderGear({ op, slots, list, equip, img, kw, bondName, onChange, onDone }: {
  op: Operator; slots: number; list: Gear[]; equip: ReadonlyMap<string, GearInfo>; img?: Record<string, string>; kw?: Record<string, string>;
  bondName: (id: string) => string | undefined; onChange: (l: Gear[]) => void; onDone: () => void;
}) {
  const [q, setQ] = useState('');
  const [tier, setTier] = useState(0);
  const all = useMemo(() => [...equip.values()].filter((e) => !isUsedUp(e)).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name, 'zh')), [equip]);
  const iso = list.some((g) => equip.get(g.id)?.isomorph), full = list.length >= slots;
  const shown = all.filter((e) => (!tier || e.tier === tier) && (hitKw(kw?.[e.id] ?? e.name, q) || (!!q.trim() && (e.effect.base ?? '').includes(q.trim()))));
  /** the bond a piece adds beside 变形同构体 */
  const turns = (e: GearInfo) => (iso && e.isomorphBondId && !op.bondIds.includes(e.isomorphBondId) ? bondName(e.isomorphBondId) : undefined);
  const put = (i: number, g: Gear | null) => onChange(g ? list.map((x, k) => (k === i ? g : x)) : list.filter((_, k) => k !== i));
  return (
    <div id="builder-gear">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="min-w-0 truncate text-base font-semibold">给{op.name}选装备 <span className="num text-sm font-normal text-muted">{list.length}/{slots}</span></h2>
        <button type="button" id="builder-gear-done" className="btn ml-auto h-8 min-h-0 shrink-0 text-xs" onClick={onDone}>选好了</button>
      </div>
      {list.length > 0 && (
        <ul className="mb-3 space-y-1.5" id="builder-carried">
          {list.map((g, i) => { const e = equip.get(g.id)!, to = turns(e); return (
            <li key={i} className={'flex items-center gap-2 rounded-[var(--r-md)] border bg-panel p-1.5 ' + (g.adv ? 'border-accent/60' : 'border-line')}>
              <GearIcon img={img?.[g.id]} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{e.name}{to && <span className="ml-1.5 text-[11px] font-normal text-accent">算{to}</span>}</span>
                <span className="line-clamp-2 text-[11px] text-muted">{(g.adv && e.effect.advanced) || e.effect.base}</span>
              </span>
              {canUpgrade(e) && <button type="button" aria-pressed={g.adv} title={`进阶要 ${e.upgradeNum} 件合成`} onClick={() => put(i, { ...g, adv: !g.adv })} className={'h-8 shrink-0 rounded-[var(--r-sm)] border px-2 text-xs ' + (g.adv ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:border-field hover:text-ink')}>进阶</button>}
              <button type="button" aria-label={'取下：' + e.name} title="取下" onClick={() => put(i, null)} className="grid h-8 w-7 shrink-0 place-items-center text-dim hover:text-warn"><svg viewBox="0 0 12 12" width={10} height={10} aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" /></svg></button>
            </li>); })}
        </ul>
      )}
      {iso && <p className="mb-3 text-xs text-muted">带着变形同构体，旁边每件写着“算某某”的装备都会多算一个盟约。几件一起算是玩家说的，没实测过。</p>}
      <div className="mb-3 space-y-2">
        <SearchBox wide value={q} onChange={setQ} placeholder="装备名、拼音或效果" />
        <Seg label="阶" value={tier} onChange={setTier} options={[{ v: 0, label: '全部' }, ...[...new Set(all.map((e) => e.tier))].map((t) => ({ v: t, label: tierLabel(t) }))]} />
      </div>
      {full && <p className="mb-2 text-xs text-muted">装备格满了，先取下一件再换。</p>}
      <ul className="grid max-h-[min(60vh,620px)] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-1" id="builder-equip">
        {shown.map((e) => { const to = turns(e); return (
          <li key={e.id}>
            <button type="button" data-equip={e.id} disabled={full} onClick={() => onChange([...list, { id: e.id, adv: false }])} className="flex w-full items-center gap-2 rounded-[var(--r-md)] border border-line bg-panel p-1.5 text-left enabled:hover:border-field disabled:opacity-50">
              <GearIcon img={img?.[e.id]} />
              <span className="min-w-0">
                <span className="block truncate text-[13px]">{e.name} <span className="text-[11px] text-dim">{tierLabel(e.tier)} 阶</span>{to && <span className="ml-1.5 text-[11px] text-accent">算{to}</span>}</span>
                <span className="line-clamp-2 text-[11px] text-muted" title={e.effect.base ?? undefined}>{e.effect.base}</span>
              </span>
            </button>
          </li>); })}
      </ul>
      {!shown.length && <p className="text-sm text-muted">没有符合条件的装备。</p>}
    </div>
  );
}
