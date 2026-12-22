'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { diyOperator, type CalcData } from '@/engine/diy';
import type { Operator } from '@/lib/schema';
import { calcQuery, decodeSquad, EMPTY_SQUAD, encodeSquad, gearBonds, gearCost, gearSlots, isDiy, MAX_SAVED, readSaved, refuses, setGear, squadCost, squadStates, suggest, withGear, without, writeSaved, type Gear, type GearInfo, type Saved, type Squad, type SquadRules } from '@/lib/builder';
import { tierLabel } from '@/lib/format';
import { reducedMotion, useReorder } from '@/lib/motion';
import { hitKw } from '@/lib/nicknames';
import { useRun } from '@/lib/run';
import { squadFromShot, type ShotSquad } from '@/lib/shotImport';
import { withoutBonds } from '@/lib/briefing';
import { BondChip } from './BondChip';
import BuilderGear, { GearIcon } from './BuilderGear';
import BuilderShot, { type ShotRead } from './BuilderShot';
import { CopyButton, Num, Skeleton } from './feedback';
import { SearchBox, Seg, Select } from './filters';
import { Prov } from './ui';

type Data = CalcData & { kw?: Record<string, string>; equipImg?: Record<string, string>; /** screenshots of this season can be read */ shot?: boolean };

const X = () => <svg viewBox="0 0 12 12" width={10} height={10} aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" /></svg>;
const Chevrons = () => <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5L8 4l4.5 4.5M3.5 12.5L8 8l4.5 4.5" /></svg>;
const Swap = () => <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d="M5 2.5v11M2.5 11 5 13.5 7.5 11M11 13.5v-11M8.5 5 11 2.5 13.5 5" /></svg>;

