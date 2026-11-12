import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getView, seasonIds } from '@/lib/view';
import { idFrom, slug } from '@/lib/relations';
import { PageHead, Section } from '@/components/ui';
import { BondLink } from '@/components/analysis/common';
import { BondAnalysis } from '@/components/analysis/blocks';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.bonds.map((b) => ({ season, slug: slug(b.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  return { title: b ? '【' + b.name + '】攻略' : '盟约攻略' };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  if (!b) notFound();
  return (
    <div>
      <PageHead kicker="BOND GUIDE · 盟约攻略" title={'【' + b.name + '】玩法'} sub={<BondLink season={season} id={b.id} extra="查看盟约数据" />} />
      <Section title="选择这个盟约之后怎么玩"><BondAnalysis season={season} id={b.id} /></Section>
    </div>
  );
}
