import { Thumb } from '@/components/Thumb';
import { seasonMeta } from '@/lib/pageMeta';
import { PageHead, Section, Missing } from '@/components/ui';
import { loadCommunity, SourceLinks } from '@/components/analysis/community';
import { names } from '@/components/analysis/common';
import { seasonIds } from '@/lib/view';
import { href } from '@/lib/format';
import PreUpdateNote from '@/components/PreUpdateNote';
import { VersionChip } from '@/components/VersionChip';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { impactOf } from '@/lib/impact';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((season) => ({ season }));
}
export const generateMetadata = seasonMeta('社区对策略的评价', ({ d }, name) => {
  const n = loadCommunity(d.season.id)?.strategyOpinions.length;
  return n ? `玩家对${name}各个策略的评价，共 ${n} 条，按策略分组，附出处。` : `${name}没有收录玩家对策略的评价。`;
});

/** opinions shown per strategy before “另有 N 条”; the strategy's own page lists them all */
const SHOW = 2;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const c = loadCommunity(season);
  if (!c) return <div><PageHead kicker="COMMUNITY · 策略评价" title="社区对策略的评价" /><Missing reason="该版本没有社区资料（仅规程赛季收录了社区语料）" /></div>;
  const { strat } = names(season);
  const label = updateLabel(season);
  const by = new Map<string, typeof c.strategyOpinions>();
  for (const o of c.strategyOpinions) {
    const k = o.strategy.id || o.strategy.raw || '未知策略';
    by.set(k, [...(by.get(k) ?? []), o]);
  }
  return (
    <div>
      <PageHead kicker="COMMUNITY · 策略评价" title="社区对策略的评价"
        sub={<span>共 {c.strategyOpinions.length} 条，按策略分组，每个策略先列两条。玩家观点，没实测过，出处见每条末尾。<a className="lnk ml-2" href={`/${season}/guides/community/`}>← 返回社区流派</a></span>} />
      <PreUpdateNote season={season} items={c.strategyOpinions.map((o) => o.sources)} impact={c.strategyOpinions.map((o) => [o.strategy.id])} what="条评价" />
      <Section title="按策略分组" note="同一策略下的不同评价可能有重复或互相矛盾的说法，均按原文保留">
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {[...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([sid, rows]) => {
            const item = (o: (typeof rows)[number], i: number) => <li key={i}>{o.opinion} <VersionChip era={eraOfItem(season, o.sources)} label={label} /> <SourceLinks season={season} refs={o.sources} /></li>;
            // what the update changed about this strategy, shown once above opinions written before it
            const old = rows.some((o) => ['before', 'mixed', 'sameDay'].includes(eraOfItem(season, o.sources)));
            const hit = old && strat.has(sid) ? impactOf(season, [sid])?.hits.find((h) => h.id === sid) : undefined;
            return (
              <div key={sid} id={sid.replace(/^strat\./, '')} className="scroll-mt-28 rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
                {strat.has(sid)
                  ? <a className="inline-flex items-center gap-1 align-middle lnk font-medium" href={href.strat(season, sid) + '#analysis'}><Thumb season={season} kind="strat" id={sid} />{strat.get(sid)!.name}</a>
                  : <span className="font-medium text-ink" title="原帖的叫法，未能对应到本赛季的某一个策略">{rows[0].strategy.raw ?? sid}<small className="ml-1 text-dim">未对应到策略</small></span>}
                <span className="ml-2 text-[11px] text-dim">{rows.length} 条</span>
                {hit && label && <p className="mt-1 text-[11px] leading-snug text-warn" data-impact={1}>{hit.what === '策略效果改了' ? `${label}改了这个策略的效果` : `${label}改了这个策略：${hit.what}`}，下面写于调整前的评价可能已经不适用。<a className="lnk" href={href.strat(season, sid)}>看改了什么 →</a></p>}
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted">{rows.slice(0, SHOW).map(item)}</ul>
                {rows.length > SHOW && (
                  <details className="mt-1.5 text-xs">
                    <summary className="cursor-pointer text-accent">另有 {rows.length - SHOW} 条</summary>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{rows.slice(SHOW).map((o, i) => item(o, i + SHOW))}</ul>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
