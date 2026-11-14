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
        <div className="cut mt-4 border border-warn/70 bg-warn/10 px-4 py-3 text-sm" role="note">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num border border-warn px-1.5 text-[11px] text-warn">HISTORICAL</span>
            <strong className="text-warn">历史版本：{s.name}</strong>
            <span className="text-muted">（{PHASE_LABEL[s.phase] ?? s.phase} · 数据版本 <span className="num">{s.dataVersion}</span>）</span>
          </div>
          {s.note && <p className="mt-1 text-xs text-ink/80">{s.note}</p>}
          <p className="mt-1 text-xs text-muted">本页数据不适用于当前赛季，请勿与当前版本混用。</p>
        </div>
      )}
      {children}
    </>
  );
}
