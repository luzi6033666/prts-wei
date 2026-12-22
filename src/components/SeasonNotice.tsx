import fs from 'node:fs';
import path from 'node:path';
import NoticeClose from './NoticeClose';

/** data/notice.json: a temporary note per season, e.g. while a game update is live but its data is not imported yet */
type Notice = { tag?: string; text: string; link?: { href: string; label: string } };
function notice(season: string): Notice | null {
  const p = path.join(process.cwd(), 'data', 'notice.json');
  return fs.existsSync(p) ? ((JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, Notice>)[season] ?? null) : null;
}

/** One line on every page of the season. Closing it hides this notice (by its text) until the next one is written. */
export default function SeasonNotice({ season }: { season: string }) {
  const n = notice(season);
  if (!n) return null;
  let h = 5381;
  for (const c of season + n.text) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  const key = 'n' + h.toString(36);
  return (
    <>
      <style>{`html[data-notice="${key}"] #season-notice{display:none}`}</style>
      <div className="mt-4 flex items-center gap-x-2 rounded-[var(--r-md)] bg-panel2 py-1.5 pl-3 pr-1.5 text-[13px]" role="note" id="season-notice">
        <span className="tg y shrink-0">{n.tag ?? '数据待更新'}</span>
        <span className="min-w-0 truncate text-muted" title={n.text}>{n.text}</span>
        {n.link && <a href={n.link.href} {...(/^https?:/.test(n.link.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="lnk ml-auto shrink-0">{n.link.label} →</a>}
        <NoticeClose k={key} />
      </div>
    </>
  );
}
