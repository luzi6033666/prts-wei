import type { Metadata } from 'next';
import { PageHead, Section, Missing } from '@/components/ui';
import { loadCommunity, CommunityCard } from '@/components/analysis/community';

export const metadata: Metadata = { title: '社区流派' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const c = loadCommunity(season);
  return (
    <div>
      <PageHead kicker="COMMUNITY · 社区攻略" title="社区流派与运营路线" sub="依据 B 站公开接口检索到的规程赛季（2026-11-08 起）攻略视频的标题、简介与置顶评论整理，每条都附视频链接；agy 联网检索得到的内容只保留能追溯到具体链接的部分。全部为 D 级：玩家经验，未经实测；未能对应到数据库的名称以“？”标出。" />
      {!c ? <Missing reason="社区资料尚未收录" /> : (
        <>
          <Section title="流派" note={`${c.items.length} 个`}>
            <div className="grid gap-3 lg:grid-cols-2">{c.items.map((it) => <CommunityCard key={it.id} season={season} it={it} />)}</div>
          </Section>
          <Section title="社区打法与攻略引擎的已知差异" note="引擎没有建模、因此推荐里看不到的东西">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              <li>“复奏分队”（策略二重奏）靠<b className="text-ink">三连晋升奖励</b>滚出高阶干员（一本流、碰四碰五）。引擎不模拟商店抽牌与三连经济，因此无法推导这类运营。</li>
              <li>“森蚺分队”的<b className="text-ink">“暴躁铁皮”</b>（大丑）靠 4 个装备位和转职（变形同构体）发挥作用。引擎会在选择该策略时把它加入阵容，但不计算装备和转职带来的战力。</li>
              <li>“电表倒转”是以远见等经济盟约为核心的资金滚雪球打法。每回合资金收入不在客户端数据中，引擎不推演资金曲线。</li>
              <li>许多攻略是一图流图片或视频画面，本站只依据标题、简介和置顶评论整理，没有转录图片内容。</li>
            </ul>
          </Section>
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