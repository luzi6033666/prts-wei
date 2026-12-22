import PreUpdateNote from '@/components/PreUpdateNote';
import { impactBrief } from '@/components/UpdateImpact';
import CommunityBrowser, { type CommunityRow } from '@/components/CommunityBrowser';
import { seasonMeta } from '@/lib/pageMeta';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { loadCommunity, GroundedList, communityHref } from '@/components/analysis/community';
import { names } from '@/components/analysis/common';
import { loadCurated } from '@/lib/data';
import type { Guide } from '@/components/analysis/GuideArticle';
import { kwOf } from '@/lib/keywords';
import { assetPath } from '@/lib/assets';
import { getView } from '@/lib/view';
import { blocksOf, eraOf } from '@/lib/versions';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { loadRunGuides, loadUpdates } from '@/lib/research';
import fs from 'node:fs';
import path from 'node:path';

/** data/derived/<season>/archetype-bonds.json: bonds re-derived from each playbook's final lineup (same source the strategy-page variants use) */
interface ArchetypeBonds { bondIds: string[]; notModelled?: { bondId: string; reason: string }[]; source: 'playbook' | 'community' | 'none'; stage?: string }
function loadArchetypeBonds(season: string): Record<string, ArchetypeBonds> | null {
  const f = path.join(process.cwd(), 'data', 'derived', season, 'archetype-bonds.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

export const generateMetadata = seasonMeta('社区流派', ({ d }, name) => {
  const n = loadCommunity(d.season.id)?.items.length;
  return n ? `${name}的 ${n} 个社区流派：盟约、关键干员、策略和运营路线，整理自森空岛和 B 站的玩家攻略，没实测过。` : `${name}没有收录社区流派。`;
});

/** the archetype's one-line source note: first sentence only, without bracketed source ids (skimg:…, BV…) meant for maintainers */
const shortNote = (a: string | null) => a ? a.split('。')[0].replace(/（[^）]*(?:[A-Za-z]+:|BV)[^）]*）/g, '').trim() || null : null;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const c = loadCommunity(season);
  const ab = loadArchetypeBonds(season);
  const bondsOf = (it: { id: string; bonds: { id?: string | null }[] }) => ab?.[it.id]
    ? { ids: ab[it.id].bondIds, nm: ab[it.id].notModelled ?? [], src: ab[it.id].source === 'playbook' ? '由整理攻略的成型阵容推出' + (ab[it.id].stage ? '（' + ab[it.id].stage + '）' : '') : ab[it.id].source === 'community' ? '取自社区结论标注的盟约' : '' }
    : { ids: it.bonds.filter((b) => b.id).map((b) => b.id!), nm: [] as { bondId: string; reason: string }[], src: '取自社区结论标注的盟约' };
  const { bond: bondName } = names(season);
  const guides = new Map((loadCurated<{ items: Pick<Guide, 'archetypeId' | 'completeness'>[] } | null>(season, 'guides.json', null)?.items ?? []).map((g) => [g.archetypeId, g]));
  const strat = new Map(getView(season).d.strategies.map((x) => [x.id, x]));
  const S = getView(season).d.season;
  const seasonFrom = (blocksOf(S)[0]?.from ?? S.dates.actualOpen?.value ?? '').slice(0, 10);
  const runs = new Map((loadRunGuides(season)?.archetypes ?? []).map((a) => [a.archetypeId, a]));
  const lineupOf = (id: string) => (runs.get(id)?.finalLineup?.operators ?? []).flatMap((name) => { const op = runs.get(id)?.opRefs?.[name]?.id; return op ? [{ id: op, name }] : []; });
  const rows: CommunityRow[] = (c?.items ?? []).map((it) => {
    const b = bondsOf(it);
    const g = guides.get(it.id);
    return {
      kw: kwOf(it.name, ...it.aliases, ...b.ids.map((x) => bondName.get(x)?.name), ...it.strategies.map((x) => (x.id ? strat.get(x.id)?.name : null))), ops: lineupOf(it.id),
      id: it.id, href: communityHref(season, it.id), name: it.name, aliases: it.aliases,
      guide: g ? (g.completeness === 'partial' ? 'partial' : 'guide') : null,
      strategies: it.strategies.filter((x) => x.id && strat.has(x.id)).map((x) => ({ id: x.id!, name: strat.get(x.id!)!.name, img: assetPath(season, 'strat', x.id!) })),
      bondIds: b.ids, bondSrc: b.src, notModelled: b.nm.map((x) => bondName.get(x.bondId)?.name ?? x.bondId),
      claims: (it.grounded?.length ?? 0) + it.timeline.length, sources: it.sources.length, agreement: shortNote(it.agreement),
      era: eraOfItem(season, it.sources),
      impact: impactBrief(season, [it.bonds, it.operators, it.strategies, b.ids], eraOfItem(season, it.sources)),
    };
  });
  const bonds = Object.fromEntries(getView(season).d.bonds.map((x) => [x.id, { n: x.name, k: x.kind }]));
  const u = loadUpdates(season);
  return (
    <div>
      <PageHead kicker="COMMUNITY · 社区攻略" title="社区流派与运营路线" sub={<GuideZoneNote kinds={['exp']}>玩家经验，没实测过。资料从哪来见页面底部。</GuideZoneNote>} />
      <PreUpdateNote season={season} items={(c?.items ?? []).map((it) => it.sources)} impact={(c?.items ?? []).map((it) => [it.bonds, it.operators, it.strategies, bondsOf(it).ids])} what="个流派" chips />
      {u && u.posts.length > 0 && (
        <a href={`/${season}/guides/updates/`} className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-line bg-panel px-3 py-2 text-sm hover:border-accent">
          <span className="text-accent">攻略动态 →</span>
          <span className="text-xs text-muted">每天检索到的新帖（{u.posts.length} 篇{updateLabel(season) ? `，${updateLabel(season)}后 ${u.posts.filter((p) => eraOf(S, p.date) === 'current').length} 篇` : ''}），还没并进下面的流派</span>
        </a>
      )}
      {!c ? <Missing reason="社区资料尚未收录" /> : (
        <>
          <Section id="archetypes" title="流派" note={`${c.items.length} 个。标“攻略”的有整理好的完整攻略，标“线索 / 不完整”的资料还不全`}>
            <CommunityBrowser season={season} items={rows} bonds={bonds} update={updateLabel(season)} />
          </Section>
          {c.tips.length > 0 && <Section title="通用心得"><ul className="list-disc space-y-1 pl-5 text-sm text-muted">{c.tips.map((t, i) => <li key={i}>{t.tip}</li>)}</ul></Section>}
          {c.strategyOpinions.length > 0 && <Section title="社区对策略的评价"><p className="text-sm text-muted">共 {c.strategyOpinions.length} 条，涉及 {new Set(c.strategyOpinions.map((o) => o.strategy.id || o.strategy.raw)).size} 个策略，玩家观点，没实测过。<a className="lnk ml-1" href={`/${season}/guides/community/opinions/`}>查看全部评价与出处 →</a></p></Section>}
          {(c.clues?.length ?? 0) > 0 && (
            <details className="sec rounded-[var(--r-lg)] border border-line bg-panel p-3" id="community-clues">
              <summary className="text-sm text-muted hover:text-ink">其他打法线索（{c.clues!.length} 条）：只有一个来源、还算不上独立流派的结论，都附引文</summary>
              <GroundedList season={season} claims={c.clues!} max={20} />
            </details>
          )}
          <Section title="引擎和社区打法对不上的地方" note="引擎算不到、推荐里也看不到的东西">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              <li>“复奏分队”（策略二重奏）靠<b className="text-ink">三连晋升奖励</b>滚出高阶干员（一本流、碰四碰五）。引擎不模拟商店抽牌和三连，算不出这类运营。</li>
              <li>“森蚺分队”的<b className="text-ink">“暴躁铁皮”</b>（大丑）靠 4 个装备位和转职（变形同构体）出力。选这个策略时引擎会把它放进阵容，但装备和转职带来的战力不算。</li>
              <li>「电表倒转」靠远见等经济盟约滚钱。游戏数据里没有每回合收入，引擎算不了资金曲线。</li>
            </ul>
          </Section>
          <details className="sec rounded-[var(--r-lg)] border border-line bg-panel p-3" id="community-method">
            <summary className="text-sm text-muted hover:text-ink">资料从哪来、怎么核对</summary>
            <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
              <p><b className="text-ink">来源。</b>{S.name.replace(/^卫戍协议·/, '')}赛季{seasonFrom && `（${seasonFrom} 起）`}B 站攻略视频的标题、简介和置顶评论，森空岛帖子正文，以及帖子里的一图流（图片文字由 AI 转录，可能有错字）。视频画面、语音和 B 站评论区的图片都没用到。</p>
              <p><b className="text-ink">整理。</b>结论和攻略由 AI 从这些资料里整理，每条都附原帖引文。引文逐字对过原帖，对不上的已删掉；正文是转述，可能有理解偏差。</p>
              <p><b className="text-ink">一图流。</b>先用 AI 转成文字再用，表格、箭头、图标可能被认错（比如把按阶级排的阵容表当成站位），以原帖为准。</p>
              <ul className="list-disc space-y-1 pl-5 text-xs">
                <li>工具：{c._meta.tool}；检索关键词 {c._meta.queries.length} 个；排除（非规程赛季或无法确认）{c._meta.excludedCount} 条。</li>
                {c._meta.notes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
