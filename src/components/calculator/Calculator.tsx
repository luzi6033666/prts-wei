'use client';
/**
 * Client-side lineup calculator UI. Engine: src/engine/lineup.ts (same code used for the precomputed guides).
 */
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { SeasonData, Operator } from '@/lib/schema';
import { OBJECTIVES, strategyUnits, isomorphOptions, conversionCap, type CalcResult, type CalcInput, type Objective, type Lineup, type Conversion } from '@/engine/lineup';
import { decodeConversions, encodeConversions } from '@/lib/convParam';
import { limitsOf } from '@/lib/briefing';
import { onRun, readRun, saveLimits } from '@/lib/run';
import { LimitBox } from './LimitBox';
import { layerTimeline, shopTable } from '@/engine/timeline';
import OperationPlanner from './OperationPlanner';
import { suggestPlacement, type FieldLite } from '@/engine/placement';
import { diyOperator, isDiyId, resolveDiyPicks, type CalcData } from '@/engine/diy';
import { PlacementBoard } from '@/components/PlacementBoard';
import { DEFAULT_ASSUMPTIONS, ASSUMPTION_LABELS, type Assumptions } from '@/engine/assumptions';
import { ROLE_LABEL } from '@/engine/roles';
import { href, tierLabel } from '@/lib/format';
import { Prov } from '@/components/ui';
import { BondChip } from '@/components/BondChip';
import { CopyButton, Num, Skeleton } from '@/components/feedback';
import { Seg } from '@/components/filters';
import { hitKw } from '@/lib/nicknames';
import { encodeSquad, gearOf } from '@/lib/builder';

/** pin = locked on the board (方案里一定会有) */
function PinIcon() {
  return <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor"><path d="M10.6 1.6l3.8 3.8-1.4.4-2.3 2.3.3 3.2-1.2 1.2-2.6-2.6-3.6 3.6-.8-.8 3.6-3.6-2.6-2.6 1.2-1.2 3.2.3 2.3-2.3z" /></svg>;
}
/** double chevron = 精锐 (三合一后的强化状态) */
function EliteIcon() {
  return <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5L8 4l4.5 4.5M3.5 12.5L8 8l4.5 4.5" /></svg>;
}

const LS = 'protocol-lab.calc.v1';

/** onChange for an integer field: clamps to [lo, hi]; an emptied field keeps the previous value instead of becoming 0
 *  (board 0 returned no lineup, a large board made the worker search for a very long time). */
const intIn = (lo: number, hi: number, set: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
  if (e.target.value === '') return;
  const v = Number(e.target.value);
  if (Number.isFinite(v)) set(Math.min(hi, Math.max(lo, Math.round(v))));
};

function Chip({ on, onClick, children, color, title }: { on: boolean; onClick: () => void; children: React.ReactNode; color?: string; title?: string }) {
  return (
    <button type="button" title={title} onClick={onClick}
      aria-pressed={on}
      className={'rounded-[var(--r-sm)] border px-2.5 py-1 text-xs leading-4 ' + (on ? 'border-accent bg-accent/10 font-medium text-ink' : 'border-line bg-panel2 text-muted hover:border-line2 hover:text-ink')}
      style={on && color ? { borderColor: color, background: color + '24' } : undefined}>{children}</button>
  );
}

function Box({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="frame"><div className="h-full p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-medium">{title}</h3>{right}</div>
      {children}
    </div></div>
  );
}

