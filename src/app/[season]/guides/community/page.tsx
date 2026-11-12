import type { Metadata } from 'next';
import { PageHead, Section, Missing } from '@/components/ui';
import { loadCommunity, GroundedList, communityHref } from '@/components/analysis/community';
import { BondLink } from '@/components/analysis/common';

export const metadata: Metadata = { title: '社区流派' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const c = loadCommunity(season);
  return (
    <div>
      <PageHead kicker="COMMUNITY · 社区攻略" title="社区流派与运营路线" sub="语料：B 站公开接口检索到的规程赛季（2026-11-08 起）攻略视频标题、简介、置顶评论，以及森空岛帖子正文。由 agy 只读本地语料抽取结论，每条结论都附原文引用，并经脚本逐字核对；核对不通过的一律丢弃。全部为 D 级：玩家经验，未经实测。" />
      {!c ? <Missing reason="社区资料尚未收录" /> : (
        <>
          <Section title="流派" note={`${c.items.length} 个`}>
            <div className="overflow-x-auto"><table className="tbl min-w-[640px]"><thead><tr><th>流派</th><th>盟约</th><th className="text-right">结论</th><th className="text-right">来源</th><th>说明</th></tr></thead><tbody>
              {c.items.map((it) => (
                <tr key={it.id} id={it.id}>
                  <td className="whitespace-nowrap"><a className="lnk" href={communityHref(season, it.id)}>{it.name}</a></td>
                  <td>{it.bonds.filter((b) => b.id).slice(0, 4).map((b) => <BondLink key={b.id!} season={season} id={b.id!} />)}</td>
                  <td className="num text-right">{(it.grounded?.length ?? 0) + it.timeline.length}</td>
                  <td className="num text-right">{it.sources.length}</td>
                  <td className="text-xs text-muted">{it.agreement?.slice(0, 40)}</td>
                </tr>))}
            </tbody></table></div>
          </Section>
          <Section title="社区打法与攻略引擎的已知差异" note="引擎没有建模、因此推荐里看不到的东西">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              <li>“复奏分队”（策略二重奏）靠<b className="text-ink">三连晋升奖励</b>滚出高阶干员（一本流、碰四碰五）。引擎不模拟商店抽牌与三连经济，因此无法推导这类运营。</li>
              <li>“森蚺分队”的<b className="text-ink">“暴躁铁皮”</b>（大丑）靠 4 个装备位和转职（变形同构体）发挥作用。引擎会在选择该策略时把它加入阵容，但不计算装备和转职带来的战力。</li>
              <li>“电表倒转”是以远见等经济盟约为核心的资金滚雪球打法。每回合资金收入不在客户端数据中，引擎不推演资金曲线。</li>
              <li>许多攻略是一图流图片或视频画面，本站只依据标题、简介和置顶评论整理，没有转录图片内容。</li>
            </ul>
          </Section>
          {(c.clues?.length ?? 0) > 0 && <Section title="其他打法线索" note="单一来源、尚不足以成为独立流派的社区结论（均附原文引用）"><GroundedList season={season} claims={c.clues!} max={20} /></Section>}
          {c.strategyOpinions.length > 0 && <Section title="社区对策略的评价"><ul className="space-y-1 text-sm text-muted">{c.strategyOpinions.map((o, i) => <li key={i}><b className="text-ink">{o.strategy.raw}</b>：{o.opinion}</li>)}</ul></Section>}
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