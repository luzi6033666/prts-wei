'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BondChip } from './BondChip';
import { DeviceIcon } from './MapGrid';
import { GameText, Prov } from './ui';
import { ImpactLine, VersionChip, type ChipEra } from './VersionChip';
import { onRun, queryOf, readRun, saveBrief, startQuery, type RunPin } from '@/lib/run';
import { pinOfArchetype, pinOfFresh } from '@/lib/pinOf';
import { RunPinButton } from './RunPinButton';
import type { Brief, BriefLeader, BriefMap, BriefOp, StartData, StartArchetype, StartFresh, StartStrat } from '@/lib/start';

/**
 * 开局 decision flow, in the order the game asks: ① copy the run's briefing (mode, map, leader, 特训敌人, absent bonds,
 * banned operators) → ② pick a core bond → ③ see how the community plays it.
 * Honesty rules (same as the ban planner):
 *  - the site does not model which bonds/operators a run drops; the visitor copies them from the briefing;
 *  - the briefing summary is game data only (mode bond pool, maps and leaders a mode uses, HP per mode, ability text);
 *  - step ② only compares sets (which community-stacked additional bonds are still usable, members left): no score;
 *  - step ③ lists community archetypes (D) and strategies whose unpacked data names the bond (B), labelled as such;
 *  - community writing from before the latest balance update says so, with what the update changed that it relies on
 *    (the same chip and line as the 攻略 pages), and lineup names the update took out of the roster are struck.
 *  - step ③ leads with what players have written since the latest update (多盟约流派 with claims after it), then the
 *    reviewed archetypes, most of which were written before it.
 * State is mirrored into the URL (?mode=…&map=…&boss=…&foe=…&ban=…&op=…&core=…) so a setup can be shared or bookmarked,
 * and into 本局 (lib/run.ts), which the bar at the bottom of every page, the calculator and the guides read.
 */
/** a member's thumbnail for the 大盟约 cards (path resolved on the server) */
export interface Face { id: string; name: string; img: string }

