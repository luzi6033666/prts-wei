import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/ui';
import { loadCommunity, CommunityCard } from '@/components/analysis/community';
import { seasonIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => (loadCommunity(season)?.items ?? []).map((it) => ({ season, slug: it.id.replace(/^community\./, '') })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug } = await params;
  const it = loadCommunity(season)?.items.find((x) => x.id === 'community.' + slug);
  return { title: it ? it.name + '（社区流派）' : '社区流派' };
}

export default async function Page({ params }: P) {
  const { season, slug } = await params;
  const it = loadCommunity(season)?.items.find((x) => x.id === 'community.' + decodeURIComponent(slug));
  if (!it) notFound();
  return (
    <div>
      <PageHead kicker="COMMUNITY · 社区流派" title={it.name} sub={<a className="lnk text-xs" href={`/${season}/guides/community/`}>← 全部社区流派</a>} />
      <CommunityCard season={season} it={it} />
    </div>
  );
}
