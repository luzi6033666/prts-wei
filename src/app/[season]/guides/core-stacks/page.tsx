import PreUpdateNote from '@/components/PreUpdateNote';
import { UpdateImpactLine } from '@/components/UpdateImpact';
import { eraOfItem } from '@/lib/eras';
import { seasonMeta } from '@/lib/pageMeta';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { BondLink, names } from '@/components/analysis/common';
import { LEVEL_TITLE } from '@/components/analysis/research';
import { loadCoreBondStacks, orderedPairs } from '@/lib/research';
import { seasonParams } from '@/lib/view';

export const generateMetadata = seasonMeta('大盟约适合叠什么小盟约', ({ d }, name) => loadCoreBondStacks(d.season.id)
  ? `${name}每个大盟约适合叠什么小盟约，取自森空岛和 B 站的玩家帖子，附原文引文。`
  : `${name}没有收录大盟约搭配小盟约的玩家帖子。`);
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const f = loadCoreBondStacks(season);
  const { d } = names(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="大盟约适合叠什么小盟约" />
      <PreUpdateNote season={season} /><Missing reason="该赛季没有收录社区语料" /></div>);
  const core = d.bonds.filter((b) => b.kind === 'core' && f.bonds[b.id]);
  const guideUrl = (id: string) => `/${season}/guides/bonds/${encodeURIComponent(id.slice(id.indexOf('.') + 1))}/#core-stacks`;
  return (
    <div>
      <PageHead
        kicker="GUIDES · 大盟约 × 小盟约"
        title="大盟约适合叠什么小盟约"
        sub={<GuideZoneNote kinds={['exp']}>社区共识，取自森空岛 / B 站玩家帖子，共 {f.quoteCount} 条逐字引文；不是引擎评分。页内引用游戏数据的地方单独标出</GuideZoneNote>}
      />
      <PreUpdateNote season={season} items={core.map((b) => f.bonds[b.id])} impact={core.map((b) => [b.id, f.bonds[b.id].pairs.filter((p) => p.evidenceLevel === 'strong').map((p) => p.additionalBondId)])} what="个大盟约的搭配" />
      <Section title="总览" note="点击大盟约查看每个搭配的原帖引文">
        <div className="overflow-x-auto">
          <table className="tbl tbl-stack sm:min-w-[640px]" id="core-stacks-table">
            <thead><tr><th>大盟约</th><th title={LEVEL_TITLE.strong}>明确推荐</th><th title={LEVEL_TITLE.weak}>仅提及</th><th /></tr></thead>
            <tbody>
              {core.map((b) => {
                const pairs = orderedPairs(f.bonds[b.id].pairs);
                const strong = pairs.filter((p) => p.evidenceLevel === 'strong');
                const weak = pairs.filter((p) => p.evidenceLevel !== 'strong');
                return (
                  <tr key={b.id} data-core={b.id}>
                    <td className="sm:whitespace-nowrap"><BondLink season={season} id={b.id} /></td>
                    <td data-label="明确推荐"><div className="flex flex-wrap gap-1">{strong.length ? strong.map((p) => <BondLink key={p.additionalBondId} season={season} id={p.additionalBondId} />) : <Missing reason="无" />}</div>
                      <UpdateImpactLine season={season} x={[b.id, strong.map((p) => p.additionalBondId)]} era={eraOfItem(season, f.bonds[b.id])} /></td>
                    <td data-label="仅提及"><div className="flex flex-wrap gap-1 opacity-70">{weak.length ? weak.map((p) => <BondLink key={p.additionalBondId} season={season} id={p.additionalBondId} />) : <span className="text-xs text-dim">—</span>}</div></td>
                    <td className="sm:whitespace-nowrap"><a className="lnk text-xs" href={guideUrl(b.id)}>看引文 →</a></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="怎么读这张表">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li><b className="text-ink">明确推荐</b>：原帖明确说要这样搭（例如「盟约方面，不屈和突袭必须有」）。同一格里的先后没有高低之分。</li>
          <li><b className="text-ink">仅提及</b>：两者只是在同一帖里出现，没说要这样搭，只能当线索。</li>
          <li>表里没有的小盟约，是帖子里找不到能原样引用的说法，不代表不能搭。</li>
          <li>想看<b className="text-ink">可核实的数据关系</b>（哪些干员同时属于两边、谁的特质给谁叠层），在各大盟约的图鉴页「数据」里；想看<b className="text-ink">引擎评分</b>，在各大盟约攻略页的“最佳附加盟约”。</li>
        </ul>
      </Section>
    </div>
  );
}
