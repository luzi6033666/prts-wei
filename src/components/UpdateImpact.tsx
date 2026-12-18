import type { ReactNode } from 'react';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { impactBrief, staleImpact, type Impact } from '@/lib/impact';
import { UpdateLinks } from './PreUpdateNote';
import { ImpactLine } from './VersionChip';

export { impactBrief };

/** one line under a list entry: “用到 12.02 调整改过的：叙拉古、二重奏 等 5 处” */
export function UpdateImpactLine({ season, x, era }: { season: string; x: unknown; era?: Parameters<typeof staleImpact>[2] }) {
  return <ImpactLine label={updateLabel(season)} names={impactBrief(season, x, era)} />;
}

/**
 * On a guide's own page: everything the balance update changed that this write-up relies on, so a reader can tell
 * which parts of an older guide may no longer hold. Shows nothing for write-ups from after the update.
 * The first few changes are listed, the rest fold, so the guide itself starts on the first screen. `otherwise` is shown
 * when nothing the write-up uses has changed (the page-level note, which would only repeat this box otherwise).
 */
const FIRST = 3;
export default function UpdateImpact({ season, x, what = '这套打法', era, otherwise = null }: { season: string; x: unknown; what?: string; era?: Parameters<typeof staleImpact>[2]; otherwise?: ReactNode }) {
  const label = updateLabel(season);
  const e = label ? era ?? eraOfItem(season, x) : 'current';
  const im: Impact | null = label ? staleImpact(season, x, e) : null;
  if (!label || !im) return <>{otherwise}</>;
  const line = (h: Impact['hits'][number]) => <li key={h.id}><span className="text-ink">{h.id.startsWith('bond.') ? `【${h.name}】` : h.name}</span>：{h.what}</li>;
  const when = e === 'mixed' ? `，依据有一部分写于 ${label}之前` : e === 'sameDay' ? `写于 ${label}当天` : e === 'unknown' ? '看不出写于哪个版本' : `写于 ${label}之前`;
  return (
    <div className="mb-4 border-l-2 border-warn bg-warn/5 px-3 py-2 text-sm" id="update-impact" data-hits={im.hits.length}>
      <p className="text-ink">{what}{when}，用到的下面这些{e === 'unknown' ? '在调整里' : '后来'}改了：</p>
      {im.counts.length > 0 && (
        <p className="mt-1 text-xs text-ink">
          按调整后的盟约归属，列出的干员里{im.counts.map((c, i) => <span key={c.bondId}>{i ? '，' : ''}【{c.name}】从 <b className="num">{c.before}</b> 人变成 <b className="num">{c.after}</b> 人</span>)}。
        </p>
      )}
      <ul className="mt-1 space-y-0.5 text-xs text-muted">
        {im.hits.slice(0, FIRST).map(line)}
      </ul>
      {im.hits.length > FIRST && (
        <details className="mt-0.5 text-xs text-muted">
          <summary className="cursor-pointer text-ink">还有 {im.hits.length - FIRST} 处</summary>
          <ul className="mt-0.5 space-y-0.5">{im.hits.slice(FIRST).map(line)}</ul>
        </details>
      )}
      <p className="mt-1 text-[11px] text-dim">这里只列数据上的差别，打法还成不成立，要看调整后的新帖。<UpdateLinks season={season} /></p>
    </div>
  );
}
