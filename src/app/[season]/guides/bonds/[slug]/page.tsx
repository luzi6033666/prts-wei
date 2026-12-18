import type { Metadata } from 'next';
import { clip, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import { loadDerived } from '@/lib/derived';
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
  if (!b) return { title: '盟约攻略' };
  const name = seasonName(getView(season).d.season);
  return {
    title: '【' + b.name + '】攻略',
    description: clip(loadDerived(season) ? `选了${name}的【${b.name}】盟约之后怎么玩：成型条件、社区流派和叠层干员。内容是推算和玩家经验，没实测过。` : `${name}只收录游戏数据，没有【${b.name}】盟约的攻略。`),
    alternates: { canonical: '/' + season + '/guides/bonds/' + encodeURIComponent(s) + '/' },
  };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  if (!b) notFound();
  return (
    <div>
      <PageHead kicker="BOND GUIDE · 盟约攻略" title={'【' + b.name + '】玩法'} sub={<span className="flex flex-wrap items-center gap-2"><BondChip season={season} id={b.id} name={b.name} kind={b.kind} /><a href={href.bond(season, b.id) + '#data'} className="lnk text-xs">查看盟约数据（效果原文、数值、成员）→</a></span>} />
      <Section id="analysis" title="选择这个盟约之后怎么玩"><AnalysisSlot season={season} kind="bond" id={b.id} full /></Section>
    </div>
  );
}