import PreUpdateNote from '@/components/PreUpdateNote';
import UpdateImpact from '@/components/UpdateImpact';
import { eraOfItem } from '@/lib/eras';
import type { Metadata } from 'next';
import { aka, bonds, clip, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import { GuideZoneNote, PageHead } from '@/components/ui';
import { loadCommunity, CommunityCard } from '@/components/analysis/community';
import { GuideArticle, loadGuide, isPartial } from '@/components/analysis/GuideArticle';
import { Section } from '@/components/ui';
import { getView, seasonIds } from '@/lib/view';
import { ArchetypeTabs } from '@/components/analysis/ArchetypeTabs';
import { GuideChecks } from '@/components/analysis/GuideChecks';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => (loadCommunity(season)?.items ?? []).map((it) => ({ season, slug: it.id.replace(/^community\./, '') })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug } = await params;
  const it = loadCommunity(season)?.items.find((x) => x.id === 'community.' + slug);
  if (!it) return { title: '社区流派' };
  const { d, r } = getView(season);
  const ops = it.operators.map((o) => (o.id ? r.op.get(o.id)?.name : null)).filter(Boolean).slice(0, 5);
  return {
    title: it.name + '（社区流派）',
    description: clip(`${seasonName(d.season)}流派“${it.name}”${aka(it.aliases)}的玩法${it.bonds.length ? '，盟约' + bonds(it.bonds.map((b) => (b.id ? r.bond.get(b.id)?.name : undefined) ?? b.raw ?? undefined)) : ''}${ops.length ? '，关键干员' + ops.join('、') : ''}。${it.winCondition ?? ''}`),
  };
}

export default async function Page({ params }: P) {
  const { season, slug } = await params;
  const it = loadCommunity(season)?.items.find((x) => x.id === 'community.' + decodeURIComponent(slug));
  if (!it) notFound();
  return (
    <div>
      <PageHead kicker="COMMUNITY · 社区流派" title={it.name} sub={<GuideZoneNote kinds={['exp']}>玩家经验，据一图流等原作整理改写，没实测过</GuideZoneNote>} />
      <UpdateImpact season={season} x={[it.bonds, it.operators, it.strategies, loadGuide(season, it.id)]} era={eraOfItem(season, it.sources)} what="这个流派的攻略" otherwise={<PreUpdateNote season={season} items={it.sources} what="个来源" />} />
      <GuideChecks season={season} no={decodeURIComponent(slug)} />
      <ArchetypeTabs season={season} id={it.id} active="guide" />
      {(() => { const g = loadGuide(season, it.id); return !g ? <p className="text-sm text-muted">这个流派还没有整理成文的攻略，逐条结论见「逐条引文」。</p> : <Section title={isPartial(g) ? '打法线索（不完整）' : '玩法攻略'} note={(isPartial(g) ? '线索 / 不完整 · ' : '') + '据一图流等原作整理改写'}><GuideArticle season={season} g={g} /></Section>; })()}
    </div>
  );
}