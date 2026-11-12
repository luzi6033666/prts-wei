import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import { MechList, asMechFile, mechFor } from '@/components/MechanicsBlock';
import { BondChip, EntityLink } from '@/components/BondChip';
import { Provenance } from '@/components/Sources';
import { GameText, GuessBadge, KV, Missing, PageHead, Panel, Section, TableWrap, Tag } from '@/components/ui';
import { fmtVal, href, tierLabel } from '@/lib/format';
import { idFrom, slug } from '@/lib/relations';
import { getView, seasonIds, loadMechanics } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.equipment.map((e) => ({ season, slug: slug(e.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const e = getView(season).r.equip.get(idFrom('equip', s));
  return { title: e ? e.name + ' · 装备' : '装备' };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { d, r } = getView(season);
  const e = r.equip.get(idFrom('equip', s));
  if (!e) notFound();
  const ops = (r.equipOperators.get(e.id) ?? []).map((id) => r.op.get(id)).filter((x) => !!x);
  const strats = (r.equipStrategies.get(e.id) ?? []).map((id) => r.strat.get(id)).filter((x) => !!x);
  const bondsRef = (r.equipBonds.get(e.id) ?? []).filter((b) => b !== e.themeBondId);
  const theme = e.themeBondId ? r.bond.get(e.themeBondId) : null;
  const fuseWith = e.fuse?.with ? r.equip.get(e.fuse.with) : null;
  const fuseResult = e.fuse?.result ? r.equip.get(e.fuse.result) : null;
  const fusedFrom = d.equipment.filter((x) => x.fuse?.result === e.id);

  const traitRaws = (id: string) => {
    const o = r.op.get(id);
    if (!o) return [];
    return [...new Set([o.trait.base, o.trait.elite].filter((t): t is string => !!t && t.includes(e.name)))];
  };

  return (
    <div>
      <PageHead
        kicker={'EQUIPMENT // ' + e.trapId}
        title={e.name}
        sub={<span className="flex flex-wrap gap-2"><Tag tone="accent">{tierLabel(e.tier)} 阶</Tag><Tag>售价 {e.price ?? '未知'}</Tag>{e.hideInShop && <Tag tone="yellow">商店隐藏</Tag>}{(fuseWith || fuseResult) && <Tag tone="accent">可合成</Tag>}</span>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div>
          <Section title="效果" code="01">
            <div className="grid gap-3 md:grid-cols-2">
              <Panel title="基础"><GameText text={e.effect.base} className="text-sm" /></Panel>
              <Panel title="进阶">{e.effect.advanced ? <GameText text={e.effect.advanced} className="text-sm" /> : <Missing reason="无单独进阶效果（PRTS 标注基础与进阶相同或不存在）" />}</Panel>
            </div>
            {e.effect.textPrts && <div className="mt-2 text-xs text-muted"><span className="text-dim">PRTS 原文：</span><GameText text={e.effect.textPrts} /></div>}
            {e.description && <p className="mt-3 border-l-2 border-line2 pl-3 text-xs italic text-dim prose-game">{e.description}</p>}
          </Section>

          <Section title="合成" code="02" note="解包 canFuse / fuseWith / fuseResult">
            {fuseWith || fuseResult || fusedFrom.length ? (
              <div className="space-y-2 text-sm">
                {fuseWith && <div><span className="text-muted">与 </span><EntityLink to={href.equip(season, fuseWith.id)}>{fuseWith.name}</EntityLink><span className="text-muted"> 同时持有</span>{fuseResult && <><span className="text-muted"> → 合成为 </span><EntityLink to={href.equip(season, fuseResult.id)}>{fuseResult.name}</EntityLink></>}</div>}
                {!fuseWith && fuseResult && <div><span className="text-muted">合成结果 </span><EntityLink to={href.equip(season, fuseResult.id)}>{fuseResult.name}</EntityLink></div>}
                {fusedFrom.length > 0 && <div><span className="text-muted">由以下装备合成而来：</span>{fusedFrom.map((x) => <EntityLink key={x.id} to={href.equip(season, x.id)}>{x.name}</EntityLink>)}</div>}
              </div>
            ) : <span className="text-sm text-muted">无组合合成规则{e.upgradeNum ? '；进阶态需 ' + e.upgradeNum + ' 件同名合成（upgradeNum）' : ''}</span>}
            {(fuseWith || fuseResult) && e.upgradeNum ? <p className="mt-1 text-xs text-muted">进阶态 upgradeNum = {e.upgradeNum}</p> : null}
          </Section>

          <Section title={'产出 / 引用该装备的干员特质（' + ops.length + '）'} code="03">
            {ops.length ? (
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>干员</th><th>阶级</th><th>特质原文</th></tr></thead>
                  <tbody>{ops.map((o) => <tr key={o.id}><td className="whitespace-nowrap"><EntityLink to={href.op(season, o.id)}>{o.name}</EntityLink></td><td className="num">{tierLabel(o.tier)}</td><td className="text-xs text-muted">{traitRaws(o.id).map((t, i) => <div key={i}><GameText text={t} /></div>)}</td></tr>)}</tbody>
                </table>
              </TableWrap>
            ) : <Missing reason="没有干员特质涉及该装备" />}
          </Section>

          <Section title={'关联策略（' + strats.length + '）'} code="04">
            {strats.length ? <div className="flex flex-wrap gap-2">{strats.map((x) => <EntityLink key={x.id} to={href.strat(season, x.id)} sub={x.initiator ?? undefined}>{x.name}</EntityLink>)}</div> : <Missing reason="无关联策略" />}
          </Section>

          {(() => { const mf = asMechFile(loadMechanics(season)); const items = mechFor(mf, e.id); return items.length ? (
            <Section title="相关机制条目" code="M" note="来自机制研究层；“客户端模板确认”仍为 B 级、未实测">
              <MechList items={items} legend={mf?._meta?.statusLegend} />
            </Section>
          ) : null; })()}

          <Section id="analysis" title="适用分析" code="05">
            <AnalysisSlot season={season} kind="equipment" id={e.id} />
          </Section>

          <Section title="数值参数（解包原值）" code="06">
            <TableWrap><table className="tbl"><tbody>{Object.entries(e.params).map(([k, v]) => <tr key={k}><td className="num text-muted">{k}</td><td className="num">{typeof v === 'number' || typeof v === 'string' ? fmtVal(v) : JSON.stringify(v)}</td></tr>)}</tbody></table></TableWrap>
          </Section>
        </div>
        <aside className="lg:pt-8">
          <Panel title="归属" code="BOND">
            <KV rows={[
              ['主题盟约', theme ? <span key="t"><BondChip season={season} id={theme.id} name={theme.name} kind={theme.kind} /><GuessBadge title="解包字段 giveBondId，语义为推测：装备的盟约归属" /></span> : <Missing key="t" reason="无" />],
              ['赋予盟约', e.giveBondId ? <span key="g" className="num text-xs">{r.bond.get(e.giveBondId)?.name ?? e.giveBondId}<span className="text-dim">（canGiveBond=true）</span></span> : <span key="g" className="text-xs text-dim">否（canGiveBond=false）</span>],
              ['盟约效果引用', bondsRef.length ? <span key="b" className="flex flex-wrap gap-1">{bondsRef.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : null; })}</span> : <span key="b" className="text-dim">—</span>],
            ]} />
            <p className="mt-2 text-[11px] text-dim">主题盟约注：解包字段 giveBondId，语义为推测——装备的盟约归属。</p>
          </Panel>
          <div className="mt-4"><Panel title="来源与可信度" code="SRC"><Provenance p={e} /></Panel></div>
        </aside>
      </div>
    </div>
  );
}