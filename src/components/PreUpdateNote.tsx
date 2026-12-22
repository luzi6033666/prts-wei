import fs from 'node:fs';
import path from 'node:path';
import { eraOfItem, tally, updateLabel } from '@/lib/eras';
import { impactOf } from '@/lib/impact';
import { loadUpdates } from '@/lib/research';
import { eraOf } from '@/lib/versions';
import { getView } from '@/lib/view';

/** “改了什么 → · 调整后的新帖（N 篇）→”, each only when the page exists; null when neither does */
export function UpdateLinks({ season }: { season: string }) {
  const label = updateLabel(season);
  const changes = fs.existsSync(path.join(process.cwd(), 'data', 'derived', season, 'changes.json'));
  const S = getView(season).d.season;
  const since = (loadUpdates(season)?.posts ?? []).filter((p) => eraOf(S, p.date) === 'current').length;
  return (
    <>
      {changes && <> <a className="lnk" href={'/' + season + '/changes/'}>{label}改了什么 →</a></>}
      {since > 0 && <>{changes ? ' · ' : ' '}<a className="lnk" href={'/' + season + '/guides/updates/'}>{label}后的新帖（{since} 篇）→</a></>}
    </>
  );
}

/**
 * On pages built from player posts, after an in-season balance update: says how many of the page's items rest only on
 * posts from before the update (src/lib/eras.ts counts them from the cited posts' dates), links to what changed and
 * to the posts written since. Nothing is shown while the season has not been adjusted, or when every item is newer.
 * `items` are the page's entries (anything with sourceId / postId / date inside); `what` counts them (“个流派”);
 * `chips` says the page marks each old entry with a VersionChip. `impact` (same order as `items`, defaults to them) is
 * what each entry names, to count the old entries that rely on something the update changed (src/lib/impact.ts).
 */
export default function PreUpdateNote({ season, items, impact, what = '条', chips = false }: { season: string; items?: unknown[]; impact?: unknown[]; what?: string; chips?: boolean }) {
  const label = updateLabel(season);
  if (!label) return null;
  const links = <UpdateLinks season={season} />;
  if (!items) {
    return (
      <p className="mb-4 rounded-[var(--r-md)] bg-accent2/10 px-3 py-2 text-[13px] leading-relaxed text-ink" id="pre-update-note">
        这里的玩家说法大多来自 {label}之前，调整过的盟约和干员，相关说法可能已经过时。{links}
      </p>
    );
  }
  const t = tally(season, items);
  const old = t.before + t.mixed;
  if (!old) return null;
  const span = t.oldest && t.newest && t.before === t.total ? `（${t.oldest.slice(5)} 至 ${t.newest.slice(5)}）` : '';
  // counted among the old entries only (before / mixed), so “其中” never exceeds the number just given
  const touched = items.filter((it, i) => ['before', 'mixed'].includes(eraOfItem(season, it)) && impactOf(season, (impact ?? items)[i])).length;
  const touchedText = touched ? <>其中 <b>{touched}</b> {what}用到了调整改过的盟约、干员或策略{chips ? '，各条下面列着改了什么' : ''}。</> : null;
  return (
    <p className="mb-4 rounded-[var(--r-md)] bg-accent2/10 px-3 py-2 text-[13px] leading-relaxed text-ink" id="pre-update-note" data-before={t.before} data-total={t.total} data-touched={touched}>
      {t.before === t.total
        ? <>本页 {t.total} {what}全部来自 <b>{label}之前</b>的帖子{span}，写的是调整前的版本。{touchedText ?? '调整改过的盟约和干员，这些说法可能已经不适用。'}</>
        : <>本页 {t.total} {what}里，{t.before} {what}只来自 <b>{label}之前</b>的帖子{t.mixed ? `，${t.mixed} ${what}部分来自之前` : ''}{chips ? `，已标“${label}前”` : ''}。{touchedText}</>}
      {links}
    </p>
  );
}
