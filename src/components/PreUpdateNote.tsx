import fs from 'node:fs';
import path from 'node:path';
import { getView } from '@/lib/view';

/**
 * On pages built from player posts: most of them predate the season's in-season balance update, so claims about the
 * changed bonds and operators may be out of date. Shown while the season has such an update and a change list.
 */
export default function PreUpdateNote({ season }: { season: string }) {
  const s = getView(season).d.season;
  const at = s.dates.balanceUpdate?.value;
  if (!at || !fs.existsSync(path.join(process.cwd(), 'data', 'derived', season, 'changes.json'))) return null;
  const day = at.slice(5, 10).replace('-', '月').replace(/^0/, '') + '日';
  return (
    <p className="mb-4 rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted" id="pre-update-note">
      这里的玩家说法大多来自 {day}更新调整之前。调整过的盟约和干员，相关说法可能已经过时。<a className="lnk" href={'/' + season + '/changes/'}>看改了什么 →</a>
    </p>
  );
}
