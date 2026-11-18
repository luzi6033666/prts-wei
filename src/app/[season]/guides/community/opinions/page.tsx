import { Thumb } from '@/components/Thumb';
import type { Metadata } from 'next';
import { PageHead, Section, Missing } from '@/components/ui';
import { loadCommunity, SourceLinks } from '@/components/analysis/community';
import { names } from '@/components/analysis/common';
import { seasonIds } from '@/lib/view';
import { href } from '@/lib/format';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((season) => ({ season }));
}
export const metadata: Metadata = { title: '社区对策略的评价' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const c = loadCommunity(season);
  if (!c) return <div><PageHead kicker="COMMUNITY · 策略评价" title="社区对策略的评价" /><Missing reason="该版本没有社区资料（仅规程赛季收录了社区语料）" /></div>;
  const { strat } = names(season);
  const by = new Map<string, typeof c.strategyOpinions>();
  for (const o of c.strategyOpinions) {
    const k = o.strategy.id || o.strategy.raw || '未知策略';
    by.set(k, [...(by.get(k) ?? []), o]);
  }
  return (
    <div>
      <PageHead kicker="COMMUNITY · 策略评价" title="社区对策略的评价"
        sub={<span>共 {c.strategyOpinions.length} 条，按策略分组；玩家观点，未经实测，原文出处见每条末尾。<a className="lnk ml-2" href={`/${season}/guides/community/`}>← 返回社区流派</a></span>} />
      <Section title="按策略分组" note="同一策略下的不同评价可能有重复或互相矛盾的说法，均按原文保留">
        <div className="space-y-4">
          {[...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([sid, rows]) => (
            <div key={sid} className="border border-line bg-panel p-3 text-sm">
              {strat.has(sid)
                ? <a className="inline-flex items-center gap-1 align-middle lnk font-medium" href={href.strat(season, sid) + '#analysis'}><Thumb season={season} kind="strat" id={sid} />{strat.get(sid)!.name}</a>
                : <span className="font-medium text-ink" title="原帖的叫法，未能对应到本赛季的某一个策略">{rows[0].strategy.raw ?? sid}<small className="ml-1 text-dim">未对应到策略</small></span>}
              <span className="ml-2 text-[11px] text-dim">{rows.length} 条</span>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted">{rows.map((o, i) => (
                <li key={i}>{o.opinion}<SourceLinks season={season} refs={o.sources} /></li>
              ))}</ul>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
