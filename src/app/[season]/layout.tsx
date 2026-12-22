import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getView, isSeason, seasonParams } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';
import VersionLink from '@/components/VersionLink';
import SeasonNotice from '@/components/SeasonNotice';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }

export async function generateMetadata({ params }: { params: Promise<{ season: string }> }): Promise<Metadata> {
  const { season } = await params;
  if (!isSeason(season)) return {};
  const s = getView(season).d.season;
  const tag = s.archive ? s.archive.label : '历史';
  if (s.isCurrent) return {};
  const title = { template: `%s · ${s.name}（${tag}） · 卫戍协议研究所`, default: `${s.name}（${tag}）` };
  // An archived version is mostly the same text as the current one, and Bing showed its calculator instead of the current
  // one (2026-12-23): readers can open it, search engines leave it out (src/app/sitemap.ts skips it too).
  return s.archive ? { title, robots: { index: false, follow: true } } : { title };
}

export default async function SeasonLayout({ children, params }: { children: ReactNode; params: Promise<{ season: string }> }) {
  const { season } = await params;
  if (!isSeason(season)) notFound();
  const s = getView(season).d.season;
  return (
    <>
      <SeasonNotice season={season} />
      {s.archive && (
        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[var(--r-md)] bg-panel2 px-4 py-2.5 text-sm" role="note" id="archive-banner">
          <span className="tg y">旧版本存档</span>
          <strong>{s.name} {s.archive.label}</strong>
          <span className="text-muted">{s.archive.note}，只供查阅。</span>
          <span className="ml-auto flex gap-3"><a href={'/' + s.archive.of + '/changes/'} className="lnk">之后改了什么</a><VersionLink to={s.archive.of} className="lnk">看现行版本 →</VersionLink></span>
        </div>
      )}
      {!s.isCurrent && !s.archive && (
        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[var(--r-md)] bg-panel2 px-4 py-2.5 text-sm" role="note">
          <span className="tg y">历史赛季</span>
          <strong>{s.name}</strong>
          <span className="text-muted">{PHASE_LABEL[s.phase] ?? s.phase}，数据版本 <span className="num">{s.dataVersion}</span>。这一季的数据和现在的赛季不通用，只供对比。</span>
        </div>
      )}
      {children}
    </>
  );
}