export default function Calculator({ season }: { season: string }) {
  const sp = useSearchParams();
  const [d, setD] = useState<(CalcData & { kw?: Record<string, string> }) | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [calcErr, setCalcErr] = useState<string | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [poolMode, setPoolMode] = useState<'all' | 'owned'>('all');
  const [owned, setOwned] = useState<string[]>([]);
  const [locked, setLocked] = useState<string[]>([]);
  const [diy, setDiy] = useState<string[]>([]);
  const [dq, setDq] = useState('');
  const [elite, setElite] = useState<string[]>([]);
  const [strategy, setStrategy] = useState<string>('');
  const [equips, setEquips] = useState<string[]>([]);
  /** 变形同构体 转职: operator + the bond it gains */
  const [conv, setConv] = useState<Conversion[]>([]);
  const [board, setBoard] = useState(8);
  const [maxTier, setMaxTier] = useState(6);
  const [goal, setGoal] = useState<number | ''>('');
  const [ass, setAss] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const [mani, setMani] = useState(false);
  const [real, setReal] = useState(true);
  const [maxGen, setMaxGen] = useState(2);
  const [formRound, setFormRound] = useState(6);
  const [modeId, setModeId] = useState('mode_single_10');
  /** this run's briefing: bonds that are absent and operators that are banned */
  const [absent, setAbsent] = useState<string[]>([]);
  const [banned, setBanned] = useState<string[]>([]);
  const [fromBrief, setFromBrief] = useState(false);
  /** the limits shown are the current run's: edits are written back to it, and its changes are followed */
  const linked = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);
  /** owned list came from a share link: shown and used, but not written over the visitor's saved list */
  const [sharedOwned, setSharedOwned] = useState(false);
  /** saved 已拥有 entries no longer in the roster (operators that left in a balance update) */
  const [staleOwned, setStaleOwned] = useState(0);
  const savedOwned = useRef<string[]>([]);
  /** share-link query of the last run (inputs only); timeline display options are added when written */
  const runQuery = useRef<URLSearchParams | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const reqId = useRef(0);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<CalcResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Objective>('overall');

  useEffect(() => {
    fetch(`/calc-data/${season}.json`).then((r) => r.json()).then((x: CalcData) => {
      setD(x);
      setBoard(x.season.constants.maxBoard ?? 8);
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LS + '.' + season) : null;
      if (saved) {
        try {
          const s = JSON.parse(saved);
          const all: string[] = Array.isArray(s.owned) ? s.owned : [];
          // a list saved before a balance update may hold operators that have left the roster since (12.02: 矩、乌有)
          savedOwned.current = all.filter((id) => x.operators.some((o) => o.id === id) || !!x.diy?.candidates.some((c) => c.id === id));
          setStaleOwned(all.length - savedOwned.current.length);
          setOwned(savedOwned.current); if (savedOwned.current.length) setPoolMode('owned');
        } catch { /* ignore */ }
      }
      // limits come from the link; a page opened without any takes the current run's (本局, lib/run.ts). Share links (they
      // carry board=) are complete as they are: their mode= is the timeline's, and nothing of this visitor is mixed in
      const shared = sp.has('board');
      const inLink = shared || sp.has('ban') || sp.has('op') || sp.has('mode');
      const mine = new URLSearchParams(readRun(season)?.q ?? '');
      const brief = inLink ? new URLSearchParams(sp.toString()) : mine;
      const lim = limitsOf(brief, x, !shared);
      // changes made here go back into the run, unless the page shows somebody else's limits
      linked.current = !shared && (!inLink || JSON.stringify(limitsOf(mine, x, true)) === JSON.stringify(lim));
      setAbsent(lim.absent); setBanned(lim.banned); setFromBrief(!shared && lim.absent.length + lim.banned.length > 0);
      const bonds = sp.get('bonds')?.split(',').filter((b) => x.bonds.some((y) => y.id === b) && !lim.absent.includes(b));
      if (bonds?.length) setTargets(bonds);
      const has = (id: string) => x.operators.some((o) => o.id === id) || !!x.diy?.candidates.some((c) => c.id === id);
      const list = (k: string) => (sp.get(k)?.split(',').map((s) => (s.startsWith('diy.') ? s : 'op.' + s)).filter(has) ?? null);
      const dy = sp.get('diy')?.split(',').map((s) => 'diy.' + s).filter(has); if (dy?.length) setDiy(resolveDiyPicks(x.diy, dy).kept.map((c) => c.id));
      const ow = list('owned'); if (ow) { setOwned(ow); setPoolMode('owned'); setSharedOwned(true); }
      const lks = list('locked')?.filter((id) => !lim.banned.includes(id)); if (lks) setLocked(lks);
      const el = list('elite'); if (el) setElite(el);
      const num = (k: string, f: (v: number) => void) => { const v = sp.get(k); if (v != null && !Number.isNaN(Number(v))) f(Number(v)); };
      const clamp = (lo: number, hi: number, f: (v: number) => void) => (v: number) => f(Math.min(hi, Math.max(lo, Math.round(v))));
      num('board', clamp(1, 10, setBoard)); num('tier', clamp(1, 6, setMaxTier)); num('gen', clamp(0, 10, setMaxGen)); num('form', clamp(1, 30, setFormRound));
      if (sp.get('real') === '0') setReal(false);
      if (sp.get('mani') === '1') setMani(true);
      num('goal', (v) => { if (v > 0) setGoal(Math.round(v)); });
      const eq = sp.get('equip')?.split(',').filter((id) => x.equipment.some((e) => e.id === id)); if (eq?.length) setEquips(eq);
      const opMap = new Map(x.operators.map((o) => [o.id, o]));
      const isoBonds = new Set(isomorphOptions(x).map((r) => r.bondId));
      const cv = decodeConversions(sp.get('conv'), opMap, (b) => isoBonds.has(b), (id) => conversionCap(opMap.get(id)!, (el ?? []).includes(id)));
      if (cv.length) setConv(cv);
      const asp = sp.get('ass');
      if (asp) {
        const next: Record<string, number> = { ...DEFAULT_ASSUMPTIONS };
        for (const kv of asp.split(',')) { const [k, v] = kv.split(':'); if (k in DEFAULT_ASSUMPTIONS && v && Number.isFinite(Number(v))) next[k] = Number(v); }
        setAss(next as unknown as Assumptions);
      }
      const md = brief.get('mode'); if (md && x.modes.some((m) => m.type === 'SINGLE' && m.id === 'mode.' + md)) setModeId(md);
      const w = new Worker(new URL('./calc.worker.ts', import.meta.url));
      w.postMessage({ type: 'init', data: x });
      w.onerror = (ev) => { setBusy(false); setCalcErr('计算线程出错：' + (ev.message || 'unknown')); };
      w.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; result?: CalcResult; error?: string; ms?: number }>) => {
        if (ev.data.id !== reqId.current) return;
        setBusy(false);
        if (ev.data.ok && ev.data.result) { setRes(ev.data.result); setMs(ev.data.ms ?? null); setTab('overall'); } else setCalcErr(ev.data.error ?? '计算失败');
      };
      workerRef.current?.terminate();
      workerRef.current = w;
      const st = sp.get('strategy'); if (st && x.strategies.some((s) => s.id === st)) setStrategy(st);
      const lk = sp.get('lock'); if (lk && !lim.banned.includes(lk) && x.operators.some((o) => o.id === lk)) {
        setLocked([lk]);
        if (!bonds?.length) { const o = x.operators.find((o) => o.id === lk)!; const core = o.bondIds.find((b) => x.bonds.find((y) => y.id === b)?.kind === 'core'); const t = core ?? o.bondIds[0]; if (t) setTargets([t]); }
      }
    }).catch((e) => setErr(String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season]); // URL params are read once; later replaceState (share link) must not re-init the worker

  useEffect(() => {
    if (!d || sharedOwned) return;
    try { localStorage.setItem(LS + '.' + season, JSON.stringify({ owned })); } catch { /* private mode / quota */ }
  }, [owned, d, season, sharedOwned]);
  // timeline options (成型回合 / 模式) can change after a run: keep the share link in step with what is shown
  useEffect(() => {
    if (!runQuery.current) return;
    const q = new URLSearchParams(runQuery.current);
    q.set('form', String(formRound)); q.set('mode', modeId);
    window.history.replaceState(null, '', '?' + q.toString());
  }, [formRound, modeId, res]);
  useEffect(() => () => workerRef.current?.terminate(), []);
  // the run changed elsewhere (ended from the bar, edited in another tab)
  useEffect(() => onRun(season, 'calc', () => {
    if (!linked.current || !d) return;
    const lim = limitsOf(new URLSearchParams(readRun(season)?.q ?? ''), d, true);
    setAbsent(lim.absent); setBanned(lim.banned); setFromBrief(lim.absent.length + lim.banned.length > 0);
    setTargets((v) => v.filter((id) => !lim.absent.includes(id))); setLocked((v) => v.filter((id) => !lim.banned.includes(id)));
  }), [season, d]);
  // the button sits far below the top of the results (beside them on a desktop, above them on a phone): bring them into view
  useEffect(() => {
    const el = resultRef.current;
    if (!res || !el) return;
    const top = el.getBoundingClientRect().top;
    if (top >= 0 && top < window.innerHeight * 0.5) return;
    el.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [res]);

  const ops = useMemo(() => (d ? d.operators.filter((o) => !o.isSpecial) : []), [d]);
  const diyOps = useMemo(() => (d?.diy?.candidates ?? []).map((c) => diyOperator(d!, c)), [d]);
  const opName = useMemo(() => new Map([...(d?.operators ?? []), ...diyOps].map((o) => [o.id, o])), [d, diyOps]);
  const bondMap = useMemo(() => new Map((d?.bonds ?? []).map((b) => [b.id, b])), [d]);

  if (err) return <div className="text-warn">数据加载失败：{err}</div>;
  if (!d) return <Skeleton rows={4} h={150} cols="xl:grid-cols-[minmax(0,420px)_1fr]" label="正在加载赛季数据" />;

  const toggle = (arr: string[], set: (v: string[]) => void, id: string) => set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  const grantedIds = strategyUnits(d, strategy ? [strategy] : []).map((u) => u.opId);
  const convUnits = [...ops, ...d.operators.filter((o) => o.isSpecial && grantedIds.includes(o.id))];
  // a strategy unit converted earlier drops out when another strategy is picked; elite changes the slots of 暴躁铁皮
  const convUsable = conv.filter((c) => !absent.includes(c.bondId) && !banned.includes(c.opId)).filter((c, i) => { const o = convUnits.find((u) => u.id === c.opId); return !!o && conv.filter((x) => !absent.includes(x.bondId) && !banned.includes(x.opId)).slice(0, i).filter((x) => x.opId === c.opId).length < conversionCap(o, elite.includes(o.id)); });
  const run = () => {
    const input: CalcInput = {
      targetBondIds: targets, pool: poolMode === 'owned' ? owned : undefined, locked, eliteIds: elite,
      strategyIds: strategy ? [strategy] : [], equipmentIds: equips, boardSize: board, maxTier,
      targetLayers: goal && targets[0] ? { [targets[0]]: Number(goal) } : undefined, assumptions: ass, maniCountsForPhases: mani,
      requireRealActivation: real, maxGeneric: maxGen >= board ? undefined : maxGen, diyIds: diy,
      conversions: convUsable.length ? convUsable : undefined, excluded: banned.length ? banned : undefined,
    };
    setBusy(true); setCalcErr(null);
    reqId.current += 1;
    workerRef.current?.postMessage({ type: 'run', id: reqId.current, input, absent });
    // share link (state in URL; owned list kept compact as id slugs)
    const q = new URLSearchParams();
    q.set('bonds', targets.join(','));
    const s = (a: string[]) => a.map((x) => (isDiyId(x) ? x : x.slice(3))).join(',');
    if (poolMode === 'owned' && owned.length) q.set('owned', s(owned));
    if (locked.length) q.set('locked', s(locked));
    if (absent.length) q.set('ban', absent.map((x) => x.slice(5)).join(','));
    if (banned.length) q.set('op', s(banned));
    if (elite.length) q.set('elite', s(elite));
    if (diy.length) q.set('diy', diy.map((x) => x.slice(4)).join(','));
    if (strategy) q.set('strategy', strategy);
    q.set('board', String(board)); q.set('tier', String(maxTier)); q.set('gen', String(maxGen));
    if (!real) q.set('real', '0');
    if (mani) q.set('mani', '1');
    if (goal && targets[0]) q.set('goal', String(goal));
    if (equips.length) q.set('equip', equips.join(','));
    if (convUsable.length) q.set('conv', encodeConversions(convUsable));
    const changed = (Object.keys(DEFAULT_ASSUMPTIONS) as (keyof Assumptions)[]).filter((k) => ass[k] !== DEFAULT_ASSUMPTIONS[k]);
    if (changed.length) q.set('ass', changed.map((k) => k + ':' + ass[k]).join(','));
    runQuery.current = q;
    const full = new URLSearchParams(q); full.set('form', String(formRound)); full.set('mode', modeId);
    window.history.replaceState(null, '', '?' + full.toString());
  };
  const limit = (a: string[], b: string[]) => {
    setAbsent(a); setBanned(b);
    setTargets((v) => v.filter((id) => !a.includes(id))); setLocked((v) => v.filter((id) => !b.includes(id)));
  };
  const changeLimits = (a: string[], b: string[]) => {
    limit(a, b);
    if (linked.current && d) saveLimits(season, d.bonds.filter((x) => a.includes(x.id)).map((x) => ({ id: x.id, name: x.name, kind: x.kind })), d.operators.filter((x) => b.includes(x.id)).map((x) => ({ id: x.id, name: x.name, img: d.opImg?.[x.id] ?? null })));
  };
  const flip = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  const toggleAbsent = (id: string) => changeLimits(flip(absent, id), banned);
  const toggleBanned = (id: string) => changeLimits(absent, flip(banned, id));
  const shown = ops.filter((o) => hitKw(d.kw?.[o.id] ?? o.name, q) || (!!q.trim() && o.bondIds.some((b) => hitKw(d.kw?.[b], q))));
  const byTier = [1, 2, 3, 4, 5, 6].map((t) => shown.filter((o) => o.tier === t));
  const best = res?.best[tab];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_1fr]">
      <div className="space-y-3">
        <Box title="① 目标盟约" right={<span className="text-xs text-muted">第一个为主目标</span>}>
          {(['core', 'additional'] as const).map((k) => (
            <div key={k} className="mb-3 flex flex-wrap gap-1.5">
              <span className="w-full text-xs text-muted">{k === 'core' ? '核心盟约' : '附加盟约'}</span>
              {d.bonds.filter((b) => b.kind === k).map((b) => {
                const on = targets.includes(b.id), off = absent.includes(b.id);
                return (
                  <button key={b.id} type="button" aria-pressed={on} disabled={off} title={off ? '这局没有这个盟约' : undefined} onClick={() => toggle(targets, setTargets, b.id)} data-target-bond={b.id}
                    className={'rounded-[var(--r-sm)] text-[13px] ' + (on ? 'shadow-[0_0_0_2px_var(--color-accent)]' : off ? 'cursor-not-allowed opacity-40' : 'hover:opacity-80')}>
                    <BondChip season={season} id={b.id} name={b.name} kind={b.kind} link={false} off={off} extra={targets.indexOf(b.id) === 0 ? '主目标' : undefined} />
                  </button>
                );
              })}
            </div>
          ))}
          <label className="mt-1 flex items-center gap-2 text-xs text-muted">主目标盟约目标层数 <input type="number" min={0} value={goal} onChange={(e) => setGoal(e.target.value === '' ? '' : Math.max(0, Math.round(Number(e.target.value)) || 0))} className="w-20 h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink" /></label>
        </Box>

        <LimitBox season={season} d={d} ops={ops} absent={absent} banned={banned} fromBrief={fromBrief} onBond={toggleAbsent} onOp={toggleBanned} onClear={() => { changeLimits([], []); setFromBrief(false); }} />

        <Box title="② 可用干员" right={<Seg value={poolMode} onChange={setPoolMode} options={[{ v: 'all', label: '全部' }, { v: 'owned', label: `只用已有的 ${owned.length}` }]} />}>
          <p className="mb-2 text-xs text-dim">点名字标记已拥有，图钉是锁定在场（方案里一定有），双箭头是算作精锐。列表存在你的浏览器里。</p>
          {staleOwned > 0 && <p id="calc-stale-owned" className="mb-2 text-[11px] text-warn">你存的已拥有列表里有 {staleOwned} 名干员已不在当前名单（版本调整后暂离），已从列表里去掉。</p>}
          {sharedOwned && (
            <div id="calc-shared-owned" className="mb-2 rounded-[var(--r-sm)] border border-line2 bg-panel2 px-2 py-1.5 text-xs text-muted">
              这是链接带来的名单（{owned.length} 名），只从这些人里选。在这里改不会存到你的浏览器。
              <span className="mt-1 flex flex-wrap gap-2">
                <button type="button" className="mini" onClick={() => setSharedOwned(false)}>存为我的列表</button>
                <button type="button" className="mini" onClick={() => { setOwned(savedOwned.current); setPoolMode(savedOwned.current.length ? 'owned' : 'all'); setSharedOwned(false); }}>换回我的列表（{savedOwned.current.length} 名）</button>
              </span>
            </div>
          )}
          <input aria-label="筛选干员" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="干员名、外号、拼音或盟约" className="mb-2 w-full h-9 rounded-[var(--r-md)] border border-line2 bg-panel px-2.5 text-sm" />
          <div className="mb-2 flex flex-wrap gap-1">
            {targets.map((t) => <button key={t} type="button" className="mini" onClick={() => setOwned([...new Set([...owned, ...ops.filter((o) => o.bondIds.includes(t)).map((o) => o.id)])])}>+ 全部【{bondMap.get(t)?.name}】成员</button>)}
            <button type="button" className="mini" onClick={() => setOwned([])}>清空已拥有</button>
          </div>
          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {byTier.map((list, i) => list.length > 0 && (
              <div key={i}>
                <div className="num mb-1 text-xs text-muted">{tierLabel(i + 1)} 阶</div>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((o) => (
                    <span key={o.id} className={'inline-flex items-stretch overflow-hidden rounded-[var(--r-sm)] border bg-panel text-[13px] ' + (owned.includes(o.id) ? 'border-accent' : 'border-line2') + (banned.includes(o.id) ? ' opacity-45 line-through decoration-warn' : '')} title={banned.includes(o.id) ? '这局禁用' : undefined}>
                      <button type="button" onClick={() => toggle(owned, setOwned, o.id)} className={'inline-flex min-h-7 items-center gap-1 rounded-none pr-1.5 ' + (d?.opImg?.[o.id] ? 'pl-0 ' : 'pl-1.5 ') + (owned.includes(o.id) ? 'bg-accent/10 text-ink' : 'text-muted hover:text-ink')} title={o.bondIds.map((b) => bondMap.get(b)?.name).join(' / ')}>{d?.opImg?.[o.id] && <img src={d.opImg[o.id]} alt="" loading="lazy" className="th" />}{o.name}</button>
                      <button type="button" onClick={() => toggle(locked, setLocked, o.id)} disabled={banned.includes(o.id)} aria-pressed={locked.includes(o.id)} aria-label={'锁定在场：' + o.name} className={'grid w-7 place-items-center rounded-none border-l border-line2 ' + (locked.includes(o.id) ? 'bg-accent2/20 text-accent2' : 'text-field hover:text-ink')} title="锁定在场（方案里一定会有）"><PinIcon /></button>
                      <button type="button" onClick={() => toggle(elite, setElite, o.id)} aria-pressed={elite.includes(o.id)} aria-label={'精锐：' + o.name} className={'grid w-7 place-items-center rounded-none border-l border-line2 ' + (elite.includes(o.id) ? 'bg-accent/20 text-accent' : 'text-field hover:text-ink')} title="算作精锐"><EliteIcon /></button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Box>

        {d.diy && d.diy.candidates.length > 0 && <DiyBox d={d} kw={d.kw} diy={diy} setDiy={setDiy} locked={locked} setLocked={setLocked} q={dq} setQ={setDq} bondMap={bondMap} />}

        <Box title="③ 策略 / 装备 / 条件">
          <label className="mb-2 block text-xs text-muted">策略
            <select aria-label="选择策略" value={strategy} onChange={(e) => setStrategy(e.target.value)} className="mt-1 w-full h-9 rounded-[var(--r-md)] border border-line2 bg-panel px-2 text-ink">
              <option value="">不指定</option>
              {d.strategies.map((s) => <option key={s.id} value={s.id}>{s.name}（{s.initiator}）</option>)}
            </select>
          </label>
          <details className="mb-2 text-xs"><summary className="cursor-pointer text-muted">已获得装备（{equips.length}）</summary>
            <div className="mt-1 flex max-h-40 flex-wrap gap-1 overflow-y-auto">{d.equipment.map((e) => { const img = (d as CalcData & { equipImg?: Record<string, string> }).equipImg?.[e.id]; return <Chip key={e.id} on={equips.includes(e.id)} onClick={() => toggle(equips, setEquips, e.id)} title={e.effect.base ?? ''}><span className="inline-flex items-center gap-1">{/* eslint-disable-next-line @next/next/no-img-element */}{img && <img src={img} alt="" loading="lazy" className="th h-4 w-4" />}{e.name}</span></Chip>; })}</div>
          </details>
          <ConvBox d={d} conv={conv} setConv={setConv} usable={convUsable} units={convUnits} elite={elite} bondMap={bondMap} targets={targets} />
          <div className="grid grid-cols-2 gap-2 text-xs text-muted">
            <label>战场位 <input type="number" min={1} max={10} value={board} onChange={intIn(1, 10, setBoard)} className="w-14 h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink" /></label>
            <label>调度中心最高阶 <input type="number" min={1} max={6} value={maxTier} onChange={intIn(1, 6, setMaxTier)} className="w-14 h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink" /></label>
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} />目标盟约必须由真实成员激活（不靠【调和】凑人数）</label>
          <label className="mt-1 flex items-center gap-2 text-xs text-muted">非目标成员的叠层/联动组件最多 <input type="number" min={0} max={10} value={maxGen} onChange={intIn(0, 10, setMaxGen)} className="w-12 h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink" /> 名</label>
          <label className="mt-1 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={mani} onChange={(e) => setMani(e.target.checked)} />【调和】的+1 也计入 6 人阶段（未确认，默认关闭）</label>
          <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted">模型假设（非游戏数据）</summary>
            <div className="mt-2 grid grid-cols-1 gap-1">
              {(Object.keys(ass) as (keyof Assumptions)[]).map((k) => (
                <label key={k} className="flex items-center justify-between gap-2"><span>{ASSUMPTION_LABELS[k]}</span>
                  <input type="number" step={k === 'conditionalCapShare' ? 0.1 : 1} value={ass[k]} onChange={(e) => setAss({ ...ass, [k]: Number(e.target.value) })} className="w-20 h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-right text-ink" /></label>
              ))}
              <button type="button" className="mini mt-1 justify-self-start" onClick={() => setAss(DEFAULT_ASSUMPTIONS)}>恢复默认</button>
            </div>
          </details>
        </Box>
        {calcErr && <p role="alert" className="mb-2 border border-warn/60 bg-warn/10 p-2 text-xs text-warn">{calcErr}。已填的条件都还在，可以调整后重新计算。</p>}
        {/* stays at the bottom of the screen while the form scrolls: the form is two to three screens long */}
        <div className="sticky bottom-[var(--run-h)] z-10 -mx-1 bg-bg/95 px-1 pb-3 pt-2 backdrop-blur" id="calc-run">
          {targets.length > 0 && (
            <p className="mb-1.5 truncate text-xs text-muted">
              {targets.map((t) => bondMap.get(t)?.name).join('、')} · {poolMode === 'owned' ? `已拥有 ${owned.length} 名` : '全部干员'}{locked.length > 0 && ` · 锁定 ${locked.length}`}{(absent.length > 0 || banned.length > 0) && ` · 缺席 ${absent.length} 盟约、禁用 ${banned.length} 人`}
            </p>
          )}
          {busy && <span className="busy-bar mb-2" role="progressbar" aria-label="正在计算"><i /></span>}
          <button type="button" disabled={!targets.length || busy} onClick={run} className="btn btn-primary h-10 w-full text-sm font-semibold disabled:opacity-40">{busy ? '正在算…' : !targets.length ? '请先选择目标盟约' : '计算阵容'}</button>
        </div>
      </div>

      <div ref={resultRef} className="min-w-0 space-y-3" id="calc-result">
        {!res && <div className="rounded-[var(--r-lg)] bg-panel2 p-6 text-sm leading-relaxed text-muted"><p className="font-medium text-ink">选好目标盟约就能算</p><p className="mt-1">先选的那个是主目标。结果里有几套不同侧重的阵容、每名干员的作用、逐回合的层数和站位。想自己摆，用<Link href={'/' + season + '/builder/'} className="lnk">手动配队</Link>；怎么算的见<Link href="/methodology/" className="lnk">方法说明</Link>。</p></div>}
        {res && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>候选干员 <b className="num text-ink">{res.candidates.length}</b></span>
              <span>评估组合 <b className="num text-ink">{res.evaluated}</b></span>
              <span>不分高下的方案 <b className="num text-ink">{res.pareto.length}</b></span>
              {ms != null && <span>耗时 <b className="num text-ink">{ms}</b> ms</span>}
              <CopyButton id="calc-copy" className="mini" text={() => window.location.href}>复制链接</CopyButton>
              {best && <Link id="calc-to-builder" className="mini" href={'/' + season + '/builder/?' + encodeSquad({ board: best.opIds, deck: [], elite, gear: gearOf(d, res.conversions ?? []) })}>拿去手动改</Link>}
              <Prov k="calc" />
            </div>
            {res.diy && res.diy.dropped.length > 0 && <div className="border border-warn/60 bg-warn/10 p-2 text-xs text-warn">自选未计入：{res.diy.dropped.map((x) => `${opName.get(x.id)?.name ?? x.id}（${x.reason}）`).join('；')}</div>}
            {res.infeasibleReason && <div className="border border-warn/60 bg-warn/10 p-3 text-sm text-warn">{res.infeasibleReason}</div>}
            <Seg value={tab} onChange={setTab} options={OBJECTIVES.map((o) => ({ v: o.id, label: o.label, title: o.desc }))} />
            <p className="text-xs text-dim">{OBJECTIVES.find((o) => o.id === tab)?.desc}</p>
            {best ? <LineupView key={tab + best.key} l={best} d={d} opName={opName} bondMap={bondMap} targets={targets} season={season} strategy={strategy} conv={res.conversions ?? []} /> : <div className="text-sm text-muted">无结果</div>}
            <Box title="其他不分高下的方案" right={<span className="text-xs text-muted">只差 1 名干员的方案合并为“可替换位”</span>}>
              <div className="overflow-x-auto"><table className="tbl min-w-[720px]"><thead><tr><th>共同核心</th><th>可替换位</th><th className="text-right">典型叠层</th><th className="text-right">资金</th><th className="text-right">≥Ⅴ阶</th><th className="text-right">激活</th><th className="text-right">阶段</th></tr></thead>
                <tbody>{clusterLineups(res.pareto).map((g) => (<tr key={g.rep.key}><td className="text-xs">{g.core.map((id) => opName.get(id)?.name).join('、')}</td><td className="text-xs text-accent2">{g.swaps.length ? g.swaps.map((id) => opName.get(id)?.name).join(' / ') : '—'}</td><td className="num text-right">{g.range('stackTypical')}</td><td className="num text-right">{g.range('cost')}</td><td className="num text-right">{g.range('highTierCount')}</td><td className="num text-right">{g.range('activeCount')}</td><td className="num text-right">{g.rep.metrics.milestones.length}</td></tr>))}</tbody></table></div>
            </Box>
            {best && <PlacementBox l={best} d={d} opName={opName} />}
            {best && <TimelineBox season={season} l={best} d={d} targets={targets} formRound={formRound} setFormRound={setFormRound} modeId={modeId} setModeId={setModeId} bondMap={bondMap} duet={strategy === 'strat.band_bonus'} />}
            {res.conversions && res.conversions.length > 0 && <ConvResult season={season} d={d} list={res.conversions} opName={opName} bondMap={bondMap} />}
            {res.extraSources.length > 0 && <Box title="策略/装备的额外叠层来源"><ul className="text-xs text-muted">{res.extraSources.map((x, i) => <li key={i}>{x.kind === 'strategy' ? '策略' : '装备'}「{x.name}」：{x.note}</li>)}</ul></Box>}
            <Box title="计算限制"><ul className="list-disc pl-4 text-xs text-muted">{res.limitations.map((x, i) => <li key={i}>{x}</li>)}</ul></Box>
          </>
        )}
      </div>
    </div>
  );
}

function LineupView({ l, d, opName, bondMap, targets, season, strategy, conv }: { l: Lineup; d: SeasonData; opName: Map<string, Operator>; bondMap: Map<string, SeasonData['bonds'][number]>; targets: string[]; season: string; strategy: string; conv: Conversion[] }) {
  const m = l.metrics;
  const gifts = strategyUnits(d, strategy ? [strategy] : []);
  const giftTitle = (id: string) => { const g = gifts.find((u) => u.opId === id); return g ? `「${g.strategyName}」第 ${g.rounds.join('、')} 回合免费给予，不计入购买资金` : '所选策略免费给予，不计入购买资金'; };
  const bchip = bondChipFor(season, bondMap);
  const granted: string[] = m.grantedIds ?? [];
  return (
    <div className="enter space-y-3" data-lineup>
      <Box title="方案" right={!m.feasible ? <span className="flex flex-wrap items-center gap-1 text-xs text-warn">不可行：{m.missing.map((x) => <span key={x.bondId} className="inline-flex items-center gap-0.5">{bchip(x.bondId, { small: true })}差{x.missing}</span>)}</span> : <span className="text-xs text-accent">目标盟约全部激活</span>}>
        <div className="num mb-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px] text-muted sm:grid-cols-3">
          <span>典型叠层/回合 <b className="text-ink"><Num v={m.stackTypical} digits={1} /></b></span>
          <span>保底/回合 <b className="text-ink"><Num v={m.stackFloor} digits={1} /></b></span>
          <span>一次性 <b className="text-ink">{m.oneShot}</b></span>
          <span>购买资金 <b className="text-ink"><Num v={m.cost} /></b>{granted.length > 0 && <span className="text-dim">（不含策略赠送）</span>}</span>
          <span>最高阶 <b className="text-ink">{tierLabel(m.maxTier)}</b></span>
          <span>激活盟约 <b className="text-ink">{m.activeCount}</b></span>
          <span>阶段效果 <b className="text-ink">{m.milestones.length}</b></span>
          <span>受益成员 <b className="text-ink">{m.beneficiaries.toFixed(1)}</b></span>
          <span>非成员组件 <b className="text-ink">{m.genericCount}</b></span>
        </div>
        {Object.entries(m.roundsToTarget).map(([b, r]) => <div key={b} className="flex flex-wrap items-center gap-1 text-xs text-accent2">{bchip(b, { small: true })}达到目标层数约需 {r == null ? '—（无每回合叠层）' : r + ' 回合'}（按典型值）</div>)}
        <div className="overflow-x-auto"><table className="tbl mt-2 min-w-[600px]">
          <thead><tr><th>干员</th><th>激活盟约</th><th>目标盟约叠层</th><th className="text-right">边际贡献</th><th>可替代为</th></tr></thead>
          <tbody>{(l.members ?? []).map((x) => { const o = opName.get(x.opId)!; return (
            <tr key={x.opId}>
              <td className="whitespace-nowrap">{isDiyId(x.opId) ? <span><span className="num mr-1 text-[11px] text-accent">{tierLabel(o.tier)}</span>{o.name}<span className="tg ml-1 y" title="自选干员：按 diy 数据的阶级/盟约计入激活；无卫戍特质，不产生叠层">自选</span></span> : <Link href={href.op(season, x.opId)} className="inline-flex items-center gap-1 align-middle hover:text-accent">{(d as CalcData).opImg?.[x.opId] && <img src={(d as CalcData).opImg![x.opId]} alt="" loading="lazy" className="th" />}<span className="num text-[11px] text-accent">{tierLabel(o.tier)}</span>{o.name}</Link>}{granted.includes(x.opId) && <span className="tg ml-1 a" title={giftTitle(x.opId)}>策略赠送</span>}{conv.some((c) => c.opId === x.opId) && <span className="tg ml-1 y" title={'带变形同构体，多算' + conv.filter((c) => c.opId === x.opId).map((c) => '【' + (bondMap.get(c.bondId)?.name ?? c.bondId) + '】').join('')}>转职</span>}{x.breaksActivation && <span className="tg ml-1 w" title="移除后目标盟约失效">关键</span>}{x.irreplaceable && <span className="tg ml-1 w">不可替代</span>}<div className="mt-0.5 whitespace-normal text-xs text-dim">{x.roles.map((r) => ROLE_LABEL[r]).join('、')}</div></td>
              <td className="text-xs"><span className="flex flex-wrap gap-1">{x.activates.map((b) => bchip(b, { small: true }))}</span></td>
              <td className="num text-xs"><span className="flex flex-wrap gap-1">{Object.entries(x.stack).map(([b, v]) => bchip(b, { small: true, extra: String(v) }))}</span>{Object.keys(x.stack).length === 0 && '—'}{x.notes.length > 0 && <div className="text-[11px] text-dim">{x.notes.join('；')}</div>}</td>
              <td className="num text-right">{x.breaksActivation ? '激活必需' : x.marginal.toFixed(1)}</td>
              <td className="text-xs text-muted">{x.substitute ? (Math.abs(x.substitute.delta) <= 0.05 ? `与 ${opName.get(x.substitute.opId)?.name} 等价，可互换` : `${opName.get(x.substitute.opId)?.name}（${x.substitute.delta >= 0 ? '+' : ''}${x.substitute.delta.toFixed(1)}）`) : '—'}</td>
            </tr>); })}</tbody>
        </table></div>
      </Box>
      <Box title="盟约状态">
        <div className="flex flex-wrap gap-1">{l.bondStates.filter((s) => s.count > 0).sort((a, b) => Number(b.active) - Number(a.active)).map((s) => (
          <span key={s.bondId} className={'inline-flex items-center gap-1 rounded-[var(--r-sm)] pr-1.5 text-xs ' + (targets.includes(s.bondId) ? 'bg-accent/10 ' : '') + (s.active ? 'text-ink' : 'text-dim')} title={(targets.includes(s.bondId) ? '目标盟约。' : '') + (s.note ?? '')}>
            {bchip(s.bondId, { small: true, off: !s.active, link: false })}<span className="num">{s.distinct}{s.count !== s.distinct ? '+1' : ''}/{s.required}</span>{s.phaseReached.length > 1 ? ' ★' + s.phaseReached.slice(1).join('/') : ''}{s.nextPhase ? <span className="num text-dim"> →{s.nextPhase}</span> : ''}
          </span>))}</div>
        {(l.pairs?.length ?? 0) > 0 && (
          <div className="mt-2 text-xs"><span className="text-muted" title="只排了谁站在谁身前，没考虑地形格子和高台/地面">站位配对：</span>{l.pairs!.map((p) => <span key={p.back + p.front} className="mr-2 inline-block border border-line2 px-1.5"><b className="text-ink">{opName.get(p.front)?.name}</b> 站在 {opName.get(p.back)?.name} 身前 <span className="num text-accent">+{p.gain}</span></span>)}</div>
        )}
        {(l.conflicts.length > 0 || l.notes.length > 0) && <ul className="mt-2 list-disc pl-4 text-xs text-muted">{l.conflicts.map((c, i) => <li key={i} className="text-warn">{c}</li>)}{l.notes.filter((n) => !n.startsWith('站位：')).map((c, i) => <li key={'n' + i}>{c}</li>)}</ul>}
      </Box>
      {l.excludedWhy && l.excludedWhy.length > 0 && <Box title="为什么不选其他干员"><ul className="space-y-0.5 text-xs text-muted">{l.excludedWhy.map((x) => <li key={x.opId}><b className="text-ink">{opName.get(x.opId)?.name}</b>：{x.reason}{x.bestSwapOut ? `（最佳替换对象：${opName.get(x.bestSwapOut)?.name}）` : ''}</li>)}</ul></Box>}
      <p className="text-xs text-dim">数据：{d.season.name} · {d.season.dataVersion}</p>
    </div>
  );
}
function clusterLineups(list: Lineup[]) {
  const groups: { rep: Lineup; members: Lineup[] }[] = [];
  for (const l of list) {
    const g = groups.find((x) => x.rep.opIds.filter((id) => l.opIds.includes(id)).length >= Math.min(x.rep.opIds.length, l.opIds.length) - 1);
    if (g) g.members.push(l); else groups.push({ rep: l, members: [l] });
  }
  return groups.map((g) => {
    const core = g.rep.opIds.filter((id) => g.members.every((m) => m.opIds.includes(id)));
    const swaps = [...new Set(g.members.flatMap((m) => m.opIds.filter((id) => !core.includes(id))))];
    const range = (k: 'stackTypical' | 'cost' | 'highTierCount' | 'activeCount') => {
      const v = g.members.map((m) => m.metrics[k]); const lo = Math.min(...v), hi = Math.max(...v);
      const f = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
      return lo === hi ? f(lo) : `${f(lo)}~${f(hi)}`;
    };
    return { rep: g.rep, core, swaps, range };
  });
}

/** ③ 变形同构体 转职: pick a unit and the bond it gains; the engine counts it as a member of that bond and keeps it on the board */
function ConvBox({ d, conv, setConv, usable, units, elite, bondMap, targets }: { d: CalcData; conv: Conversion[]; setConv: (v: Conversion[]) => void; usable: Conversion[]; units: Operator[]; elite: string[]; bondMap: Map<string, SeasonData['bonds'][number]>; targets: string[] }) {
  const [op, setOp] = useState('');
  const [bond, setBond] = useState('');
  const opts = isomorphOptions(d);
  if (!opts.length) return null;
  const byId = new Map(units.map((o) => [o.id, o]));
  const used = (id: string) => conv.filter((c) => c.opId === id).length;
  const capOf = (o: Operator) => conversionCap(o, elite.includes(o.id));
  const sel = byId.get(op);
  const bondOpts = sel ? opts.filter((r) => !sel.bondIds.includes(r.bondId) && !conv.some((c) => c.opId === op && c.bondId === r.bondId)) : opts;
  const full = !!sel && used(op) >= capOf(sel);
  // bonds picked in ② first: converting into a target bond is the usual reason to do it
  const bondGroups: [string, typeof opts][] = [['目标盟约', bondOpts.filter((r) => targets.includes(r.bondId))], ['其他盟约', bondOpts.filter((r) => !targets.includes(r.bondId))]];
  const bname = (b: string) => bondMap.get(b)?.name ?? b;
  const label = (b: string) => opts.find((r) => r.bondId === b)?.label ?? '';
  const tiers = [1, 2, 3, 4, 5, 6].map((t) => units.filter((o) => !o.isSpecial && o.tier === t));
  const specials = units.filter((o) => o.isSpecial);
  const sel2 = 'h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink';
  return (
    <details className="mb-2 text-xs" id="calc-conv" open={conv.length > 0 || undefined}><summary className="cursor-pointer text-muted">变形同构体转职（{conv.length}）</summary>
      <p className="mt-1 text-xs text-dim">带上变形同构体和某个盟约的对应装备，就多算这个盟约（变形同构体的天赋原文）。变形同构体自己占一个装备栏，普通干员只能转一次。暴躁铁皮栏位多，玩家说一件变形同构体能让其余几件都生效。转职的干员固定在场上。</p>
      {conv.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">{conv.map((c) => { const on = usable.includes(c); return (
          <button key={c.opId + c.bondId} type="button" data-conv={c.opId + '>' + c.bondId} onClick={() => setConv(conv.filter((x) => x !== c))} title={on ? '点击移除' : '当前策略不给这个单位，或装备栏不够，这次不计入；点击移除'}
            className={'border px-1.5 ' + (on ? 'border-accent2/60 text-accent2' : 'border-line2 text-dim line-through')}>{byId.get(c.opId)?.name ?? d.operators.find((o) => o.id === c.opId)?.name} → {bname(c.bondId)}（带{label(c.bondId)}）×</button>); })}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <select aria-label="转职的干员" value={op} onChange={(e) => { const v = e.target.value; setOp(v); const o = byId.get(v); if (o?.bondIds.includes(bond)) setBond(''); }} className={sel2}>
          <option value="">选干员</option>
          {tiers.map((list, i) => list.length > 0 && <optgroup key={i} label={tierLabel(i + 1) + ' 阶'}>{list.map((o) => <option key={o.id} value={o.id} disabled={used(o.id) >= capOf(o)}>{o.name}</option>)}</optgroup>)}
          {specials.length > 0 && <optgroup label="策略给的单位">{specials.map((o) => <option key={o.id} value={o.id} disabled={used(o.id) >= capOf(o)}>{o.name}（可转 {capOf(o)} 次）</option>)}</optgroup>}
        </select>
        <select aria-label="多出的盟约" value={bond} onChange={(e) => setBond(e.target.value)} className={sel2}>
          <option value="">选盟约</option>
          {bondGroups.map(([g, list]) => list.length > 0 && (
            <optgroup key={g} label={g}>{list.map((r) => <option key={r.bondId} value={r.bondId}>{bname(r.bondId)}（带{r.label}）</option>)}</optgroup>))}
        </select>
        <button type="button" disabled={!sel || !bond || full} onClick={() => { setConv([...conv, { opId: op, bondId: bond }]); setBond(''); }} className="mini h-7 disabled:opacity-40">添加</button>
      </div>
      {sel && <p className="mt-1 text-xs text-dim">{sel.name}原有盟约：{sel.bondIds.map(bname).join('、')}。{full ? '装备栏已用完。' : ''}</p>}
    </details>
  );
}

