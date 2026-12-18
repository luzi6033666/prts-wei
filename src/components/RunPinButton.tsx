'use client';
import { conflictsOf, setPin, useRun, type RunPin } from '@/lib/run';

function PinIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true" className="shrink-0">
      <path d="M5.2 2h5.6l-.7 4.2 2.2 2.3v1.1H3.7V8.5l2.2-2.3z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
      <path d="M8 9.8V14" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" />
    </svg>
  );
}

/** pins this playstyle to the bar at the bottom of every page; pressing it again takes it off */
export function RunPinButton({ season, pin, className = '' }: { season: string; pin: RunPin; className?: string }) {
  const on = useRun(season)?.pin?.id === pin.id;
  return (
    <button type="button" data-pin={pin.id} aria-pressed={on} onClick={() => setPin(season, on ? null : pin)} title={on ? '点一下从底部的“本局”里拿掉' : '固定到屏幕底部，翻别的页面也看得到'}
      className={'inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-[var(--r-md)] border px-2.5 text-xs transition-colors '
        + (on ? 'border-accent bg-accent/10 font-medium text-accent ' : 'border-line2 bg-panel text-ink hover:border-field ') + className}>
      <PinIcon on={on} />{on ? '本局在打' : '本局打这个'}
    </button>
  );
}

/** on a playstyle's own page: what it needs that this run does not have. Nothing without a run, or when nothing clashes. */
export function RunFit({ season, pin }: { season: string; pin: RunPin }) {
  const c = conflictsOf(useRun(season), pin);
  if (!c.bonds.length && !c.ops.length) return null;
  return (
    <p className="mb-4 rounded-[var(--r-md)] border-l-2 border-warn bg-warn/5 px-3 py-2 text-sm text-ink" id="run-fit" role="note">
      <Clash c={c} />
    </p>
  );
}

export function Clash({ c }: { c: ReturnType<typeof conflictsOf> }) {
  return (
    <>
      {c.bonds.length > 0 && <>这套打法用到的 {c.bonds.map((b) => `${b.name}（${b.why}）`).join('、')} 用不了。</>}
      {c.ops.length > 0 && <>最终阵容里的 {c.ops.join('、')} 这局被禁用了。</>}
    </>
  );
}
