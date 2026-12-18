import PreUpdateNote from '@/components/PreUpdateNote';
import UpdateImpact from '@/components/UpdateImpact';
import { eraOfItem } from '@/lib/eras';
import type { Metadata } from 'next';
import { clip, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import { GuideZoneNote, Missing, PageHead, Section, TechText } from '@/components/ui';
import { names } from '@/components/analysis/common';
import { loadCommunity } from '@/components/analysis/community';
import { AegirRules, QuotesFold, RunOps } from '@/components/analysis/research';
import { EGIR_BOND, loadRunGuides, runSlug } from '@/lib/research';
import { getView, seasonIds } from '@/lib/view';
import { ArchetypeTabs } from '@/components/analysis/ArchetypeTabs';
import { GuideChecks } from '@/components/analysis/GuideChecks';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => (loadRunGuides(season)?.archetypes ?? []).map((a) => ({ season, slug: runSlug(a.archetypeId) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
const find = (season: string, slug: string) => loadRunGuides(season)?.archetypes.find((a) => a.archetypeId === 'community.' + decodeURIComponent(slug));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug } = await params;
  const a = find(season, slug);
  if (!a) return { title: '道中运营' };
  const first = a.stayRounds[0];
  return {
    title: a.name + ' · 道中运营',
    description: clip(`${seasonName(getView(season).d.season)}流派“${a.name}”怎么运营：几本停几回合、每阶段抓谁、最终阵容和站位。${first ? first.when + '：' + first.do : ''}`),
  };
}

export default async function Page({ params }: P) {
  const { season, slug } = await params;
  const f = loadRunGuides(season);
  const a = find(season, slug);
  if (!f || !a) notFound();
  const { bond } = names(season);
  const it = loadCommunity(season)?.items.find((x) => x.id === a.archetypeId);
  const isEgir = a.name.includes('阿戈尔') || !!it?.bonds.some((b) => b.id === EGIR_BOND);
  const lineup = a.finalLineup?.operators ?? [];
  const keys = a.phaseGrabs.filter((g) => g.source === 'key_operators');
  const stages = a.phaseGrabs.filter((g) => g.source !== 'key_operators');
  return (
    <div>
      <PageHead
        kicker="GUIDES · 道中运营"
        title={a.name}
        sub={<GuideZoneNote kinds={['exp']}>玩家经验整理，没实测过；每条附原帖原句，语料没说的标未知</GuideZoneNote>}
      />
      <UpdateImpact season={season} x={[a, it?.bonds]} era={eraOfItem(season, a)} what="这份运营攻略" otherwise={<PreUpdateNote season={season} items={[a]} what="个流派" />} />
      <GuideChecks season={season} no={decodeURIComponent(slug)} />
      <ArchetypeTabs season={season} id={a.archetypeId} active="run" />
      {a.unknown.length > 0 && (
        <div className="mb-4 border-l-2 border-warn/60 bg-panel px-3 py-2 text-xs text-muted" id="run-unknown">
          <b className="text-warn">语料没有给出：</b>{a.unknown.join('；')}。这些项保持未知，没有用推测补上。
        </div>
      )}

      <Section id="stay" code="01" title="几本停几回合" note="回合数来自玩家攻略">
        {a.stayRounds.length ? (
          <div className="overflow-x-auto">
            <table className="tbl tbl-stack sm:min-w-[560px]">
              <thead><tr><th>回合 / 本</th><th>做什么</th></tr></thead>
              <tbody>{a.stayRounds.map((s, i) => (
                <tr key={i} data-stay-row>
                  <td className="text-accent2 sm:w-44">{s.when}</td>
                  <td>{s.do}<div className="mt-1"><QuotesFold cites={s.cites} sources={f.sources} /></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <Missing reason="未知：语料没有给出升本节奏" />}
      </Section>

      <Section id="grabs" code="02" title="每个阶段抓谁" note="先看各阶段的整套阵容，再看关键干员（核心叠层手 / 终端）各自在哪个阶段抓">
        {a.phaseGrabs.length ? (
          <>
            {stages.length > 0 && (
              <div className="space-y-2">{stages.map((g, i) => (
                <div key={i} className="border border-line bg-panel p-3" data-grab-row>
                  <b className="text-sm text-accent2">{g.phase}</b>
                  <div className="mt-1"><RunOps season={season} list={g.operators} refs={a.opRefs} /></div>
                  {g.why && <p className="mt-1 text-sm text-muted"><TechText text={g.why} /></p>}
                  <div className="mt-1"><QuotesFold cites={g.cites} sources={f.sources} /></div>
                </div>
              ))}</div>
            )}
            {keys.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="tbl tbl-stack sm:min-w-[640px]" id="key-grabs">
                  <thead><tr><th>关键干员</th><th>什么时候抓</th><th>作用</th></tr></thead>
                  <tbody>{keys.map((g, i) => (
                    <tr key={i} data-grab-row>
                      <td className="sm:whitespace-nowrap"><RunOps season={season} list={g.operators} refs={a.opRefs} /></td>
                      <td data-label="阶段" className="text-xs text-accent2 sm:w-52">{g.phase}</td>
                      <td>{g.why && <TechText text={g.why} />}<div className="mt-1"><QuotesFold cites={g.cites} sources={f.sources} /></div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </>
        ) : <Missing reason="未知：语料没有给出分阶段抓位" />}
      </Section>

      <Section id="lineup" code="03" title="最终阵容" note="原文名单；可能含候选与替补，不一定同时上场">
        {lineup.length ? (
          <div className="border border-line bg-panel p-3">
            <RunOps season={season} list={lineup} refs={a.opRefs} />
            <p className="mt-1 text-[11px] text-dim">原文列出 {lineup.length} 名；战场上限 8 格。</p>
            {a.finalLineup?.note && <p className="mt-2 text-sm text-muted"><TechText text={a.finalLineup.note} /></p>}
            <div className="mt-1"><QuotesFold cites={a.finalLineup?.cites ?? []} sources={f.sources} /></div>
          </div>
        ) : <Missing reason="未知：语料没有列出成型阵容的具体干员" />}
      </Section>

      <Section id="placement" code="04" title="最终站位" note="只有文字规则，不画坐标图">
        {a.finalPlacement.length ? (
          <ul className="space-y-2">{a.finalPlacement.map((p, i) => (
            <li key={i} className="border border-line bg-panel p-3 text-sm" data-placement-row>
              <p className="text-ink">{p.text}</p>
              <div className="mt-1"><QuotesFold cites={p.cites} sources={f.sources} /></div>
            </li>
          ))}</ul>
        ) : <Missing reason="未知：语料没有给出站位" />}
      </Section>

      {isEgir && f.aegirPositioning && (
        <Section id="aegir-section" code="05" title="阿戈尔通用站位规则" note="适用于所有阿戈尔流派">
          <AegirRules season={season} ap={f.aegirPositioning} sources={f.sources} ruleText={bond.get(EGIR_BOND)?.effect.text ?? null} />
        </Section>
      )}
    </div>
  );
}