/** result: which unit gained which bond, and what it has to carry */
function ConvResult({ season, d, list, opName, bondMap }: { season: string; d: SeasonData; list: Conversion[]; opName: Map<string, Operator>; bondMap: Map<string, SeasonData['bonds'][number]> }) {
  const opts = isomorphOptions(d);
  const bchip = bondChipFor(season, bondMap);
  return (
    <Box title="变形同构体转职" right={<span className="text-xs text-muted">按装备天赋原文算成员；没算装备价格</span>}>
      <ul className="space-y-1 text-xs text-muted">{list.map((c) => { const r = opts.find((x) => x.bondId === c.bondId); return (
        <li key={c.opId + c.bondId} className="flex flex-wrap items-center gap-1"><b className="text-ink">{opName.get(c.opId)?.name ?? c.opId}</b>多算{bchip(c.bondId, { small: true })}：带变形同构体 + {r ? (r.equipIds.length > 1 ? '任一件' + r.label : r.label) : '对应装备'}</li>); })}</ul>
    </Box>
  );
}

const MODE_ROUNDS: Record<string, number> = { mode_single_funny: 9 };

/** bond id → bond chip with the bond's icon (falls back to the id when the bond is not in this season) */
function bondChipFor(season: string, bondMap: Map<string, SeasonData['bonds'][number]>) {
  return (id: string, o: { small?: boolean; off?: boolean; link?: boolean; extra?: string } = {}) => {
    const b = bondMap.get(id);
    return b ? <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} small={o.small} off={o.off} link={o.link ?? true} extra={o.extra} /> : <span key={id} className="num">{id}</span>;
  };
}
function TimelineBox({ l, d, targets, formRound, setFormRound, modeId, setModeId, bondMap, duet, season }: { season: string; l: Lineup; d: SeasonData; targets: string[]; formRound: number; setFormRound: (n: number) => void; modeId: string; setModeId: (s: string) => void; bondMap: Map<string, SeasonData['bonds'][number]>; duet: boolean }) {
  const rounds = MODE_ROUNDS[modeId] ?? 14;
  const { rows, hits } = layerTimeline(l.metrics, d.bonds, targets, formRound, rounds);
  const mode = d.modes.find((m) => m.id === 'mode.' + modeId);
  const shop = shopTable(mode?.shopLevels as never);
  return (
    <Box title="回合推演（当前方案）" right={<span className="text-xs text-muted">从“成型回合”起按典型叠层累计，成型前不算（偏保守）。最后一回合是领袖轮，只算休整期叠层</span>}>
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-muted">
        <label>成型回合 <input type="number" min={1} max={rounds} value={formRound} onChange={intIn(1, rounds, setFormRound)} className="w-12 h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink" /></label>
        <label>模式 <select value={modeId} onChange={(e) => setModeId(e.target.value)} className="h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink">
          {d.modes.filter((m) => m.type === 'SINGLE').map((m) => <option key={m.id} value={m.id.slice(5)}>{m.name}</option>)}
        </select></label>
        <span>总回合 {rounds}（PRTS：标准独立模拟 14 回合，极速模拟 9 回合）</span>
      </div>
      <div className="overflow-x-auto"><table className="tbl min-w-[560px]"><thead><tr><th>盟约</th>{rows.map((r) => <th key={r.round} className="text-right" title={r.round === rounds ? '领袖轮：战斗内效果不能叠层（PRTS 帮助页），只计休整期叠层' : undefined}>{r.round === rounds ? r.round + ' 领袖' : r.round}</th>)}</tr></thead>
        <tbody>{targets.map((b) => <tr key={b}><td className="whitespace-nowrap">{bondChipFor(season, bondMap)(b, { small: true })}</td>{rows.map((r) => <td key={r.round} className={'num text-right ' + (r.round < formRound ? 'text-dim' : '')}>{r.layers[b]}</td>)}</tr>)}</tbody></table></div>
      {hits.length > 0 && <ul className="mt-2 text-xs text-muted">{hits.map((h, i) => <li key={i} className="flex flex-wrap items-center gap-1">{bondChipFor(season, bondMap)(h.bondId, { small: true })}{h.label}：{h.round ? `第 ${h.round} 回合` : '本模式内达不到'}</li>)}</ul>}
      {shop.length > 0 && (
        <div className="mt-3">
          <div className="mb-1 text-xs text-muted">调度中心升级（解包 shopLevelDataDict；“每回合 -1，升级后重置”只见于 PRTS 帮助页，单一来源）</div>
          <div className="overflow-x-auto"><table className="tbl min-w-[480px] table-fixed"><thead><tr><th className="w-[6em] text-right">等级</th><th className="text-right">升到下一级所需资金（初始）</th><th className="w-[7em] text-right">刷新栏位</th><th className="w-[7em] text-right">装备栏位</th></tr></thead>
            <tbody>{shop.map((s) => <tr key={s.level}><td className="num text-right">{s.level}</td><td className="num text-right">{s.upgradePrice >= 99 ? '—（满级）' : s.upgradePrice}</td><td className="num text-right">{s.slots}</td><td className="num text-right">{s.items}</td></tr>)}</tbody></table></div>
          <p className="mt-1 text-xs text-dim">每回合基础资金收入不在客户端数据中，暂不推演资金曲线。</p>
          <div className="mt-3 border-t border-line pt-3">
            <div className="mb-1 text-sm text-ink">运营规划：升本时机与晋升奖励</div>
            <OperationPlanner levels={shop.map((s) => ({ level: s.level, upgradePrice: s.upgradePrice }))} rounds={rounds} defaultDuet={duet} />
          </div>
        </div>
      )}
    </Box>
  );
}
function PlacementBox({ l, d, opName }: { l: Lineup; d: SeasonData; opName: Map<string, Operator> }) {
  const maps = (d as unknown as { maps?: { id: string; code: string; name: string; fields: (FieldLite & { index: number })[] }[] }).maps ?? [];
  const [mapId, setMapId] = useState(maps[0]?.id ?? '');
  const [fi, setFi] = useState(0);
  const m = maps.find((x) => x.id === mapId);
  const field = m?.fields[fi];
  const res = useMemo(() => {
    if (!field) return null;
    const egirActive = l.metrics.activeBondIds?.includes('bond.egirShip');
    const units = l.opIds.map((id) => { const o = opName.get(id)!; const rid = o.rangeIds?.base; return { id, name: o.name, position: o.position ?? null, profession: o.profession, isEgir: o.bondIds.includes('bond.egirShip') || (egirActive && o.bondIds.includes('bond.maniShip')), range: rid ? (d.season.ranges?.[rid] ?? (d as CalcData).diy?.ranges?.[rid] ?? null) : null, diy: isDiyId(id) }; });
    return suggestPlacement(field, units, (l.pairs ?? []).map((p) => ({ back: p.back, front: p.front })));
  }, [field, l, d, opName]);
  if (!maps.length) return null;
  const names = Object.fromEntries([...opName.values()].map((o) => [o.id, o.name]));
  return (
    <Box title="站位推荐（示意）" right={<span className="text-xs text-muted">满足“身前一格”配对 + 阻挡/远程位置启发式</span>}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted">
        <label>战场 <select value={mapId} onChange={(e) => { setMapId(e.target.value); setFi(0); }} className="h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink">{maps.map((x) => <option key={x.id} value={x.id}>{x.code} {x.name}</option>)}</select></label>
        <label>场地 <select value={fi} onChange={(e) => setFi(Number(e.target.value))} className="h-7 rounded-[var(--r-sm)] border border-line2 bg-panel px-1.5 text-ink">{m?.fields.map((f, i) => <option key={i} value={i}>场地 {f.index}</option>)}</select></label>
      </div>
      {field && res && <PlacementBoard field={field} placements={res.placements} names={names} />}
      {res && (
        <ul className="mt-2 list-disc pl-4 text-xs text-muted">
          {res.satisfied.map((p, i) => <li key={'s' + i}>{names[p.front]} 在 {names[p.back]} 身前 ✓</li>)}
          {res.placements.some((p) => p.roadCovered != null) && <li>攻击范围覆盖的敌人路线格：{res.placements.filter((p) => p.roadCovered != null).map((p) => `${names[p.opId]} ${p.roadCovered}`).join('，')}</li>}
          {res.unsatisfied.map((p, i) => <li key={'u' + i} className="text-warn">{names[p.front]} 在 {names[p.back]} 身前：{p.why}</li>)}
          {res.unplaced.length > 0 && <li className="text-warn">未能放下：{res.unplaced.map((x) => names[x]).join('、')}</li>}
          {res.notes.map((n, i) => <li key={'n' + i}>{n}</li>)}
        </ul>
      )}
    </Box>
  );
}
function DiyBox({ d, kw, diy, setDiy, locked, setLocked, q, setQ, bondMap }: { d: CalcData; kw?: Record<string, string>; diy: string[]; setDiy: (v: string[]) => void; locked: string[]; setLocked: (v: string[]) => void; q: string; setQ: (v: string) => void; bondMap: Map<string, SeasonData['bonds'][number]> }) {
  const { rules, candidates, ruleTexts } = d.diy!;
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const tiers = Object.keys(rules.limitPerTier).map(Number).sort((a, b) => a - b);
  const count = (t: number) => diy.filter((id) => byId.get(id)?.tier === t).length;
  const bname = (b: string) => bondMap.get(b)?.name ?? b;
  // one row per character; tier buttons pick the slot tier
  const chars = [...new Map(candidates.map((c) => [c.charId, c])).values()]
    .filter((c) => hitKw(kw?.[c.id] ?? c.name, q) || c.bondIds.some((b) => bname(b).includes(q)) || (c.professionName ?? '').includes(q));
  const groups = [...new Set(chars.flatMap((c) => c.bondIds))].sort((a, b) => Number(a === 'bond.emptyShip') - Number(b === 'bond.emptyShip') || bname(a).localeCompare(bname(b), 'zh'));
  const pickTier = (charId: string, tier: number) => {
    const c = candidates.find((x) => x.charId === charId && x.tier === tier);
    if (!c) return;
    if (diy.includes(c.id)) { setDiy(diy.filter((x) => x !== c.id)); setLocked(locked.filter((x) => x !== c.id)); return; }
    const old = diy.filter((x) => byId.get(x)?.charId === charId);
    setLocked(locked.filter((x) => !old.includes(x)));
    setDiy(resolveDiyPicks(d.diy, [...diy.filter((x) => !old.includes(x)), c.id]).kept.map((x) => x.id));
  };
  return (
    <Box title="②+ 自选干员（本局）" right={<span className="text-xs text-muted">{tiers.map((t) => `${tierLabel(t)} 阶 ${count(t)}/${rules.limitPerTier[t]}`).join('，')}</span>}>
      <p className="mb-2 text-xs text-dim">每局开始时从每阶各选 0~{Math.max(...tiers.map((t) => rules.limitPerTier[t]))} 名已配置的自选干员，点 {tiers.map((t) => tierLabel(t)).join('/')} 选择放入的阶。自选干员没有卫戍特质，只按阶级与盟约参与激活和评分，不产生叠层；所属盟约是按阵营推导的（推测），标“存疑”的换一种匹配规则结果会不同。</p>
      <input aria-label="筛选自选干员" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="干员名、外号、拼音、盟约或职业" className="mb-2 w-full h-9 rounded-[var(--r-md)] border border-line2 bg-panel px-2.5 text-sm" />
      {diy.length > 0 && <div className="mb-2 flex flex-wrap gap-1 text-xs">{diy.map((id) => <button key={id} type="button" onClick={() => { setDiy(diy.filter((x) => x !== id)); setLocked(locked.filter((x) => x !== id)); }} className="mini !text-accent2" title="点击移除">{tierLabel(byId.get(id)?.tier ?? 0)} {byId.get(id)?.name} ×</button>)}<button type="button" className="mini" onClick={() => { setLocked(locked.filter((x) => !isDiyId(x))); setDiy([]); }}>清空自选</button></div>}
      <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
        {groups.map((g) => (
          <div key={g}>
            <div className="mb-1 text-[11px] text-accent">【{bname(g)}】</div>
            <div className="flex flex-wrap gap-1">
              {chars.filter((c) => c.bondIds[0] === g || (c.bondIds.includes(g) && !groups.includes(c.bondIds[0]))).map((c) => {
                const sel = diy.find((x) => byId.get(x)?.charId === c.charId);
                return (
                  <span key={c.charId} className={'inline-flex items-stretch overflow-hidden rounded-[var(--r-sm)] border bg-panel text-[13px] leading-6 ' + (sel ? 'border-accent2/70' : 'border-line2')}>
                    <span className={'px-1.5 ' + (sel ? 'text-accent2' : 'text-muted')} title={[c.professionName, c.bondIds.map(bname).join(' / '), c.altBondIds?.length ? '存疑：另一种写法为 ' + c.altBondIds.map(bname).join(' / ') : '', c.isSystem ? '系统特派干员（无需持有）' : '', c.regularOpId ? '常规池也有此干员' : ''].filter(Boolean).join(' · ')}>{c.name}{c.altBondIds?.length ? '?' : ''}{c.isSystem ? '·特派' : ''}</span>
                    {tiers.map((t) => { const id = candidates.find((x) => x.charId === c.charId && x.tier === t)?.id; const on = !!id && diy.includes(id); return (
                      <button key={t} type="button" disabled={!id || (!on && count(t) >= rules.limitPerTier[t])} onClick={() => pickTier(c.charId, t)} className={'rounded-none border-l border-line2 px-1.5 disabled:opacity-30 ' + (on ? 'bg-accent2/20 text-accent2' : 'text-dim')} title={`放入第 ${t} 阶`}>{tierLabel(t)}</button>); })}
                    {sel && <button type="button" onClick={() => setLocked(locked.includes(sel) ? locked.filter((x) => x !== sel) : [...locked, sel])} className={'rounded-none border-l border-line2 px-1.5 ' + (locked.includes(sel) ? 'bg-accent2/20 text-accent2' : 'text-dim')} title="锁定为在场">场</button>}
                  </span>);
              })}
            </div>
          </div>
        ))}
      </div>
      {(ruleTexts?.length ?? 0) > 0 && (
        <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted">自选规则（{ruleTexts!.length}）</summary>
          <ul className="mt-1 space-y-1 text-xs text-muted">{ruleTexts!.map((r) => <li key={r.id}><b className="text-ink">{r.title}</b>（{r.status === 'confirmed' ? '已确认' : r.status === 'inferred' ? '推断' : r.status === 'unknown' ? '未知' : r.status}）：{r.text}</li>)}</ul>
          <p className="mt-1 text-xs text-dim">候选名单：全部能拿到的 6★，去掉本赛季固定名单里的，加上系统特派干员。实际能选哪些看你有没有这名干员。</p>
        </details>
      )}
    </Box>
  );
}