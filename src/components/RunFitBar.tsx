'use client';
import { hasLimits, type Fit } from '@/lib/runFit';
import type { Run } from '@/lib/run';

/** above a list of playstyles while a run is on: what limits it, and a switch to hide what cannot be played */
export function RunFitBar({ season, run, only, onOnly, ok, total }: { season: string; run: Run | null; only: boolean; onOnly: (v: boolean) => void; ok: number; total: number }) {
  if (!hasLimits(run)) return null;
  const v = run.view;
  const parts = [v.mode, v.absent.length > 0 && `缺席 ${v.absent.length} 个盟约`, v.banned.length > 0 && `禁用 ${v.banned.length} 名干员`].filter(Boolean).join('，');
  return (
    <div className="enter mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[var(--r-md)] bg-accent/8 px-3 py-2 text-[13px] text-muted" id="run-fit-bar">
      <span><b className="font-medium text-ink">按本局排</b>（{parts}）：盟约都在的 <b className="num text-ink">{ok}</b> / {total} 个，排在前面</span>
      <label className="inline-flex cursor-pointer items-center gap-1.5"><input type="checkbox" checked={only} onChange={(e) => onOnly(e.target.checked)} />只看这些</label>
      <a className="lnk ml-auto" href={`/${season}/#sf-1`}>改简报 →</a>
    </div>
  );
}

export function FitLine({ fit, name, lineup }: { fit: Fit; name: (bondId: string) => string; /** whose lineup the banned operators are in */ lineup: string }) {
  if (!fit.bonds.length && !fit.ops.length) return null;
  return (
    <span className="block text-xs text-warn" data-fit={fit.bonds.length}>
      {fit.bonds.length > 0 && <>这局用不了：{fit.bonds.map((b) => `${name(b.id)}（${b.why}）`).join('、')}。</>}
      {fit.ops.length > 0 && <>{lineup}里的 {fit.ops.join('、')} 被禁用。</>}
    </span>
  );
}