function Face({ img, size = 40 }: { img?: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return img ? <img src={img} alt="" loading="lazy" width={size} height={size} className="shrink-0 rounded-[var(--r-sm)] bg-panel2 object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-[var(--r-sm)] bg-panel2 text-dim" style={{ width: size, height: size }}><svg viewBox="0 0 16 16" width={size * 0.5} height={size * 0.5} fill="currentColor"><circle cx="8" cy="5.4" r="2.8" /><path d="M2.6 14c.4-3 2.6-4.6 5.4-4.6S13 11 13.4 14z" /></svg></span>;
}

/** 手动配队: put a squad together by hand and watch the bonds. Rules and counting: lib/builder.ts */
export default function Builder({ season }: { season: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [s, setS] = useState<Squad>(EMPTY_SQUAD);
  const [past, setPast] = useState<Squad[]>([]);
  const [lost, setLost] = useState(0);
  const [msg, setMsg] = useState('');
  const [to, setTo] = useState<'board' | 'deck'>('board');
  const [q, setQ] = useState('');
  const [tier, setTier] = useState(0);
  const [bond, setBond] = useState('');
  const [group, setGroup] = useState<'pool' | 'diy' | 'special'>('pool');
  const [saved, setSaved] = useState<Saved[]>([]);
  const [name, setName] = useState('');
  /** whose equipment is being picked; the operator list gives way to the equipment list */
  const [gearFor, setGearFor] = useState<string | null>(null);
  const [shot, setShot] = useState<(ShotSquad & Pick<ShotRead, 'cards' | 'crop'>) | null>(null);
  const run = useRun(season);
  const loaded = useRef(false);
  const touched = useRef(false);

  const rules: SquadRules = useMemo(() => ({ maxBoard: d?.season.constants.maxBoard ?? 8, maxDeck: d?.season.constants.maxDeck ?? 10, diyLimit: d?.diy?.rules.limitPerTier ?? {} }), [d]);
  const absent = useMemo(() => new Set([...(run?.view.absent ?? []), ...(run?.view.out ?? [])].map((b) => b.id)), [run]);
  const banned = useMemo(() => new Set((run?.view.banned ?? []).map((o) => o.id)), [run]);
  const full = useMemo(() => new Map<string, Operator>(d ? [...d.operators, ...(d.diy?.candidates ?? []).map((c) => diyOperator(d, c))].map((o) => [o.id, o]) : []), [d]);
  const equip = useMemo(() => new Map<string, GearInfo>((d?.equipment ?? []).map((e) => [e.id, e])), [d]);
  /** bonds and operators as this run has them: an absent bond counts for nobody */
  const here = useMemo(() => {
    if (!d) return { bonds: [], ops: new Map<string, Operator>() };
    const v = withoutBonds({ bonds: d.bonds, operators: [...full.values()] }, [...absent]);
    return { bonds: v.bonds, ops: new Map(v.operators.map((o) => [o.id, o])) };
  }, [d, full, absent]);

  useEffect(() => {
    let alive = true;
    fetch(`/calc-data/${season}.json`).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<Data>; })
      .then((x) => { if (alive) setD(x); }).catch((e: unknown) => { if (alive) setErr(String(e)); });
    setSaved(readSaved(season));
    return () => { alive = false; };
  }, [season]);
  // the squad in the link, once
  useEffect(() => {
    if (!d || loaded.current) return;
    loaded.current = true;
    const r = decodeSquad(new URLSearchParams(window.location.search), full, rules, equip);
    setS(r.squad); setLost(r.lost);
  }, [d, full, rules, equip]);
  useEffect(() => {
    if (!d || !loaded.current) return;
    const p = encodeSquad(s);
    // the first run of this effect still sees the empty squad: leave the link alone until something is on the board
    if (!p && !touched.current) return;
    window.history.replaceState(null, '', window.location.pathname + (p ? '?' + p : '') + window.location.hash);
  }, [s, d]);

  const geared = useMemo(() => withGear(s, here.ops, equip), [s, here, equip]);
  const states = useMemo(() => squadStates(s, geared, here.bonds), [s, geared, here]);
  const tips = useMemo(() => suggest(s, geared, here.bonds, rules, banned), [s, geared, here, rules, banned]);
  const gearPrice = useMemo(() => gearCost(s, equip), [s, equip]);
  const { cost, unpriced } = useMemo(() => squadCost(s, full), [s, full]);
  const boardRef = useReorder<HTMLUListElement>(s.board.join() + '|' + s.board.length);

  const latest = useRef(s); latest.current = s;
  const change = useCallback((next: Squad) => { const was = latest.current; touched.current = true; setPast((p) => [...p.slice(-49), was]); setS(next); setMsg(''); setLost(0); setGearFor((g) => (g && (next.board.includes(g) || next.deck.includes(g)) ? g : null)); }, []);
  const readShot = useCallback((x: ShotRead) => { const r = squadFromShot(x.result, full, rules, equip); change(r.squad); setShot({ ...r, cards: x.cards, crop: x.crop }); }, [full, rules, equip, change]);
  const shotFailed = useCallback((why: string) => { setShot(null); setMsg(why); }, []);

  if (err) return <p className="text-sm text-warn">干员数据加载失败：{err}。刷新再试一次。</p>;
  if (!d) return <Skeleton rows={6} h={96} cols="lg:grid-cols-2" label="正在加载干员数据" />;

  const undo = () => { const p = past[past.length - 1]; if (p) { setS(p); setPast(past.slice(0, -1)); setMsg(''); setGearFor(null); setShot(null); } };
  const inTeam = (id: string) => s.board.includes(id) || s.deck.includes(id);
  const drop = (id: string) => change(without(s, id));
  const add = (id: string, where = to) => {
    const base = where === 'board' ? { ...s, deck: s.deck.filter((x) => x !== id) } : s;
    const no = refuses(base, id, where, full, rules);
    if (no) { setMsg((full.get(id)?.name ?? '') + '：' + no); return; }
    change({ ...base, [where]: [...base[where], id] });
  };
  const move = (id: string) => {
    const from = s.board.includes(id) ? 'board' : 'deck', dest = from === 'board' ? 'deck' : 'board';
    const base = { ...s, [from]: s[from].filter((x) => x !== id) };
    const no = refuses(base, id, dest, full, rules);
    if (no) { setMsg(no); return; }
    change({ ...base, [dest]: [...base[dest], id] });
  };
  const elite = (id: string) => change(setGear({ ...s, elite: s.elite.includes(id) ? s.elite.filter((x) => x !== id) : [...s.elite, id] }, id, s.gear[id] ?? [], full));
  const goTo = (sel: string) => requestAnimationFrame(() => { const el = document.querySelector(sel); if (el && window.innerWidth < 1280) el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' }); });
  const pickGear = (id: string) => { setGearFor(id); goTo('#builder-pick'); };

  const bondOf = new Map(d.bonds.map((b) => [b.id, b]));
  const chip = (id: string, extra?: string, off = false) => { const b = bondOf.get(id); return b && <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} small link={false} extra={extra} off={off} />; };
  const list = [...full.values()].filter((o) => (group === 'diy' ? isDiy(o.id) : group === 'special' ? o.isSpecial : !o.isSpecial && !isDiy(o.id))
    && (!tier || o.tier === tier) && (!bond || o.bondIds.includes(bond))
    && (hitKw(d.kw?.[o.id] ?? o.name, q) || (!!q.trim() && o.bondIds.some((b) => hitKw(d.kw?.[b], q)))))
    .sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name, 'zh'));
  const live = states.filter((x) => x.count > 0).sort((a, b) => Number(b.active) - Number(a.active) || a.missing - b.missing || b.distinct - a.distinct);
  const on = live.filter((x) => x.active).length;
  const badOps = [...s.board, ...s.deck].filter((id) => banned.has(id));
  const toCalc = calcQuery(s, states, full, equip);
  const deckBonds = d.bonds.filter((b) => b.activation.condition === 'BOARD_AND_DECK').map((b) => b.name);
  const hasSpecial = d.operators.some((o) => o.isSpecial);

  const unit = (id: string, where: 'board' | 'deck') => {
    const o = full.get(id)!, el = s.elite.includes(id), bad = banned.has(id), mine: Gear[] = s.gear[id] ?? [], slots = gearSlots(o, el);
    const more = gearBonds(mine, o.bondIds, equip);
    return (
      <li key={id} data-k={id} data-unit={id} className={'enter min-w-0 rounded-[var(--r-md)] border bg-panel p-1.5 ' + (bad ? 'border-warn/60' : el ? 'border-accent/60' : 'border-line')}>
        <div className="flex items-center gap-2">
        <Face img={d.opImg?.[id]} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium" title={o.name}>{o.name}</div>
          <div className="truncate text-[11px] text-muted">{tierLabel(o.tier)} 阶{isDiy(id) ? '，自选' : ''}{el ? '，精锐' : ''}{bad && <span className="text-warn">，这局禁用</span>}</div>
        </div>
        <span className="flex shrink-0 text-dim">
          <button type="button" aria-pressed={el} aria-label={'精锐：' + o.name} title={el ? '改回普通' : '算作精锐'} onClick={() => elite(id)} className={'grid h-8 w-7 place-items-center ' + (el ? 'bg-accent/10 text-accent' : 'hover:text-ink')}><Chevrons /></button>
          <button type="button" aria-label={(where === 'board' ? '放到整备区：' : '放到战场：') + o.name} title={where === 'board' ? '放到整备区' : '放到战场'} onClick={() => move(id)} className="grid h-8 w-7 place-items-center hover:text-ink"><Swap /></button>
          <button type="button" aria-label={'移出：' + o.name} title="移出" onClick={() => drop(id)} className="grid h-8 w-7 place-items-center hover:text-warn"><X /></button>
        </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1" data-gear={mine.length}>
          {Array.from({ length: slots }, (_, i) => { const g = mine[i], e = g && equip.get(g.id); return (
            <button key={i} type="button" onClick={() => pickGear(id)} title={e ? `${e.name}${g.adv ? '（进阶）' : ''}：${(g.adv && e.effect.advanced) || e.effect.base}` : '选装备'} aria-label={e ? `${o.name}的装备：${e.name}${g.adv ? '，进阶' : ''}` : `给${o.name}选装备`}
              className={'grid h-8 w-8 place-items-center rounded-[var(--r-sm)] border ' + (g?.adv ? 'border-accent bg-accent/10' : g ? 'border-line bg-panel2 hover:border-field' : 'border-dashed border-line2 text-dim hover:border-field hover:text-ink')}>
              {g ? <GearIcon img={d.equipImg?.[g.id]} size={26} /> : <svg viewBox="0 0 12 12" width={10} height={10} aria-hidden="true"><path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>}
            </button>); })}
          {more.length > 0 && <span className="ml-1 flex flex-wrap items-center gap-1 text-[11px] text-muted">另算{more.map((b) => chip(b, undefined, absent.has(b)))}</span>}
        </div>
      </li>
    );
  };
  const save = () => {
    const title = name.trim() || live.filter((x) => x.active && x.kind === 'core').map((x) => x.name).join('') || '未命名';
    const next = [{ name: title, q: encodeSquad(s), t: Date.now() }, ...saved.filter((x) => x.name !== title)].slice(0, MAX_SAVED);
    if (writeSaved(season, next)) { setSaved(next); setName(''); setMsg(`已存为“${title}”`); } else setMsg('浏览器不让保存，可以复制链接留着');
  };
  const del = (x: Saved) => { const next = saved.filter((y) => y !== x); writeSaved(season, next); setSaved(next); };

  return (
    <div id="builder" className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,500px)]">
      <div className="min-w-0 space-y-4">
        <section className="frame p-3 sm:p-4" aria-label="战场">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="text-base font-semibold">战场 <span className="num text-sm font-normal text-muted" id="builder-count">{s.board.length}/{rules.maxBoard}</span></h2>
            <span className="text-[13px] text-muted">购买资金 <b className="text-ink"><Num v={cost} /></b>{unpriced > 0 && `，另有 ${unpriced} 名没有标价`}{gearPrice > 0 && <>，装备 <b className="text-ink"><Num v={gearPrice} /></b></>}</span>
            <span className="ml-auto flex flex-wrap gap-1.5">
              {d.shot && <BuilderShot season={season} onRead={readShot} onFail={shotFailed} />}
              <button type="button" className="btn h-8 min-h-0 text-xs disabled:opacity-40" id="builder-undo" disabled={!past.length} onClick={undo}>撤销</button>
              <button type="button" className="btn h-8 min-h-0 text-xs disabled:opacity-40" id="builder-clear" disabled={!s.board.length && !s.deck.length} onClick={() => { change(EMPTY_SQUAD); setShot(null); }}>清空</button>
              {s.board.length > 0 && <CopyButton id="builder-copy" text={() => window.location.origin + window.location.pathname + '?' + encodeSquad(s)}>复制链接</CopyButton>}
            </span>
          </div>
          <ul ref={boardRef} className="grid gap-2 sm:grid-cols-2" id="builder-board">
            {s.board.map((id) => unit(id, 'board'))}
            {s.board.length < rules.maxBoard && <li><button type="button" onClick={() => document.getElementById('builder-pick')?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })} className="min-h-[54px] w-full rounded-[var(--r-md)] border border-dashed border-line2 px-3 text-xs text-muted hover:border-field hover:text-ink">{s.board.length ? `还能放 ${rules.maxBoard - s.board.length} 名，去选干员` : '在干员列表里点名字，就放到这里'}</button></li>}
          </ul>
          {(s.deck.length > 0 || to === 'deck') && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-medium">整备区 <span className="num font-normal text-muted">{s.deck.length}/{rules.maxDeck}</span> <span className="text-xs font-normal text-dim">{deckBonds.length > 0 && `只有${deckBonds.join('、')}会把整备区的人也算上`}</span></h3>
              <ul className="grid gap-2 sm:grid-cols-2" id="builder-deck">{s.deck.map((id) => unit(id, 'deck'))}</ul>
            </div>
          )}
          <p role="status" className="mt-2 text-xs text-warn empty:hidden" id="builder-msg">{msg || (lost > 0 ? `链接里有 ${lost} 名干员放不进来（不在当前名单，或超过人数上限）。` : badOps.length ? `${badOps.map((id) => full.get(id)?.name).join('、')} 在这局的禁用名单里。` : '')}</p>
        </section>

        {shot && (
          <section className="frame enter p-3 sm:p-4" aria-label="截图识别结果" id="builder-shot-result">
            <div className="mb-2 flex items-start gap-2">
              <p className="text-[13px]" role="status">从截图读到 <b className="num">{shot.people}</b> 名干员、<b className="num">{shot.pieces}</b> 件装备。{shot.left.length || shot.gaps.length ? '下面几处没放上来，要你看一下。' : '对照一下原图。'}</p>
              <button type="button" aria-label="收起识别结果" title="收起" onClick={() => setShot(null)} className="ml-auto grid h-7 w-7 shrink-0 place-items-center text-dim hover:text-ink"><X /></button>
            </div>
            {(shot.left.length > 0 || shot.gaps.length > 0) && (
              <ul className="mb-3 space-y-1.5 text-[13px]">
                {shot.left.map((x) => { const c = shot.crop(x.slot); return (
                  <li key={x.slot} className="flex items-center gap-2" data-shot-left={x.slot}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {c && <img src={c} alt="" width={45} height={65} className="shrink-0 rounded-[var(--r-sm)]" />}
                    <span>第 {x.slot > 4 ? 2 : 1} 排第 {(x.slot % 5) + 1} 名{x.id ? `（${full.get(x.id)?.name}）` : ''}：{x.why}{x.id ? `，这张${x.gear ? '和它的装备' : ''}没放上来。` : '，在干员列表里补上。'}</span>
                  </li>); })}
                {shot.gaps.filter((x) => s.board.includes(x.id)).map((x) => (
                  <li key={x.id + x.at}>{full.get(x.id)?.name}{x.at ? '右' : '左'}边的装备没认出来。<button type="button" className="lnk" data-shot-gap={x.id} onClick={() => pickGear(x.id)}>去补</button></li>
                ))}
              </ul>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shot.cards && <img src={shot.cards} alt="截图里的阵容" className="w-full max-w-[560px] rounded-[var(--r-md)]" />}
          </section>
        )}

        <section className="frame p-3 sm:p-4" aria-label="盟约">
          <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="text-base font-semibold">盟约</h2><Prov k="calc" /><span className="text-[13px] text-muted">激活 <b className="num text-ink" id="builder-active">{on}</b> 个</span>
            {absent.size > 0 && <span className="text-xs text-warn">已按本局去掉 {absent.size} 个用不了的盟约</span>}</div>
          {live.length === 0 ? <p className="text-sm text-muted">放上干员后，这里显示激活了哪些、还差几人。</p> : (
            <ul className="stag grid gap-x-6 gap-y-2 sm:grid-cols-2" id="builder-bonds">
              {live.map((x) => {
                const goal = x.active ? (x.kind === 'core' ? x.nextPhase : null) ?? x.required : x.required;
                const have = x.active && goal !== x.required ? x.distinct : x.count;
                return (
                  <li key={x.bondId} data-bond={x.bondId} data-active={x.active || undefined} title={x.note} className="min-w-0">
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className={x.active ? '' : 'opacity-70'}>{chip(x.bondId)}</span>
                      <span className={'ml-auto text-xs ' + (x.active ? 'text-conf-a' : 'text-muted')}>{x.active ? '已激活' : x.missing ? `还差 ${x.missing} 人` : '失效：只能有 1 名'}{x.active && goal > x.required ? `，${goal} 人还差 ${goal - x.distinct}` : ''}</span>
                      <span className="num w-9 text-right text-xs text-dim">{have}/{goal}</span>
                    </div>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-panel2" aria-hidden="true"><i className={'block h-full origin-left rounded-full transition-transform duration-300 ' + (x.active ? 'bg-accent' : 'bg-field')} style={{ transform: `scaleX(${Math.min(1, have / goal)})` }} /></span>
                  </li>
                );
              })}
            </ul>
          )}
          {live.some((x) => x.note?.includes('调和')) && <p className="mt-3 text-xs text-dim">【调和】给场上已有成员的核心盟约多算 1 人，但不算进 6 人效果。这是按原文理解的，没实测过。</p>}
        </section>

        {s.board.length > 0 && s.board.length < rules.maxBoard && (
          <section className="frame p-3 sm:p-4" aria-label="再加谁" id="builder-tips">
            <h2 className="mb-1 text-base font-semibold">再加谁</h2>
            <p className="mb-3 text-xs text-muted">只看加进来能多激活几个盟约，不看强度。{banned.size > 0 && '这局禁用的已经排除。'}</p>
            {tips.length === 0 ? <p className="text-sm text-muted">没有哪名干员能单独再凑出一个盟约。</p> : (
              <ul className="stag grid gap-2 sm:grid-cols-2">
                {tips.map((t) => { const o = full.get(t.id)!; return (
                  <li key={t.id}>
                    <button type="button" data-tip={t.id} onClick={() => add(t.id, 'board')} className="flex w-full items-center gap-2 rounded-[var(--r-md)] border border-line bg-panel p-1.5 pr-2 text-left hover:border-field">
                      <Face img={d.opImg?.[t.id]} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{o.name} <span className="text-[11px] font-normal text-dim">{tierLabel(o.tier)} 阶</span></span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted">
                          {t.on.length > 0 && <>激活{t.on.map((b) => chip(b))}</>}
                          {t.phase.map(([b, n]) => <span key={b} className="inline-flex items-center gap-1">{chip(b)}到 {n} 人</span>)}
                          {!t.on.length && !t.phase.length && t.near.length > 0 && <>{t.near.map((b) => chip(b))}只差 1 人</>}
                          {t.off.length > 0 && <span className="text-warn">会让{t.off.map((b) => bondOf.get(b)?.name).join('、')}失效</span>}
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-lg leading-none text-accent">+</span>
                    </button>
                  </li>); })}
              </ul>
            )}
          </section>
        )}

        <section className="frame p-3 sm:p-4" aria-label="保存和继续">
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="阵容名字" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && s.board.length) save(); }} placeholder="给这套起个名字" className="h-8 min-w-0 flex-1 border border-field bg-panel px-2.5 text-[13px]" />
            <button type="button" id="builder-save" disabled={!s.board.length} onClick={save} className="btn h-8 min-h-0 text-xs disabled:opacity-40">存到浏览器</button>
            {toCalc && <a id="builder-to-calc" className="lnk text-[13px]" href={`/${season}/calculator/?${toCalc}`}>{s.board.length < rules.maxBoard ? '让计算器补满' : '在计算器里看叠层'} →</a>}
          </div>
          {saved.length > 0 && (
            <ul className="mt-3 divide-y divide-line border-t border-line" id="builder-saved">
              {saved.map((x) => (
                <li key={x.name} className="enter flex items-center gap-2 py-1.5 text-[13px]">
                  <button type="button" className="min-w-0 flex-1 truncate text-left hover:text-accent" onClick={() => { const r = decodeSquad(new URLSearchParams(x.q), full, rules, equip); change(r.squad); setLost(r.lost); }}>{x.name}</button>
                  <span className="num text-xs text-dim">{new Date(x.t).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}</span>
                  <button type="button" aria-label={'删除：' + x.name} title="删除" onClick={() => del(x)} className="grid h-7 w-7 place-items-center text-dim hover:text-warn"><X /></button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section id="builder-pick" className="frame min-w-0 self-start p-3 sm:p-4 xl:!sticky xl:top-[calc(var(--nav-h)+12px)]" aria-label={gearFor ? '装备列表' : '干员列表'}>
        {gearFor && full.has(gearFor) ? (
          <BuilderGear key={gearFor} op={full.get(gearFor)!} slots={gearSlots(full.get(gearFor), s.elite.includes(gearFor))} list={s.gear[gearFor] ?? []} equip={equip} img={d.equipImg} kw={d.kw}
            bondName={(id) => bondOf.get(id)?.name} onChange={(l) => change(setGear(s, gearFor, l, full))} onDone={() => { const id = gearFor; setGearFor(null); goTo(`[data-unit="${id}"]`); }} />
        ) : <>
        <div className="mb-3 space-y-2">
          <SearchBox wide value={q} onChange={setQ} placeholder="干员名、外号、拼音或盟约" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Seg label="放到" value={to} onChange={setTo} options={[{ v: 'board', label: '战场' }, { v: 'deck', label: '整备区' }]} />
            <Seg label="名单" value={group} onChange={setGroup} options={[{ v: 'pool', label: '常规' }, ...(d.diy ? [{ v: 'diy' as const, label: '自选' }] : []), ...(hasSpecial ? [{ v: 'special' as const, label: '策略给的' }] : [])]} />
            <Seg label="阶" value={tier} onChange={setTier} options={[{ v: 0, label: '全部' }, ...[1, 2, 3, 4, 5, 6].map((t) => ({ v: t, label: tierLabel(t) }))]} />
            <Select label="盟约" value={bond} onChange={setBond} options={[{ v: '', label: '不限' }, ...d.bonds.map((b) => ({ v: b.id, label: b.name }))]} />
          </div>
          {group === 'diy' && <p className="text-xs text-dim">自选干员每阶最多带 {Object.values(rules.diyLimit)[0] ?? '?'} 名，算哪个盟约是推测的。</p>}
        </div>
        <ul className="grid max-h-[min(70vh,720px)] grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-2" id="builder-pool">
          {list.map((o) => {
            const has = inTeam(o.id), ban = banned.has(o.id);
            return (
              <li key={o.id}>
                <button type="button" data-op={o.id} aria-pressed={has} title={ban ? '这局禁用' : undefined} onClick={() => (has ? drop(o.id) : add(o.id))}
                  className={'flex w-full items-center gap-2 rounded-[var(--r-md)] border p-1 text-left ' + (has ? 'border-accent bg-accent/10' : 'border-line bg-panel hover:border-field') + (ban ? ' opacity-50' : '')}>
                  <Face img={d.opImg?.[o.id]} size={34} />
                  <span className="min-w-0">
                    <span className={'block truncate text-[13px] ' + (ban ? 'line-through decoration-warn' : '')}>{o.name}</span>
                    <span className="block truncate text-[11px] text-dim">{tierLabel(o.tier)} {o.bondIds.map((b) => bondOf.get(b)?.name).join(' ')}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {!list.length && <p className="text-sm text-muted">没有符合条件的干员。</p>}
        </>}
      </section>
    </div>
  );
}
