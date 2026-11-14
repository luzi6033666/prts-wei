import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/ui';
import { loadCommunity, CommunityCard } from '@/components/analysis/community';
import { GuideArticle, loadGuide, isPartial } from '@/components/analysis/GuideArticle';
import { Section } from '@/components/ui';
import { seasonIds } from '@/lib/view';
import { loadRunGuides, runHref } from '@/lib/research';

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
      {(() => { const g = loadGuide(season, it.id); return g ? <Section title={isPartial(g) ? '打法线索（不完整）' : '玩法攻略'} note={(isPartial(g) ? '线索 / 不完整 · ' : '') + '据一图流等原作整理改写 · D'}><GuideArticle season={season} g={g} /></Section> : null; })()}
      {loadRunGuides(season)?.archetypes.some((a) => a.archetypeId === it.id) && <p className="mt-6 text-sm"><a className="lnk" href={runHref(season, it.id)}>道中运营速查（几本停几回合 / 每阶段抓谁 / 最终阵容 / 站位）→</a></p>}
      <p className="mt-2 text-sm"><a className="lnk" href={`/${season}/guides/community/${encodeURIComponent(slug)}/claims/`}>查看逐条结论与原文引用（{(it.grounded?.length ?? 0) + it.timeline.length} 条，便于核对）→</a></p>
    </div>
  );
}