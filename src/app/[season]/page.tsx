import type { Metadata } from 'next';
import { clip, seasonName } from '@/lib/pageMeta';
import SeasonHome from '@/components/SeasonHome';
import { loadDerived } from '@/lib/derived';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export async function generateMetadata({ params }: { params: Promise<{ season: string }> }): Promise<Metadata> {
  const { season } = await params;
  const { d } = getView(season);
  const name = seasonName(d.season);
  return { title: d.season.name, description: clip(`明日方舟${name}的干员、盟约、策略和装备图鉴，有阵容计算器${loadDerived(season) ? '和攻略' : ''}。共 ${d.operators.length} 名干员、${d.bonds.length} 个盟约。`) };
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return <SeasonHome season={season} />;
}
