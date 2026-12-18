import { seasonMeta } from '@/lib/pageMeta';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { DayStrip, UpdatePostCard, UpdatesNote, claimTypes, dayLabel, knownArchetypes } from '@/components/analysis/updates';
import UpdatesFilter from '@/components/UpdatesFilter';
import { VersionChip } from '@/components/VersionChip';
import { loadUpdates, updatesByDay } from '@/lib/research';
import { currentBlock, eraOf, hasUpdate } from '@/lib/versions';
import { getView, seasonParams } from '@/lib/view';

export const generateMetadata = seasonMeta('攻略动态', ({ d }, name) => loadUpdates(d.season.id)
  ? `每天从森空岛和 B 站的新帖里摘出${name}的打法，附原帖原话，没人工复查过。`
  : `${name}没有定期检索新帖。`);
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

/** the digest shows whole days, newest first, until it has at least this many posts; the rest is one page per day */
const RECENT_MIN = 15;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const f = loadUpdates(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="攻略动态" /><Missing reason="该赛季没有定期检索" /></div>);
  const known = knownArchetypes(season);
  const last = f._meta.runs?.[f._meta.runs.length - 1];
  const days = updatesByDay(f);
  const S = getView(season).d.season;
  const cb = hasUpdate(S) ? currentBlock(S) : null;
  const label = cb?.label ?? null;
  const since = f.posts.filter((p) => eraOf(S, p.date) === 'current').length;
  const recent: typeof days = [];
  for (const d of days) { if (recent.reduce((n, x) => n + x.posts.length, 0) >= RECENT_MIN) break; recent.push(d); }
  return (
    <div>
      <PageHead
        kicker="GUIDES · 攻略动态"
        title="攻略动态"
        sub={<GuideZoneNote kinds={['exp']}>每天抓取森空岛和 B 站的新帖，自动摘出结论，引文逐字对过原帖。<b className="text-warn">没人工复查过，也还没并进整理好的攻略</b>{f._meta.lastRun && <> · 最近检索 <span className="num">{f._meta.lastRun.slice(0, 16).replace('T', ' ')}</span></>}</GuideZoneNote>}
      />
      <UpdatesNote last={last} />
      {f.posts.length === 0 ? <Missing reason="暂无新帖" /> : (
        <>
          <Section title="按日期看" note={`共 ${f.posts.length} 篇` + (label ? `，${label}后 ${since} 篇` : '') + '，按发帖日期分页'}>
            <DayStrip season={season} days={days.map((d) => ({ day: d.day, n: d.posts.length }))} update={cb} />
          </Section>
          <Section title="最近的帖子">
            <UpdatesFilter types={claimTypes(recent.flatMap((d) => d.posts))}>
            <div className="space-y-6">
              {recent.map((d) => (
                <div key={d.day} data-day-group>
                  <h3 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">{dayLabel(d.day)}<span className="num text-xs font-normal text-dim">{d.posts.length} 篇</span><VersionChip era={eraOf(S, d.day === 'undated' ? null : d.day)} label={label} /><a href={`/${season}/guides/updates/${d.day}/`} className="lnk ml-auto text-xs font-normal">这一天 →</a></h3>
                  <div className="space-y-3">{d.posts.map((p) => <UpdatePostCard key={p.postId} season={season} p={p} known={known} />)}</div>
                </div>
              ))}
            </div>
            </UpdatesFilter>
            {days.length > recent.length && (
              <a href={`/${season}/guides/updates/${days[recent.length].day}/`} className="btn mt-4 w-full text-sm" id="updates-older">
                更早的帖子：{dayLabel(days[recent.length].day)} →
              </a>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