const DAMAGE: Record<string, string> = { PHYSIC: '物理', MAGIC: '法术', ELEMENT: '元素', HEAL: '治疗', NO_DAMAGE: '无伤害' };
const fmt = (n: number) => n.toLocaleString('en-US');
const norm = (s: string) => s.replace(/[\s·•・“”"「」]/g, '').toLowerCase();
const tail = (id: string) => id.slice(id.indexOf('.') + 1);
const list = (v: string | null) => (v ?? '').split(',').filter(Boolean);

/** toggle button look shared by the briefing rows */
const pill = (on: boolean) => 'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[var(--r-md)] border px-2.5 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-35 '
  + (on ? 'border-accent bg-accent/10 font-medium text-ink' : 'border-line2 bg-panel text-muted enabled:hover:border-field enabled:hover:text-ink');
const tile = (on: boolean) => 'relative min-w-0 overflow-hidden rounded-[var(--r-md)] border transition-[opacity,border-color] disabled:cursor-not-allowed disabled:opacity-30 '
  + (on ? 'border-accent ring-2 ring-accent/50' : 'border-line enabled:hover:border-field');

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-t border-line py-3.5 first:border-t-0 first:pt-0 last:pb-0 md:grid-cols-[6.5rem_minmax(0,1fr)] md:gap-4">
      <div className="text-sm font-medium text-ink md:pt-1.5">{label}{hint && <div className="mt-0.5 text-[11px] font-normal leading-snug text-dim">{hint}</div>}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export default function StartFlow({ season, data, brief, faces = {} }: { season: string; data: StartData; brief: Brief; faces?: Record<string, Face[]> }) {
  const [mode, setMode] = useState<string | null>(null);
  const [map, setMap] = useState<string | null>(null);
  const [leader, setLeader] = useState<string | null>(null);
  const [foes, setFoes] = useState<Set<string>>(() => new Set());
  const [banned, setBanned] = useState<Set<string>>(() => new Set());      // absent bonds
  const [opBan, setOpBan] = useState<Set<string>>(() => new Set());        // banned operators
  const [core, setCore] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [ready, setReady] = useState(false);
  const bond = useMemo(() => new Map(data.bonds.map((b) => [b.id, b])), [data]);
  const bySlug = useMemo(() => new Map(data.bonds.map((b) => [b.slug, b.id])), [data]);
  const modeOf = useMemo(() => new Map(brief.modes.map((m) => [m.id, m])), [brief]);
  const mapOf = useMemo(() => new Map(brief.maps.map((m) => [m.id, m])), [brief]);
  const leaderOf = useMemo(() => new Map(brief.leaders.map((l) => [l.id, l])), [brief]);
  const opOf = useMemo(() => new Map(brief.ops.map((o) => [o.id, o])), [brief]);

  // restore from the URL or the current run (本局, lib/run.ts) once, then mirror every change back into both
  const lastQ = useRef('');
  const apply = useCallback((sp: URLSearchParams) => {
    setMode(brief.modes.find((x) => tail(x.id) === sp.get('mode'))?.id ?? null);
    setMap(brief.maps.find((x) => x.slug === sp.get('map'))?.id ?? null);
    setLeader(brief.leaders.find((x) => x.slug === sp.get('boss'))?.id ?? null);
    setFoes(new Set(list(sp.get('foe')).filter((t) => brief.foes.some((f) => f.type === t))));
    setBanned(new Set(list(sp.get('ban')).map((s) => bySlug.get(s)).filter((x): x is string => !!x)));
    setOpBan(new Set(list(sp.get('op')).map((s) => brief.ops.find((o) => o.slug === s)?.id).filter((x): x is string => !!x)));
    const c = bySlug.get(sp.get('core') ?? '');
    setCore(c && bond.get(c)?.kind === 'core' ? c : null);
  }, [bySlug, bond, brief]);
  useEffect(() => {
    apply(new URLSearchParams(startQuery(window.location.search, readRun(season))));
    setReady(true);
    // the run was ended from the bar, or changed in another tab
    return onRun(season, 'start', () => { const q = readRun(season)?.q ?? ''; if (q !== lastQ.current) apply(new URLSearchParams(q)); });
  }, [apply, season]);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (mode) p.set('mode', tail(mode));
    if (map) p.set('map', mapOf.get(map)!.slug);
    if (leader) p.set('boss', leaderOf.get(leader)!.slug);
    if (foes.size) p.set('foe', [...foes].join(','));
    if (banned.size) p.set('ban', [...banned].map((id) => bond.get(id)!.slug).join(','));
    if (opBan.size) p.set('op', [...opBan].map((id) => opOf.get(id)!.slug).join(','));
    if (core) p.set('core', bond.get(core)!.slug);
    const s = queryOf(p);
    lastQ.current = s;
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : '') + window.location.hash);
    const b = (id: string) => { const x = bond.get(id)!; return { id, name: x.name, kind: x.kind as string }; };
    const mm = mode ? modeOf.get(mode)! : null, mp = map ? mapOf.get(map)! : null, ld = leader ? leaderOf.get(leader)! : null;
    saveBrief(season, s, {
      mode: mm?.name ?? null,
      map: mp && { name: mp.code, href: `/${season}/maps/${encodeURIComponent(mp.slug)}/` },
      leader: ld && { name: ld.name, href: `/${season}/enemies/${encodeURIComponent(ld.slug)}/`, img: ld.img },
      foes: brief.foes.filter((f) => foes.has(f.type)).map((f) => f.name),
      absent: [...banned].map(b), out: mm ? data.bonds.filter((x) => !mm.bondIds.includes(x.id)).map((x) => b(x.id)) : [],
      banned: [...opBan].map((id) => { const o = opOf.get(id)!; return { id, name: o.name, img: o.img }; }), core: core ? b(core) : null,
    });
  }, [mode, map, leader, foes, banned, opBan, core, ready, bond, modeOf, mapOf, leaderOf, opOf, brief, data, season]);
  // picking a card answers step ②: go to the answer when it is off the screen (not when the pick came from the URL)
  const picked = useRef(false);
  useEffect(() => {
    const el = document.getElementById('sf-result');
    if (!picked.current || !core || !el) return;
    picked.current = false;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.6) return;
    el.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [core]);

  const m = mode ? modeOf.get(mode) ?? null : null;
  const pool = useMemo(() => new Set(m ? m.bondIds : data.bonds.map((b) => b.id)), [m, data]);
  const usable = (id: string) => pool.has(id) && !banned.has(id);
  const mapOk = (x: BriefMap) => !m || x.modeIds.includes(m.id);
  const leaderOk = (x: BriefLeader) => !m || m.id in x.hp;

  const pickMode = (id: string | null) => {
    setMode(id);
    const mm = id ? modeOf.get(id) : null;
    if (!mm) return;
    // drop what this mode cannot have: maps and leaders it never uses, bonds outside its pool
    if (map && !mapOf.get(map)!.modeIds.includes(mm.id)) setMap(null);
    if (leader && !(mm.id in leaderOf.get(leader)!.hp)) setLeader(null);
    setBanned((prev) => new Set([...prev].filter((b) => mm.bondIds.includes(b))));
    if (core && !mm.bondIds.includes(core)) setCore(null);
  };
  const toggleIn = <T,>(set: (f: (p: Set<T>) => Set<T>) => void, v: T) => set((prev) => { const n = new Set(prev); if (n.has(v)) n.delete(v); else n.add(v); return n; });
  const toggle = (id: string) => { toggleIn(setBanned, id); if (core === id && !banned.has(id)) setCore(null); };
  const resetBrief = () => { setMode(null); setMap(null); setLeader(null); setFoes(new Set()); setBanned(new Set()); setOpBan(new Set()); setQ(''); };
  const briefCount = (mode ? 1 : 0) + (map ? 1 : 0) + (leader ? 1 : 0) + foes.size + banned.size + opBan.size;

  const cores = data.bonds.filter((b) => b.kind === 'core');
  const adds = data.bonds.filter((b) => b.kind === 'additional');
  const notInPool = data.bonds.filter((b) => !pool.has(b.id));
  const multi = brief.modes.filter((x) => x.group === 'multi');
  const levels = brief.modes.filter((x) => x.group === 'level').sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
  const other = brief.modes.filter((x) => x.group === 'other');
  const lvSel = m?.group === 'level' ? m.id : '';

  // banned operators, matched in the archetypes' lineups by name or nickname
  const bannedNames = useMemo(() => new Set([...opBan].flatMap((id) => { const o = opOf.get(id); return o ? [o.name, ...o.nick].map(norm) : []; })), [opBan, opOf]);
  const nq = norm(q);
  const hits = nq ? brief.ops.filter((o) => !opBan.has(o.id) && (norm(o.name).includes(nq) || o.nick.some((n) => norm(n).includes(nq)))).slice(0, 8) : [];
  const addOp = (o: BriefOp) => { toggleIn(setOpBan, o.id); setQ(''); };

  // archetypes of a core bond: those not touched by the briefing first, then by number of sources
  const ofCore = (id: string) => data.archetypes.filter((a) => a.bondIds.includes(id))
    .map((a) => ({ a, hit: a.bondIds.some((b) => b !== id && !usable(b)) }))
    .sort((x, y) => Number(x.hit) - Number(y.hit) || y.a.sources - x.a.sources).map((x) => x.a);
  const freshOf = (id: string) => data.fresh.filter((f) => f.bondIds.includes(id))
    .map((f) => ({ f, hit: f.bondIds.some((b) => !usable(b)) })).sort((x, y) => Number(x.hit) - Number(y.hit)).map((x) => x.f);
  const outlook = cores.map((b, i) => {
    const strong = data.stacks[b.id] ?? [];
    const members = brief.ops.filter((o) => o.bondIds.includes(b.id));
    const state: 'ok' | 'pool' | 'absent' = !pool.has(b.id) ? 'pool' : banned.has(b.id) ? 'absent' : 'ok';
    return { b, i, strong, ok: strong.filter(usable), out: strong.filter((x) => !usable(x)), state, members: members.length, left: members.filter((o) => !opBan.has(o.id)).length, n: ofCore(b.id).length + freshOf(b.id).length };
  }).sort((x, y) => Number(y.state === 'ok') - Number(x.state === 'ok') || x.out.length - y.out.length || x.i - y.i);
  const sel = core ? outlook.find((o) => o.b.id === core && o.state === 'ok') ?? null : null;
  // one chip for the stacking posts behind the cards: all from before the update, all after, or both
  const stackEras = new Set(Object.values(data.stackNotes).map((n) => n.era));
  const stackEra: ChipEra = stackEras.size === 1 ? [...stackEras][0] : [...stackEras].some((e) => e !== 'current') ? 'mixed' : 'current';
  const selNote = sel ? data.stackNotes[sel.b.id] ?? null : null;
  const name = (id: string) => bond.get(id)?.name ?? id;
  const why = (id: string) => (pool.has(id) ? '这局缺席' : '这个模式没有');
  const bondHref = (id: string) => `/${season}/guides/bonds/${encodeURIComponent(bond.get(id)!.slug)}/`;
  const calcHref = (id: string) => {
    const p = new URLSearchParams({ bonds: id });
    if (mode) p.set('mode', tail(mode));
    if (banned.size) p.set('ban', [...banned].map((b) => bond.get(b)!.slug).join(','));
    if (opBan.size) p.set('op', [...opBan].map((o) => opOf.get(o)!.slug).join(','));
    return `/${season}/calculator/?` + p.toString().replace(/%2C/g, ',');
  };
  const banHref = () => {
    const p = new URLSearchParams();
    if (mode) p.set('mode', tail(mode));
    if (banned.size) p.set('ban', [...banned].map((id) => bond.get(id)!.slug).join(','));
    const s = p.toString().replace(/%2C/g, ',');
    return `/${season}/guides/ban/` + (s ? '?' + s : '');
  };

  const chipBtn = (id: string) => {
    const b = bond.get(id)!; const off = banned.has(id);
    return (
      <button key={id} type="button" data-ban={id} aria-pressed={off} onClick={() => toggle(id)} title={off ? '已标为缺席，再点一下取消' : '点一下标为这局缺席'}
        className={'rounded-[var(--r-sm)] text-[13px] transition-opacity ' + (off ? 'outline outline-1 outline-offset-1 outline-warn/70' : 'hover:opacity-80')}>
        <BondChip season={season} id={id} name={b.name} kind={b.kind} link={false} off={off} />
      </button>
    );
  };
  const L = leader ? leaderOf.get(leader) ?? null : null;
  const M = map ? mapOf.get(map) ?? null : null;
  const F = brief.foes.filter((f) => foes.has(f.type));

  return (
    <div id="start-flow">
      {/* ① briefing */}
      <section className="sec" aria-labelledby="sf-1">
        <div className="sec-h"><code>1</code><h2 id="sf-1">照着开局简报填</h2><small>简报上写了什么就点什么，没写或不确定的跳过</small></div>
        <div className="frame"><div className="p-4 sm:p-5">
          <Row label="模式" hint="决定能用哪些盟约、地图和领袖">
            <div className="flex flex-wrap items-center gap-1.5">
              {multi.map((x) => <button key={x.id} type="button" data-mode={x.id} aria-pressed={mode === x.id} className={pill(mode === x.id)} onClick={() => pickMode(mode === x.id ? null : x.id)}>{x.name}</button>)}
              <label className="inline-flex">
                <span className="sr-only">规程等级</span>
                <select id="sf-level" value={lvSel} onChange={(e) => pickMode(e.target.value || null)} className={pill(!!lvSel) + ' pr-1 outline-none'}>
                  <option value="">规程等级…</option>
                  {levels.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
              {other.map((x) => <button key={x.id} type="button" data-mode={x.id} aria-pressed={mode === x.id} className={pill(mode === x.id)} onClick={() => pickMode(mode === x.id ? null : x.id)}>{x.name}</button>)}
            </div>
            {m && <p className="mt-2 text-xs text-dim">这个模式有 <b className="num text-ink">{m.bondIds.length}</b> 个盟约{notInPool.length > 0 && <>，没有 {notInPool.map((b) => b.name).join('、')}</>}。</p>}
          </Row>
          <Row label="地图" hint={m ? '灰掉的这个模式不会出现' : undefined}>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
              {brief.maps.map((x) => (
                <button key={x.id} type="button" data-map={x.id} aria-pressed={map === x.id} disabled={!mapOk(x)} className={tile(map === x.id)}
                  title={'战场 ' + x.code + (x.devices.length ? '：' + x.devices.map((d) => d.name).join('、') : '') + (!mapOk(x) ? '（这个模式不会出现）' : '')} onClick={() => setMap(map === x.id ? null : x.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {x.img ? <img src={x.img} alt="" loading="lazy" decoding="async" className="block aspect-video w-full object-cover" /> : <span className="block aspect-video w-full bg-panel2" />}
                  <span className="num absolute bottom-0 left-0 rounded-tr-[var(--r-sm)] bg-black/65 px-1.5 text-[11px] leading-[18px] text-white">{x.code}</span>
                </button>
              ))}
            </div>
          </Row>
          <Row label="最终领袖" hint={m ? '灰掉的这个模式不会出场' : undefined}>
            <div className="grid grid-cols-5 gap-1.5 lg:grid-cols-10">
              {brief.leaders.map((x) => (
                <button key={x.id} type="button" data-leader={x.id} aria-pressed={leader === x.id} disabled={!leaderOk(x)} className={tile(leader === x.id) + ' flex flex-col items-center gap-1 bg-panel px-1 pb-1.5 pt-2 text-center'}
                  title={x.name + (!leaderOk(x) ? '（这个模式不会出场）' : '')} onClick={() => setLeader(leader === x.id ? null : x.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {x.img ? <img src={x.img} alt="" loading="lazy" width={40} height={40} className="h-10 w-10 rounded-[var(--r-sm)] object-cover" /> : <span className="h-10 w-10 rounded-[var(--r-sm)] bg-panel2" />}
                  <span className="line-clamp-2 w-full break-all text-[11px] leading-tight text-muted">{x.name.replace(/^假想敌：/, '')}</span>
                </button>
              ))}
            </div>
          </Row>
          <Row label="特训敌人">
            <div className="flex flex-wrap gap-1.5">
              {brief.foes.map((f) => (
                <button key={f.type} type="button" data-foe={f.type} aria-pressed={foes.has(f.type)} className={pill(foes.has(f.type)) + (f.img ? ' pl-1' : '')} title={f.desc} onClick={() => toggleIn(setFoes, f.type)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {f.img && <img src={f.img} alt="" loading="lazy" width={22} height={22} className="h-[22px] w-[22px] rounded-[4px] object-cover" />}
                  {f.name}
                </button>
              ))}
            </div>
          </Row>
          <Row label="缺席的盟约" hint="俗称 ban 位">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">{cores.filter((b) => pool.has(b.id)).map((b) => chipBtn(b.id))}</div>
              <div className="flex flex-wrap gap-1.5">{adds.filter((b) => pool.has(b.id)).map((b) => chipBtn(b.id))}</div>
            </div>
          </Row>
          <Row label="禁用干员">
            <div className="relative">
              <input id="sf-op-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="输入干员名或外号"
                onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); addOp(hits[0]); } }}
                className="h-8 w-full rounded-[var(--r-md)] border border-field bg-panel px-2.5 text-[13px] text-ink outline-none focus:border-accent sm:w-72" />
              {hits.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5" id="sf-op-hits">
                  {hits.map((o) => (
                    <button key={o.id} type="button" data-op={o.id} className={pill(false) + ' pl-1'} onClick={() => addOp(o)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {o.img && <img src={o.img} alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-[4px] object-cover" />}{o.name}
                    </button>
                  ))}
                </div>
              )}
              {opBan.size > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5" id="sf-op-banned">
                  {[...opBan].map((id) => opOf.get(id)).filter((o): o is BriefOp => !!o).map((o) => (
                    <button key={o.id} type="button" data-op-banned={o.id} className="inline-flex h-7 items-center gap-1.5 rounded-[var(--r-md)] border border-warn/50 bg-warn/5 pl-1 pr-2 text-[13px] text-ink" title="点一下取消禁用" aria-label={'取消禁用' + o.name} onClick={() => toggleIn(setOpBan, o.id)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {o.img && <img src={o.img} alt="" width={20} height={20} className="h-5 w-5 rounded-[4px] object-cover opacity-70" />}
                      <s className="decoration-warn">{o.name}</s>
                      <svg viewBox="0 0 12 12" width={10} height={10} aria-hidden="true" className="text-dim"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" /></svg>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Row>
        </div></div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-dim">
          <span>缺席 <b className="num text-ink" id="sf-ban-count">{banned.size}</b> 个盟约 · 禁用 <b className="num text-ink">{opBan.size}</b> 名干员</span>
          {briefCount > 0 && <button type="button" id="sf-reset" className="text-accent hover:underline" onClick={resetBrief}>清空简报</button>}
          <span>游戏数据里没有每局缺席和禁用的规则，这里不做预测，只按你填的算。</span>
        </p>
        {(L || M || F.length > 0) && <BriefSummary season={season} mode={m} leader={L} map={M} foes={F} />}
      </section>

      {/* ② */}
      <section className="sec" aria-labelledby="sf-2">
        <div className="sec-h"><code>2</code><h2 id="sf-2">选一个大盟约</h2><small><Prov k="exp" className="mr-1" />卡片上是社区常配的小盟约，用不了的越少越靠前 <VersionChip era={stackEra} label={data.label} /></small></div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5">
          {outlook.map((o) => (
            <button key={o.b.id} type="button" data-core={o.b.id} aria-pressed={core === o.b.id} disabled={o.state !== 'ok'}
              onClick={() => { picked.current = core !== o.b.id; setCore(core === o.b.id ? null : o.b.id); }}
              className={'flex min-w-0 flex-col gap-2 rounded-[var(--r-lg)] border p-3 text-left transition-colors ' + (o.state !== 'ok' ? 'cursor-not-allowed border-line opacity-40' : core === o.b.id ? 'border-accent bg-accent/10 shadow-[inset_0_3px_0_var(--color-accent)]' : 'border-line bg-panel hover:border-ink')}>
              <span className="flex items-center justify-between gap-2">
                <BondChip season={season} id={o.b.id} name={o.b.name} kind="core" link={false} />
                <span className="num shrink-0 text-[11px] text-dim">{o.state === 'ok' ? o.n + ' 种打法' : o.state === 'absent' ? '这局缺席' : '模式没有'}</span>
              </span>
              <span className="flex flex-wrap gap-1 text-xs">
                {o.strong.length === 0 && <span className="text-dim">语料中没有明确推荐</span>}
                {o.ok.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" link={false} small />)}
                {o.out.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" link={false} small off title={why(x)} />)}
              </span>
              {(faces[o.b.id]?.length ?? 0) > 0 && (
                <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1" title={'成员：' + faces[o.b.id].map((f) => f.name + (opBan.has(f.id) ? '（禁用）' : '')).join('、') + ' 等'}>
                  <span className="flex -space-x-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {faces[o.b.id].map((f) => <img key={f.id} src={f.img} alt="" loading="lazy" width={24} height={24} className={'h-6 w-6 rounded-full bg-panel2 object-cover ring-2 ring-[var(--color-panel)]' + (opBan.has(f.id) ? ' opacity-30 grayscale' : '')} />)}
                  </span>
                  {o.left < o.members && <span className="num whitespace-nowrap text-[11px] text-warn" data-members-left>成员 {o.left}/{o.members}</span>}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* ③ */}
      <section className="sec" aria-labelledby="sf-3" id="sf-result">
        <div className="sec-h"><code>3</code><h2 id="sf-3">{sel ? `【${sel.b.name}】怎么打` : '怎么打'}</h2>{sel && <small><Prov k="exp" className="mr-1" />社区流派，没实测过</small>}{sel && <a href="#sf-2" className="lnk ml-auto text-sm">换一个大盟约 ↑</a>}</div>
        {!sel ? (
          <p className="rounded-[var(--r-lg)] bg-panel2 px-4 py-3 text-sm text-muted">选好大盟约后，这里列出它的流派、几本停几回合、最终阵容和相关指令。</p>
        ) : (
          <div className="rise space-y-4" key={sel.b.id}>
            <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-muted">一般叠：</span>
                {selNote && <VersionChip era={selNote.era} label={data.label} />}
                {sel.strong.length === 0 && <span className="text-dim">语料中没有明确推荐</span>}
                {sel.ok.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" />)}
                {sel.out.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" off title={why(x)} />)}
                <a className="lnk ml-auto text-xs" href={bondHref(sel.b.id) + '#core-stacks'}>原帖引文 →</a>
              </div>
              <ImpactLine label={data.label} names={selNote?.impact ?? null} max={6} />
              {sel.out.length > 0 && <p className="mt-2 text-xs text-warn">常叠的 {sel.out.map(name).join('、')} 这局用不了。{sel.ok.length === 0 ? '社区常用的搭配一个都不剩，建议换一个大盟约。' : '可以改叠剩下的，或换一个大盟约。'}</p>}
              {sel.left < sel.members && <p className="mt-1 text-xs text-warn">{sel.b.name}的 {sel.members} 名成员里有 {sel.members - sel.left} 名被禁用。</p>}
            </div>

            {freshOf(sel.b.id).length > 0 && (
              <div id="sf-fresh">
                <h3 className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm font-medium text-ink">{data.label ? data.label + '后的玩法' : '多盟约玩法'}
                  <span className="text-[11px] font-normal text-muted">从{data.label ? '新帖' : '帖子'}里自动摘的，没人工复查；{data.label ? '新' : ''}结论多的在前</span>
                  <a className="lnk ml-auto text-xs font-normal" href={`/${season}/guides/multi/?bond=${encodeURIComponent(sel.b.slug)}`}>全部多盟约流派 →</a>
                </h3>
                <ul className="grid gap-2 md:grid-cols-2">
                  {freshOf(sel.b.id).slice(0, 6).map((f) => <FreshRow key={f.id} f={f} pin={pinOfFresh(season, data, f)} isNew={!!data.label} season={season} usable={usable} why={why} name={name} kindOf={(id) => bond.get(id)?.kind ?? 'additional'} coreId={sel.b.id} />)}
                </ul>
              </div>
            )}

            {data.label && freshOf(sel.b.id).length === 0 && (
              <p className="text-sm text-muted" id="sf-no-fresh">还没收录到【{sel.b.name}】在 {data.label}后的新玩法。<a className="lnk" href={`/${season}/guides/updates/`}>看新帖 →</a></p>
            )}

            <div>
              <h3 className="mb-2 text-sm font-medium text-ink">整理成文的流派<span className="ml-2 text-[11px] font-normal text-muted">用到【{sel.b.name}】的社区打法 · 节奏为各阶段的回合与本数</span></h3>
              {ofCore(sel.b.id).length === 0 ? <p className="text-sm text-dim">没有收录以它为核心的社区流派。</p> : (
                <ul className="space-y-2" id="sf-archetypes">
                  {ofCore(sel.b.id).map((a) => <ArchetypeRow key={a.id} a={a} pin={pinOfArchetype(season, data, a)} season={season} label={data.label} usable={usable} why={why} name={name} kindOf={(id) => bond.get(id)?.kind ?? 'additional'} bannedNames={bannedNames} coreId={sel.b.id} />)}
                </ul>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-muted"><Prov k="data" title="游戏数据：策略直接关联的盟约" />点名这个盟约的指令</div>
                {(data.declared[sel.b.id] ?? []).length
                  ? <div className="flex flex-wrap gap-1">{data.declared[sel.b.id].map((s) => <StratChip key={s.id} s={s} season={season} />)}</div>
                  : <span className="text-xs text-dim">游戏数据里没有指令点名它；上面流派里列的是玩家实际在用的指令。</span>}
              </div>
              <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
                <div className="mb-2 text-muted">继续</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <a className="lnk" href={bondHref(sel.b.id)}>引擎攻略与阵容 →</a>
                  <a className="lnk" id="sf-to-calc" href={calcHref(sel.b.id)}>用我的干员算阵容{banned.size + opBan.size > 0 ? '（带上缺席和禁用）' : ''} →</a>
                  <a className="lnk" href={`/${season}/bonds/${encodeURIComponent(sel.b.slug)}/`}>图鉴数据 →</a>
                  <a className="lnk" id="sf-to-ban" href={banHref()}>这局给的指令怎么挑 →</a>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function FreshRow({ f, pin, isNew, season, usable, why, name, kindOf, coreId }: { f: StartFresh; pin: RunPin; /** written since an update, as opposed to a season without one */ isNew: boolean; season: string; usable: (id: string) => boolean; why: (id: string) => string; name: (id: string) => string; kindOf: (id: string) => string; coreId: string }) {
  const hit = f.bondIds.filter((b) => !usable(b));
  return (
    <li data-fresh={f.id} className={'group relative flex flex-col gap-1.5 rounded-[var(--r-lg)] border bg-panel p-3 transition-colors hover:border-ink ' + (hit.length ? 'border-warn/40' : 'border-line')}>
        <span className="flex items-baseline gap-2">
          {/* the link covers the whole card; the pin button sits above it */}
          <a href={f.href} className="min-w-0 text-[15px] font-medium text-ink after:absolute after:inset-0 after:rounded-[var(--r-lg)] group-hover:text-accent">{f.name}</a>
          <span className="num ml-auto shrink-0 text-[11px] text-dim">{f.claims} 条{isNew ? '新' : ''}结论 · {f.latest.slice(5)}</span>
        </span>
        <span className="flex flex-wrap items-center gap-1">
          {f.bondIds.filter((b) => b !== coreId).map((b) => <BondChip key={b} season={season} id={b} name={name(b)} kind={kindOf(b)} link={false} small off={!usable(b)} title={!usable(b) ? why(b) : undefined} />)}
          {f.strategy && <span className="ml-1 inline-flex items-center gap-1 text-xs text-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {f.strategy.img && <img src={f.strategy.img} alt="" width={18} height={18} loading="lazy" className="th h-[18px] w-[18px]" />}{f.strategy.name}</span>}
          <RunPinButton season={season} pin={pin} className="relative z-[1] ml-auto" />
        </span>
        {hit.length > 0 && <span className="text-xs text-warn">{hit.map(name).join('、')} 这局用不了。</span>}
    </li>
  );
}

/** What the briefing means, from game data only: the leader's HP in this mode and ability text, the map's devices, the 特训敌人 types. */
function BriefSummary({ season, mode, leader, map, foes }: { season: string; mode: Brief['modes'][number] | null; leader: BriefLeader | null; map: BriefMap | null; foes: Brief['foes'] }) {
  const hp = leader && mode ? leader.hp[mode.id] : undefined;
  const coreHp = leader && mode ? leader.coreHp[mode.id] : undefined;
  return (
    <div id="sf-summary" className="mt-4">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-ink">这一局的情况<Prov k="data" title="游戏数据：模式、地图、领袖生命值与能力、特训敌人说明" /></div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {leader && (
          <div className="frame"><div className="p-3.5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {leader.img && <img src={leader.img} alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-[var(--r-sm)] object-cover" />}
              <div className="min-w-0">
                <a className="lnk font-medium" href={`/${season}/enemies/${encodeURIComponent(leader.slug)}/`}>{leader.name}</a>
                <div className="text-xs text-dim">{leader.damage.map((x) => DAMAGE[x] ?? x).join('、')}伤害</div>
              </div>
              <div className="ml-auto shrink-0 text-right">
                {hp !== undefined ? <><div className="num text-[17px] font-semibold text-ink">{fmt(hp)}</div><div className="text-[11px] text-dim">{mode!.name}生命值</div></>
                  : <div className="text-[11px] text-dim">选了模式<br />才有生命值</div>}
              </div>
            </div>
            <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed">
              {leader.abilities.map((a, i) => <li key={i} className="border-l-2 border-line2 pl-2"><GameText text={a} /></li>)}
            </ul>
            {leader.coreAbilities.length > 0 && (
              <details className="mt-2 text-[13px]">
                <summary className="cursor-pointer text-xs text-muted hover:text-ink">隐秘核心{coreHp !== undefined ? <span className="num"> · 生命值 {fmt(coreHp)}</span> : mode ? '（这个模式不会出现）' : ''}</summary>
                <ul className="mt-1.5 space-y-1.5 leading-relaxed">{leader.coreAbilities.map((a, i) => <li key={i} className="border-l-2 border-line2 pl-2"><GameText text={a} /></li>)}</ul>
              </details>
            )}
          </div></div>
        )}
        {map && (
          <a href={`/${season}/maps/${encodeURIComponent(map.slug)}/`} className="frame frame-hover block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {map.img && <img src={map.img} alt="" loading="lazy" className="block aspect-[16/7] w-full rounded-b-none object-cover" />}
            <div className="p-3.5">
              <div className="font-medium text-ink">战场 <span className="num">{map.code}</span></div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {map.devices.length === 0 && map.terrain.length === 0 && <span className="text-dim">没有装置和特殊地形</span>}
                {map.devices.map((d) => <span key={d.name} className="tg">{d.key && <DeviceIcon k={d.key} size={14} />}<span className="ml-1">{d.name}</span></span>)}
                {map.terrain.map((t) => <span key={t} className="tg">{t}</span>)}
              </div>
            </div>
          </a>
        )}
        {foes.length > 0 && (
          <div className="frame"><div className="p-3.5">
            <div className="mb-2 font-medium text-ink">特训敌人</div>
            <ul className="space-y-2.5 text-[13px]">
              {foes.map((f) => (
                <li key={f.type} className="flex gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {f.img ? <img src={f.img} alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded-[4px] object-cover" /> : <span className="h-7 w-7 shrink-0 rounded-[4px] bg-panel2" />}
                  <span className="min-w-0"><a className="lnk" href={`/${season}/enemies/#type-${f.type}`}>{f.name}</a><span className="block text-muted">{f.desc}</span></span>
                </li>
              ))}
            </ul>
          </div></div>
        )}
      </div>
    </div>
  );
}

function StratChip({ s, season }: { s: StartStrat; season: string }) {
  return (
    <a className="chip" href={`/${season}/strategies/${encodeURIComponent(s.slug)}/#analysis`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {s.img && <img src={s.img} alt="" width={20} height={20} loading="lazy" className="th h-5 w-5" />}{s.name}
    </a>
  );
}

function ArchetypeRow({ a, pin, season, label, usable, why, name, kindOf, bannedNames, coreId }: {
  a: StartArchetype; pin: RunPin; season: string; label: string | null; usable: (id: string) => boolean; why: (id: string) => string; name: (id: string) => string; kindOf: (id: string) => string; bannedNames: Set<string>; coreId: string;
}) {
  const others = a.bondIds.filter((b) => b !== coreId);
  const hit = others.filter((b) => !usable(b));
  const gone = a.lineup.filter((n) => bannedNames.has(norm(n)));
  const left = new Set(a.left);
  const base = `/${season}/guides/`;
  const primary = a.hasRun ? base + 'run/' + encodeURIComponent(a.slug) + '/' : base + 'community/' + encodeURIComponent(a.slug) + '/';
  return (
    <li className={'rounded-[var(--r-lg)] border bg-panel p-3 ' + (hit.length || gone.length || left.size ? 'border-warn/40' : 'border-line')} data-archetype={a.id}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <a className="lnk text-[15px] font-medium" href={primary}>{a.name}</a>
        {a.partial && <span className="tg y" title="来源或章节不足，只能当线索">线索</span>}
        <VersionChip era={a.era} label={label} />
        <span className="flex flex-wrap gap-1">{others.map((b) => <BondChip key={b} season={season} id={b} name={name(b)} kind={kindOf(b)} link={false} small off={!usable(b)} title={!usable(b) ? why(b) : undefined} />)}</span>
        <span className="num ml-auto text-[11px] text-dim">{a.sources} 个来源</span>
      </div>
      <ImpactLine label={label} names={a.impact} />
      {hit.length > 0 && <p className="mt-1 text-xs text-warn">这套打法用到的 {hit.map(name).join('、')} 这局用不了。</p>}
      {gone.length > 0 && <p className="mt-1 text-xs text-warn">最终阵容里的 {gone.join('、')} 被禁用了。</p>}
      {left.size > 0 && <p className="mt-1 text-xs text-warn" data-left-roster>最终阵容里的 {a.left.join('、')} 在 {label ?? '这次调整'}后暂离了。</p>}
      <dl className="mt-2 grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[4.5rem_1fr]">
        <dt className="text-xs text-muted sm:pt-0.5">节奏</dt>
        <dd className="min-w-0 break-words text-ink">{a.tempo.length ? a.tempo.join(' → ') : <span className="text-dim">未知</span>}</dd>
        <dt className="text-xs text-muted sm:pt-0.5">最终阵容</dt>
        <dd className="min-w-0 break-words text-ink">{a.lineup.length ? a.lineup.map((n, i) => <span key={i}>{i > 0 && '、'}{left.has(n) ? <s className="text-warn" title={(label ?? '这次调整') + '后暂离'}>{n}</s> : bannedNames.has(norm(n)) ? <s className="text-warn">{n}</s> : n}</span>) : <span className="text-dim">未知</span>}</dd>
        {a.strategies.length > 0 && <><dt className="text-xs text-muted sm:pt-0.5">指令</dt><dd className="flex min-w-0 flex-wrap gap-1">{a.strategies.map((s) => <StratChip key={s.id} s={s} season={season} />)}</dd></>}
      </dl>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {a.hasRun && <a className="lnk" href={base + 'run/' + encodeURIComponent(a.slug) + '/'}>道中速查 →</a>}
        <a className="lnk" href={base + 'community/' + encodeURIComponent(a.slug) + '/'}>完整攻略 →</a>
        <RunPinButton season={season} pin={pin} className="ml-auto" />
      </div>
    </li>
  );
}
