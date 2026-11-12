import type { Metadata } from 'next';
import SeasonHome from '@/components/SeasonHome';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export async function generateMetadata({ params }: { params: Promise<{ season: string }> }): Promise<Metadata> {
  const { season } = await params;
  return { title: getView(season).d.season.name };
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return <SeasonHome season={season} />;
}
