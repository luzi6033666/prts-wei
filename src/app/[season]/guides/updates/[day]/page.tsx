import type { Metadata } from 'next';
import { clip, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import { GuideZoneNote, PageHead, Section } from '@/components/ui';
import { DayStrip, UpdatePostCard, UpdatesNote, claimTypes, dayLabel, knownArchetypes } from '@/components/analysis/updates';
import UpdatesFilter from '@/components/UpdatesFilter';
import { loadUpdates, updatesByDay } from '@/lib/research';
import { currentBlock, eraOf, hasUpdate } from '@/lib/versions';
import { getView, seasonIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => { const f = loadUpdates(season); return f ? updatesByDay(f).map((d) => ({ season, day: d.day })) : []; });
}
type P = { params: Promise<{ season: string; day: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, day } = await params;
  const f = loadUpdates(season);
  const posts = (f ? updatesByDay(f).find((x) => x.day === day)?.posts : null) ?? [];
  const titles = posts.map((p) => p.title).filter(Boolean).slice(0, 4).join('、');
  return {
    title: '攻略动态 · ' + (day === 'undated' ? '日期未知' : day),
    description: clip(`${day === 'undated' ? '发帖日期未知' : day + ' 发'}的 ${posts.length} 篇${seasonName(getView(season).d.season)}帖子，摘出的打法附原话${titles ? '：' + titles : ''}`),
  };
}

export default async function Page({ params }: P) {
  const { season, day } = await params;
  const f = loadUpdates(season);
  if (!f) notFound();
  const days = updatesByDay(f);
  const i = days.findIndex((d) => d.day === day);
  if (i < 0) notFound();
  const cur = days[i];
  const newer = days[i - 1];
  const older = days[i + 1];
  const known = knownArchetypes(season);
  const S = getView(season).d.season;
  const cb = hasUpdate(S) ? currentBlock(S) : null;
  const era = eraOf(S, day === 'undated' ? null : day);
  const eraNote = !cb ? null
    : era === 'before' ? <> 这一天在 <b className="text-warn">{cb.label}之前</b>，帖子写的是调整前的版本，调整改过的盟约和干员，说法可能已经不适用。</>
    : era === 'sameDay' ? <> 这一天是 {cb.label}当天（<span className="num">{cb.from.slice(11, 16)}</span> 起生效），帖子可能写的是调整前，也可能是调整后。</>
    : null;
  const pager = (
    <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm">
      {newer ? <a className="btn" href={`/${season}/guides/updates/${newer.day}/`}>← {dayLabel(newer.day)}</a> : <a className="btn" href={`/${season}/guides/updates/`}>← 最近的帖子</a>}
      {older && <a className="btn" href={`/${season}/guides/updates/${older.day}/`} id="updates-next-day">{dayLabel(older.day)} →</a>}
    </div>
  );
  return (
    <div>
      <PageHead kicker="GUIDES · 攻略动态" title={'攻略动态 · ' + dayLabel(day)}
        sub={<GuideZoneNote kinds={['exp']}>{day === 'undated' ? '原帖没有发帖日期的' : <><span className="num">{day}</span> 发的帖子</>}，共 {cur.posts.length} 篇。<b className="text-warn">自动摘出，没人工复查过</b>。{eraNote}</GuideZoneNote>} />
      <UpdatesNote />
      <Section title="按日期看" note={<a className="lnk" href={`/${season}/guides/updates/`}>最近的帖子</a>}>
        <DayStrip season={season} days={days.map((d) => ({ day: d.day, n: d.posts.length }))} current={day} update={cb} />
      </Section>
      <Section title={dayLabel(day) + '的帖子'}>
        <UpdatesFilter types={claimTypes(cur.posts)}><div className="space-y-3">{cur.posts.map((p) => <UpdatePostCard key={p.postId} season={season} p={p} known={known} />)}</div></UpdatesFilter>
        {pager}
      </Section>
    </div>
  );
}
