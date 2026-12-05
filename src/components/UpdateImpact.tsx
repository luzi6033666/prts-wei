import { eraOfItem, updateLabel } from '@/lib/eras';
import { staleImpact, type Impact } from '@/lib/impact';
import { ImpactLine } from './VersionChip';

/** the short form for lists, computed on the server and handed to client components as plain data */
export function impactBrief(season: string, x: unknown, era?: Parameters<typeof staleImpact>[2]): string[] | null {
  const im = staleImpact(season, x, era);
  if (!im) return null;
  const counted = new Set(im.counts.map((c) => c.bondId));   // “炎 2→1 人” already names the bond
  return [...im.counts.map((c) => `${c.name} ${c.before}→${c.after} 人`), ...im.hits.filter((h) => !counted.has(h.id)).map((h) => h.name)].filter((v, i, a) => a.indexOf(v) === i);
}

/** one line under a list entry: “用到 12.02 调整改过的：叙拉古、二重奏 等 5 处” */
export function UpdateImpactLine({ season, x, era }: { season: string; x: unknown; era?: Parameters<typeof staleImpact>[2] }) {
  return <ImpactLine label={updateLabel(season)} names={impactBrief(season, x, era)} />;
}

/**
 * On a guide's own page: everything the balance update changed that this write-up relies on, so a reader can tell
 * which parts of an older guide may no longer hold. Shows nothing for write-ups from after the update.
 */
export default function UpdateImpact({ season, x, what = '这套打法', era }: { season: string; x: unknown; what?: string; era?: Parameters<typeof staleImpact>[2] }) {
  const label = updateLabel(season);
  const e = label ? era ?? eraOfItem(season, x) : 'current';
  const im: Impact | null = label ? staleImpact(season, x, e) : null;
  if (!label || !im) return null;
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
        {im.hits.map((h) => <li key={h.id}><span className="text-ink">{h.id.startsWith('bond.') ? `【${h.name}】` : h.name}</span>：{h.what}</li>)}
      </ul>
      <p className="mt-1 text-[11px] text-dim">这里只列数据上的差别，打法还成不成立，要看调整后的新帖。<a className="lnk" href={`/${season}/changes/`}>{label}改了什么 →</a></p>
    </div>
  );
}
