import fs from 'node:fs';
import path from 'node:path';

/** data/notice.json: a temporary note per season, e.g. while a game update is live but its data is not imported yet */
type Notice = { tag?: string; text: string; link?: { href: string; label: string } };
function notice(season: string): Notice | null {
  const p = path.join(process.cwd(), 'data', 'notice.json');
  return fs.existsSync(p) ? ((JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, Notice>)[season] ?? null) : null;
}

export default function SeasonNotice({ season }: { season: string }) {
  const n = notice(season);
  if (!n) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[var(--r-md)] bg-panel2 px-4 py-2.5 text-sm" role="note" id="season-notice">
      <span className="tg y">{n.tag ?? '数据待更新'}</span>
      <span className="text-muted">{n.text}</span>
      {n.link && <a href={n.link.href} {...(/^https?:/.test(n.link.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="lnk ml-auto">{n.link.label} →</a>}
    </div>
  );
}
