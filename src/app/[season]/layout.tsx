import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getView, isSeason, seasonParams } from '@/lib/view';
import { PHASE_LABEL } from '@/lib/format';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }

export async function generateMetadata({ params }: { params: Promise<{ season: string }> }): Promise<Metadata> {
  const { season } = await params;
  if (!isSeason(season)) return {};
  const s = getView(season).d.season;
  return s.isCurrent ? {} : { title: { template: `%s · ${s.name}（历史） · 卫戍协议研究所`, default: `${s.name}（历史）` } };
}

export default async function SeasonLayout({ children, params }: { children: ReactNode; params: Promise<{ season: string }> }) {
  const { season } = await params;
  if (!isSeason(season)) notFound();
  const s = getView(season).d.season;
  return (
    <>
      {!s.isCurrent && (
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
