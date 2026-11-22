import { Thumb } from '@/components/Thumb';
import type { Metadata } from 'next';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { loadCommunity, GroundedList, communityHref } from '@/components/analysis/community';
import { BondLink, names } from '@/components/analysis/common';
import { loadCurated } from '@/lib/data';
import { PartialTag, type Guide } from '@/components/analysis/GuideArticle';
import { href } from '@/lib/format';
import { loadUpdates } from '@/lib/research';
import fs from 'node:fs';
import path from 'node:path';

/** data/derived/<season>/archetype-bonds.json: bonds re-derived from each playbook's final lineup (same source the strategy-page variants use) */
interface ArchetypeBonds { bondIds: string[]; notModelled?: { bondId: string; reason: string }[]; source: 'playbook' | 'community' | 'none'; stage?: string }
function loadArchetypeBonds(season: string): Record<string, ArchetypeBonds> | null {
  const f = path.join(process.cwd(), 'data', 'derived', season, 'archetype-bonds.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

export const metadata: Metadata = { title: '社区流派' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const c = loadCommunity(season);
  const ab = loadArchetypeBonds(season);
  const bondsOf = (it: { id: string; bonds: { id?: string | null }[] }) => ab?.[it.id]
    ? { ids: ab[it.id].bondIds, nm: ab[it.id].notModelled ?? [], src: ab[it.id].source === 'playbook' ? '由整理攻略的成型阵容推出' + (ab[it.id].stage ? '（' + ab[it.id].stage + '）' : '') : ab[it.id].source === 'community' ? '取自社区结论标注的盟约' : '' }
    : { ids: it.bonds.filter((b) => b.id).map((b) => b.id!), nm: [] as { bondId: string; reason: string }[], src: '取自社区结论标注的盟约' };
  const { bond: bondName } = names(season);
  const guides = new Map((loadCurated<{ items: Pick<Guide, 'archetypeId' | 'completeness'>[] } | null>(season, 'guides.json', null)?.items ?? []).map((g) => [g.archetypeId, g]));
  return (
    <div>
      <PageHead kicker="COMMUNITY · 社区攻略" title="社区流派与运营路线" sub={<GuideZoneNote kinds={['exp']}>玩家经验，没实测过。资料从哪来见页面底部。</GuideZoneNote>} />
      {(() => { const u = loadUpdates(season); return u && u.posts.length > 0 ? (
        <a href={`/${season}/guides/updates/`} className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-line bg-panel px-3 py-2 text-sm hover:border-accent">
          <span className="text-accent">攻略动态 →</span>
          <span className="text-xs text-muted">定期检索到的新帖（{u.posts.length} 篇），自动抽取、引文逐字核对，尚未并入下方流派</span>
        </a>
      ) : null; })()}
      <Section title="语料与口径">
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p><b className="text-ink">语料来源。</b>规程赛季（2026-11-08 起）B 站攻略视频的标题、简介和置顶评论，森空岛帖子正文，以及帖子里的一图流（图片文字由 AI 转录，可能有错字）。视频画面和语音没有用到。</p>
          <p><b className="text-ink">抽取方式。</b>结论和攻略由 AI 从这些资料里整理，每条都附原帖引文。</p>
          <p><b className="text-ink">引用逐字核对口径。</b>引文都逐字对过原帖，对不上的已删掉；正文是转述，可能有理解偏差。</p>
          <p><b className="text-ink">声明。</b>本页全部是玩家经验，没实测过。</p>
        </div>
      </Section>
      {!c ? <Missing reason="社区资料尚未收录" /> : (
        <>
          {(() => {
            const { strat } = names(season);
            const guideTag = (id: string) => { const g = guides.get(id); return g ? (g.completeness === 'partial' ? <span className="ml-1"><PartialTag /></span> : <span className="ml-1 tg a">攻略</span>) : null; };
            const by = new Map<string, typeof c.items>();
            for (const it of c.items) for (const s of it.strategies) if (s.id) by.set(s.id, [...(by.get(s.id) ?? []), it]);
            return (
              <Section title="按策略（分队）查看打法变种" note="同一个策略的不同打法。标“攻略”的已整理成文，标“线索 / 不完整”的资料还不全">
                <div className="grid gap-2 md:grid-cols-2">{[...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([sid, its]) => (
                  <div key={sid} className="border border-line bg-panel p-2 text-xs">
                    <a className="inline-flex items-center gap-1 align-middle lnk font-medium" href={href.strat(season, sid) + '#analysis'}><Thumb season={season} kind="strat" id={sid} />{strat.get(sid)?.name}（{strat.get(sid)?.initiator}）</a>
                    <ul className="mt-1 space-y-0.5">{its.map((it) => <li key={it.id}><a className="lnk" href={communityHref(season, it.id)}>{it.name}</a>{guideTag(it.id)}</li>)}</ul>
                  </div>
                ))}</div>
              </Section>
            );
          })()}
          <Section title="流派" note={`${c.items.length} 个；盟约列优先取整理攻略成型阵容中 ≥2 人的盟约（与策略页的社区变种一致），没有攻略的取社区结论标注，鼠标悬停可看来源`}>
            <div className="overflow-x-auto"><table className="tbl tbl-stack sm:min-w-[640px]"><thead><tr><th>流派</th><th>盟约</th><th className="text-right">结论</th><th className="text-right">来源</th><th>说明</th></tr></thead><tbody>
              {c.items.map((it) => (
                <tr key={it.id} id={it.id}>
                  <td className="sm:whitespace-nowrap"><a className="lnk" href={communityHref(season, it.id)}>{it.name}</a>{guides.get(it.id)?.completeness === 'partial' && <span className="ml-1"><PartialTag /></span>}</td>
                  <td>{(() => { const b = bondsOf(it); return <div className="flex flex-wrap gap-1" title={b.src || undefined}>{b.ids.length ? b.ids.map((id) => <BondLink key={id} season={season} id={id} />) : <span className="text-xs text-dim">未标注</span>}{b.nm.length > 0 && <span className="text-[11px] text-dim" title={b.nm.map((x) => (bondName.get(x.bondId)?.name ?? x.bondId) + '：' + x.reason).join('\n')}>（未计入引擎：{b.nm.map((x) => bondName.get(x.bondId)?.name ?? x.bondId).join('、')}）</span>}</div>; })()}</td>
                  <td data-label="结论" className="num max-sm:inline-block max-sm:text-xs sm:text-right">{(it.grounded?.length ?? 0) + it.timeline.length}</td>
                  <td data-label="来源" className="num max-sm:inline-block max-sm:text-xs sm:text-right">{it.sources.length}</td>
                  <td className="text-xs text-muted max-sm:hidden">{it.agreement?.slice(0, 40)}</td>
                </tr>))}
            </tbody></table></div>
          </Section>
          <Section title="引擎和社区打法对不上的地方" note="引擎算不到、推荐里也看不到的东西">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              <li>“复奏分队”（策略二重奏）靠<b className="text-ink">三连晋升奖励</b>滚出高阶干员（一本流、碰四碰五）。引擎不模拟商店抽牌和三连，算不出这类运营。</li>
              <li>“森蚺分队”的<b className="text-ink">“暴躁铁皮”</b>（大丑）靠 4 个装备位和转职（变形同构体）出力。选这个策略时引擎会把它放进阵容，但装备和转职带来的战力不算。</li>
              <li>「电表倒转」靠远见等经济盟约滚钱。游戏数据里没有每回合收入，引擎算不了资金曲线。</li>
              <li>森空岛的一图流是先用 AI 转成文字再用的，表格、箭头、图标可能被认错（比如把按阶级排的阵容表当成站位），以原帖为准。视频画面、语音和 B 站评论区的图片都没用到，视频只看了标题、简介和置顶评论。</li>
            </ul>
          </Section>
          {(c.clues?.length ?? 0) > 0 && <Section title="其他打法线索" note="只有一个来源、还算不上独立流派的结论（都附引文）"><GroundedList season={season} claims={c.clues!} max={20} /></Section>}
          {c.strategyOpinions.length > 0 && <Section title="社区对策略的评价" note="玩家观点，没实测过。完整列表在单独一页。"><p className="text-sm text-muted">共 {c.strategyOpinions.length} 条，涉及 {new Set(c.strategyOpinions.map((o) => o.strategy.id || o.strategy.raw)).size} 个策略。<a className="lnk ml-1" href={`/${season}/guides/community/opinions/`}>查看全部评价与出处 →</a></p></Section>}
          {c.tips.length > 0 && <Section title="通用心得"><ul className="list-disc space-y-1 pl-5 text-sm text-muted">{c.tips.map((t, i) => <li key={i}>{t.tip}</li>)}</ul></Section>}
          <Section title="检索说明">
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
              <li>工具：{c._meta.tool}；检索关键词 {c._meta.queries.length} 个；排除（非规程赛季或无法确认）{c._meta.excludedCount} 条。</li>
              {c._meta.notes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          </Section>
        </>
      )}
    </div>
  );
}