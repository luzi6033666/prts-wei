import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getView, seasonIds } from '@/lib/view';
import { idFrom, slug } from '@/lib/relations';
import { PageHead, Section } from '@/components/ui';
import AnalysisSlot from '@/components/AnalysisSlot';
import { BondChip } from '@/components/BondChip';
import { href } from '@/lib/format';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.bonds.map((b) => ({ season, slug: slug(b.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  return { title: b ? '【' + b.name + '】攻略' : '盟约攻略', alternates: b ? { canonical: '/' + season + '/guides/bonds/' + encodeURIComponent(s) + '/' } : undefined };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  if (!b) notFound();
  return (
    <div>
      <PageHead kicker="BOND GUIDE · 盟约攻略" title={'【' + b.name + '】玩法'} sub={<span className="flex flex-wrap items-center gap-2"><BondChip season={season} id={b.id} name={b.name} kind={b.kind} /><a href={href.bond(season, b.id) + '#data'} className="lnk text-xs">查看盟约数据（效果原文、数值、成员）→</a></span>} />
      <p className="text-xs text-muted">本页与盟约详情页「玩法」标签使用同一组件，另含站位示例。</p>
      <Section id="analysis" title="选择这个盟约之后怎么玩"><AnalysisSlot season={season} kind="bond" id={b.id} full /></Section>
    </div>
  );
}