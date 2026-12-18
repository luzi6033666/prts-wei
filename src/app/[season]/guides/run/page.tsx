import PreUpdateNote from '@/components/PreUpdateNote';
import { VersionChip } from '@/components/VersionChip';
import { UpdateImpactLine } from '@/components/UpdateImpact';
import { loadCommunity } from '@/components/analysis/community';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { seasonMeta } from '@/lib/pageMeta';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { names } from '@/components/analysis/common';
import { AegirRules } from '@/components/analysis/research';
import { EGIR_BOND, loadRunGuides, runHref } from '@/lib/research';
import { seasonParams } from '@/lib/view';

export const generateMetadata = seasonMeta('道中运营', ({ d }, name) => {
  const n = loadRunGuides(d.season.id)?.archetypes.length;
  return n ? `${name}的 ${n} 个流派怎么运营：几本停几回合、每阶段抓谁、最终阵容和站位，附原帖原句。` : `${name}没有收录道中运营。`;
});
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const f = loadRunGuides(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="道中运营" />
      <PreUpdateNote season={season} /><Missing reason="该赛季没有收录社区语料" /></div>);
  const { bond } = names(season);
  const update = updateLabel(season);
  const egir = bond.get(EGIR_BOND);
  const archetype = new Map((loadCommunity(season)?.items ?? []).map((it) => [it.id, it]));
  return (
    <div>
      <PageHead
        kicker="GUIDES · 道中运营"
        title="道中运营"
        sub={<GuideZoneNote kinds={['exp']}>玩家经验，没实测过。每个流派四件事：几本停几回合、每阶段抓谁、最终阵容、最终站位。取自 {f.archetypes.length} 篇整理攻略，共 {f.quoteCount} 条逐字引文；语料没说的标未知</GuideZoneNote>}
      />
      <PreUpdateNote season={season} items={f.archetypes} impact={f.archetypes.map((a) => [a, archetype.get(a.archetypeId)?.bonds])} what="个流派" chips />
      <Section title="按流派查看" note="“节奏”列是各阶段的回合与本数，点流派名看每一阶段做什么">
        <div className="overflow-x-auto">
          <table className="tbl tbl-stack sm:min-w-[720px]" id="run-table">
            <thead><tr><th>流派</th><th>节奏（回合 / 本）</th><th>最终阵容</th><th>语料没说</th></tr></thead>
            <tbody>
              {f.archetypes.map((a) => {
                const ops = a.finalLineup?.operators ?? [];
                const era = eraOfItem(season, a);
                return (
                  <tr key={a.archetypeId} data-run={a.archetypeId}>
                    <td className="sm:whitespace-nowrap"><a className="lnk" href={runHref(season, a.archetypeId)}>{a.name}</a> <VersionChip era={era} label={update} /></td>
                    <td data-label="节奏" className="text-xs text-muted">{a.stayRounds.length ? a.stayRounds.map((s) => s.when).join(' → ') : <Missing reason="未知" />}</td>
                    <td data-label="最终阵容" className="text-xs">{ops.length ? ops.join('、') : <Missing reason="未知" />}
                      <UpdateImpactLine season={season} x={[ops.map((n) => a.opRefs[n]?.id), archetype.get(a.archetypeId)?.bonds]} era={era} /></td>
                    <td data-label="语料没说" className="text-xs text-dim" title={a.unknown.join('\n') || undefined}>{a.unknown.length ? a.unknown.map((u) => u.split('：')[0]).join('、') : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-dim">「最终阵容」是原文给出的名单，部分攻略列的是候选与替补（多于战场 8 格），详见各流派页的说明。</p>
      </Section>
      {f.aegirPositioning && (
        <Section id="aegir-section" title="阿戈尔的最终站位" note="阿戈尔靠吞噬身前一格叠层，站位直接影响层数">
          <AegirRules season={season} ap={f.aegirPositioning} sources={f.sources} ruleText={egir?.effect.text ?? null} />
        </Section>
      )}
    </div>
  );
}
