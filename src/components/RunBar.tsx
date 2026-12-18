'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { conflictsOf, endRun, restoreRun, setPin, useRun, RUN_HOURS, type Run } from '@/lib/run';
import { BondChip } from './BondChip';
import { Clash } from './RunPinButton';
import { VersionChip } from './VersionChip';

/**
 * 本局: one line fixed to the bottom of every page while a run is on (lib/run.ts) — the pinned playstyle or the core bond,
 * how much of the briefing limits it, and the calculator. It opens upwards into the playstyle's tempo and final lineup and
 * the briefing. On the opening page itself it waits until a core bond is picked: before that the form above says it all.
 * Its height is --run-h (globals.css, html[data-run]), which the page bottom and other sticky bars make room for.
 */
export default function RunBar({ seasons, current }: { seasons: string[]; current: string }) {
  const path = usePathname() ?? '/';
  const segs = path.split('/').filter(Boolean);
  const season = seasons.includes(segs[0]) ? segs[0] : current;
  const onStart = segs.length === 0 || (segs.length === 1 && seasons.includes(segs[0]));
  const run = useRun(season);
  const [open, setOpen] = useState(false);
  const [ended, setEnded] = useState<{ season: string; run: Run } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const show = !!run && (!onStart || !!run.pin || !!run.view.core);
  const undo = !show && ended?.season === season ? ended.run : null;

  useEffect(() => { document.documentElement.toggleAttribute('data-run', show || !!undo); }, [show, undo]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(() => setEnded(null), 10000);
    return () => clearTimeout(t);
  }, [ended]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', key); window.addEventListener('pointerdown', away);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', away); };
  }, [open]);

  if (undo) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line2 bg-panel" id="run-ended" role="status">
        <div className="mx-auto flex h-12 max-w-[1200px] items-center gap-3 px-4 text-sm text-muted md:px-8">
          这局已经清掉了。<button type="button" className="h-8 px-1 text-accent hover:underline" onClick={() => { restoreRun(season, undo); setEnded(null); }}>撤销</button>
        </div>
      </div>
    );
  }
  if (!show || !run) return null;

  const { view: v, pin } = run;
  const home = `/${season}/`;
  const clash = pin ? conflictsOf(run, pin) : null;
  const nClash = clash ? clash.bonds.length + clash.ops.length : 0;
  const bad = new Set([...v.absent, ...v.out].map((b) => b.id));
  const banned = new Set(v.banned.map((o) => o.id));
  const calc = pin?.calc ?? `/${season}/calculator/` + (v.core ? '?bonds=' + v.core.id : '');
  const onCalc = segs[1] === 'calculator';
  const limits = [v.absent.length > 0 && `缺席 ${v.absent.length}`, v.banned.length > 0 && `禁用 ${v.banned.length}`].filter(Boolean).join(' · ');
  const end = () => { setEnded({ season, run }); setOpen(false); endRun(season); };
  const coreHref = v.core && `/${season}/guides/bonds/${encodeURIComponent(v.core.id.slice(v.core.id.indexOf('.') + 1))}/`;

  return (
    <div ref={box} className="fixed inset-x-0 bottom-0 z-30 border-t border-line2 bg-panel" id="run-bar" role="region" aria-label="本局">
      {open && (
        <div className="max-h-[min(70vh,36rem)] overflow-y-auto overscroll-contain border-b border-line" id="run-panel">
          <div className="mx-auto grid max-w-[1200px] gap-x-10 gap-y-5 px-4 py-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:px-8">
            <section className="min-w-0">
              {pin ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h2 className="text-[15px] font-medium text-ink">{pin.name}</h2>
                    <VersionChip era={pin.era} label={pin.label} />
                    <span className="flex gap-x-3 text-sm">{pin.links.map(([t, h]) => <a key={h} className="lnk" href={h}>{t} →</a>)}</span>
                    <button type="button" id="run-unpin" className="ml-auto h-8 text-xs text-muted hover:text-ink" onClick={() => setPin(season, null)}>取消固定</button>
                  </div>
                  {clash && nClash > 0 && <p className="mt-2 text-sm text-warn" id="run-clash"><Clash c={clash} /></p>}
                  <dl className="mt-3 space-y-2.5 text-sm">
                    <Item t="盟约"><span className="flex flex-wrap gap-1">{pin.bonds.map((b) => <BondChip key={b.id} season={season} id={b.id} name={b.name} kind={b.kind} small off={bad.has(b.id)} />)}</span></Item>
                    {pin.strats.length > 0 && <Item t="指令"><span className="flex flex-wrap gap-1">{pin.strats.map((s) => <a key={s.href} className="chip" href={s.href}>{s.img && <img src={s.img} alt="" width={20} height={20} className="th" />}{s.name}</a>)}</span></Item>}
                    {pin.tempo.length > 0 && <Item t="节奏"><ol className="space-y-0.5" id="run-tempo">{pin.tempo.map((x, i) => <li key={i}>{x}</li>)}</ol></Item>}
                    {pin.lineup.length > 0 && <Item t="最终阵容">{pin.lineup.map((o, i) => <span key={i}>{i > 0 && '、'}{o.id && banned.has(o.id) ? <s className="text-warn">{o.name}</s> : o.name}</span>)}</Item>}
                  </dl>
                </>
              ) : (
                <>
                  <h2 className="text-[15px] font-medium text-ink">还没定流派</h2>
                  <p className="mt-1 text-sm text-muted">在流派页点“本局打这个”，节奏和最终阵容就会留在这里。<a className="lnk" href={home + (v.core ? '#sf-result' : '#sf-2')}>{v.core ? `看【${v.core.name}】怎么打` : '去选大盟约'} →</a></p>
                </>
              )}
            </section>
            <section className="min-w-0 border-line max-md:border-t max-md:pt-4">
              <h2 className="text-[15px] font-medium text-ink">这局的简报</h2>
              {run.q ? (
                <dl className="mt-3 space-y-2.5 text-sm">
                  {v.mode && <Item t="模式">{v.mode}</Item>}
                  {v.map && <Item t="地图"><a className="lnk" href={v.map.href}>战场 {v.map.name}</a></Item>}
                  {v.leader && <Item t="最终领袖"><a className="lnk inline-flex items-center gap-1" href={v.leader.href}>{v.leader.img && <img src={v.leader.img} alt="" width={20} height={20} className="th" />}{v.leader.name}</a></Item>}
                  {v.foes.length > 0 && <Item t="特训敌人">{v.foes.join('、')}</Item>}
                  {v.core && <Item t="大盟约"><BondChip season={season} id={v.core.id} name={v.core.name} kind={v.core.kind} small /></Item>}
                  {v.absent.length > 0 && <Item t="缺席"><span className="flex flex-wrap gap-1">{v.absent.map((b) => <BondChip key={b.id} season={season} id={b.id} name={b.name} kind={b.kind} small off />)}</span></Item>}
                  {v.banned.length > 0 && <Item t="禁用"><span className="flex flex-wrap gap-1">{v.banned.map((o) => <a key={o.id} className="chip" href={`/${season}/operators/${encodeURIComponent(o.id.slice(3))}/`}>{o.img && <img src={o.img} alt="" width={20} height={20} className="th" />}{o.name}</a>)}</span></Item>}
                </dl>
              ) : <p className="mt-1 text-sm text-muted">没填。填了缺席的盟约和禁用的干员，流派页和计算器会避开它们。</p>}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <a className="lnk" href={home + '#sf-1'}>{run.q ? '改简报' : '去填'} →</a>
                <button type="button" id="run-end" className="h-8 text-muted hover:text-warn" onClick={end}>结束这局</button>
                <span className="text-[11px] text-dim">只存在你的浏览器里，{RUN_HOURS} 小时没动就自动清掉</span>
              </div>
            </section>
          </div>
        </div>
      )}
      <div className="mx-auto flex h-12 max-w-[1200px] items-center gap-2.5 px-4 md:gap-3 md:px-8">
        <span className="shrink-0 text-xs text-dim">本局</span>
        <span className="flex min-w-0 flex-1 items-center gap-2" id="run-what">
          {pin ? <a className="lnk truncate text-sm font-medium" href={pin.href}>{pin.name}</a>
            : v.core ? <a href={coreHref!} className="flex shrink-0"><BondChip season={season} id={v.core.id} name={v.core.name} kind={v.core.kind} link={false} small /></a>
              : <span className="truncate text-sm text-ink">{v.mode ?? '填了简报，还没选大盟约'}</span>}
          {pin && <span className="hidden min-w-0 items-center gap-1 overflow-hidden lg:flex">{pin.bonds.map((b) => <BondChip key={b.id} season={season} id={b.id} name={b.name} kind={b.kind} link={false} small off={bad.has(b.id)} />)}</span>}
          {!pin && v.core && <a className="lnk hidden truncate text-sm sm:inline" href={home + '#sf-result'}>挑一个流派 →</a>}
        </span>
        <button type="button" id="run-toggle" aria-expanded={open} aria-controls="run-panel" onClick={() => setOpen((x) => !x)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--r-md)] px-2 text-xs text-muted hover:bg-panel2 hover:text-ink">
          {nClash > 0 ? <span className="num text-warn">{nClash} 处用不了</span> : <span className="num">{limits || (open ? '收起' : '详情')}</span>}
          <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true" className={'transition-transform ' + (open ? '' : 'rotate-180')}><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="sr-only">{open ? '收起本局详情' : '展开本局详情'}</span>
        </button>
        {!onCalc && <a href={calc} id="run-calc" className="btn h-9 shrink-0 whitespace-nowrap px-3 text-[13px]">算阵容</a>}
      </div>
    </div>
  );
}

function Item({ t, children }: { t: string; children: ReactNode }) {
  return <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2"><dt className="pt-0.5 text-xs text-muted">{t}</dt><dd className="min-w-0 text-ink">{children}</dd></div>;
}
