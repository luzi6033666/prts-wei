import type { Metadata } from 'next';
import { aka, clip, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/ui';
import { loadCommunity, CommunityCard, communityHref } from '@/components/analysis/community';
import { getView, seasonIds } from '@/lib/view';
import { ArchetypeTabs } from '@/components/analysis/ArchetypeTabs';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => (loadCommunity(season)?.items ?? []).map((it) => ({ season, slug: it.id.replace(/^community\./, '') })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug } = await params;
  const it = loadCommunity(season)?.items.find((x) => x.id === 'community.' + slug);
  if (!it) return { title: '社区流派' };
  return { title: it.name + ' · 逐条结论', description: clip(`${seasonName(getView(season).d.season)}流派“${it.name}”${aka(it.aliases)}的玩家结论，每条附原帖原句和出处。`) };
}

export default async function Page({ params }: P) {
  const { season, slug } = await params;
  const it = loadCommunity(season)?.items.find((x) => x.id === 'community.' + decodeURIComponent(slug));
  if (!it) notFound();
  const hasBranch = (it.grounded ?? []).some((c) => c.branch);
  return (
    <div>
      <PageHead kicker="COMMUNITY · 逐条结论" title={it.name}
        sub={<span className="text-xs text-muted">{hasBranch && '本页区分主线结论与另一套打法的分支结论。 '}<a className="lnk" href={communityHref(season, it.id)}>← 返回玩法攻略</a></span>} />
      <ArchetypeTabs season={season} id={it.id} active="claims" />
      <CommunityCard season={season} it={it} />
    </div>
  );
}
