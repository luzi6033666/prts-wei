import { Thumb } from '@/components/Thumb';
import EntityChange from '@/components/EntityChange';
import { assetPath } from '@/lib/assets';
import type { Metadata } from 'next';
import { clip, plain, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import DetailTabs from '@/components/DetailTabs';
import { MechList, asMechFile, mechFor } from '@/components/MechanicsBlock';
import { BondChip, EntityLink } from '@/components/BondChip';
import { Provenance } from '@/components/Sources';
import { DevData, GameText, GuessBadge, KV, Missing, PageHead, Panel, Prov, RawKV, Section, TableWrap, Tag } from '@/components/ui';
import { href, tierLabel } from '@/lib/format';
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
  if (!e) return { title: '装备' };
  return {
    title: e.name + ' · 装备',
    description: clip(`${seasonName(getView(season).d.season)}装备“${e.name}”，${tierLabel(e.tier)} 阶${e.price != null ? `，售价 ${e.price}` : ''}。${e.effect.base ? '基础效果：' + plain(e.effect.base).replace(/。$/, '') + '。' : ''}${e.effect.advanced ? '进阶效果：' + plain(e.effect.advanced).replace(/。$/, '') + '。' : ''}`),
  };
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
  const mf = asMechFile(loadMechanics(season));
  const mech = mechFor(mf, e.id);

  const traitRaws = (id: string) => {
    const o = r.op.get(id);
    if (!o) return [];
    return [...new Set([o.trait.base, o.trait.elite].filter((t): t is string => !!t && t.includes(e.name)))];
  };

  const data = (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div>
        <Section title="原文" code="01">
          {e.effect.textPrts ? <div className="text-sm text-muted"><span className="text-dim">PRTS 原文：</span><GameText text={e.effect.textPrts} /></div> : <Missing reason="无 PRTS 原文" />}
          {e.description && <p className="mt-3 border-l-2 border-line2 pl-3 text-xs italic text-dim prose-game">{e.description}</p>}
        </Section>

        <Section title="合成" code="02">
          {fuseWith || fuseResult || fusedFrom.length ? (
            <div className="space-y-2 text-sm">
              {fuseWith && <div><span className="text-muted">与 </span><EntityLink to={href.equip(season, fuseWith.id)} img={assetPath(season, 'equip', fuseWith.id)}>{fuseWith.name}</EntityLink><span className="text-muted"> 同时持有</span>{fuseResult && <><span className="text-muted"> → 合成为 </span><EntityLink to={href.equip(season, fuseResult.id)} img={assetPath(season, 'equip', fuseResult.id)}>{fuseResult.name}</EntityLink></>}</div>}
              {!fuseWith && fuseResult && <div><span className="text-muted">合成结果 </span><EntityLink to={href.equip(season, fuseResult.id)} img={assetPath(season, 'equip', fuseResult.id)}>{fuseResult.name}</EntityLink></div>}
              {fusedFrom.length > 0 && <div><span className="text-muted">由以下装备合成而来：</span>{fusedFrom.map((x) => <EntityLink key={x.id} to={href.equip(season, x.id)} img={assetPath(season, 'equip', x.id)}>{x.name}</EntityLink>)}</div>}
            </div>
          ) : <span className="text-sm text-muted">无组合合成规则{e.upgradeNum ? '；进阶态需 ' + e.upgradeNum + ' 件同名合成' : ''}</span>}
          {(fuseWith || fuseResult) && e.upgradeNum ? <p className="mt-1 text-xs text-muted">进阶态需 {e.upgradeNum} 件同名合成</p> : null}
        </Section>

        {(e.isomorph || e.isomorphBondId) && (
          <Section title="变形同构体转职" code="02b">
            {e.isomorph ? (
              <div className="space-y-1 text-sm">
                <p className="text-muted">装备天赋原文：同时携带下列装备，携带者视为对应盟约的成员。<Prov k="data" /></p>
                {e.isomorph.rows.map((r) => (
                  <div key={r.raw} className="flex flex-wrap items-center gap-1">
                    {r.equipIds.map((id) => { const x = d.equipment.find((q) => q.id === id); return x ? <EntityLink key={id} to={href.equip(season, id)} img={assetPath(season, 'equip', id)}>{x.name}</EntityLink> : null; })}
                    <span className="text-dim">→</span>
                    {r.bondId ? <BondChip season={season} id={r.bondId} name={d.bonds.find((b) => b.id === r.bondId)?.name ?? r.bondId} kind={d.bonds.find((b) => b.id === r.bondId)?.kind ?? 'core'} /> : <span className="text-warn">{r.raw}</span>}
                  </div>
                ))}
              </div>
            ) : (() => {
              const iso = d.equipment.find((x) => x.isomorph);
              const b = d.bonds.find((x) => x.id === e.isomorphBondId);
              return (
                <p className="text-sm">
                  与 {iso ? <EntityLink to={href.equip(season, iso.id)} img={assetPath(season, 'equip', iso.id)}>{iso.name}</EntityLink> : '变形同构体'} 同时携带时，携带者视为
                  {b ? <BondChip season={season} id={b.id} name={b.name} kind={b.kind} /> : e.isomorphBondId} 的成员（变形同构体的装备天赋原文）。<Prov k="data" />
                </p>
              );
            })()}
            <p className="mt-2 text-xs text-dim">玩家用它组多盟约阵容，见<a className="lnk" href={'/' + season + '/guides/multi/'}>多盟约流派</a>。</p>
          </Section>
        )}

        {ops.length > 0 && (
          <Section title={'产出或用到它的干员（' + ops.length + '）'} code="03">
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>干员</th><th>阶级</th><th>特质原文</th></tr></thead>
                <tbody>{ops.map((o) => <tr key={o.id}><td className="whitespace-nowrap"><EntityLink to={href.op(season, o.id)} img={assetPath(season, 'op', o.id)}>{o.name}</EntityLink></td><td className="num">{tierLabel(o.tier)}</td><td className="text-xs text-muted">{traitRaws(o.id).map((t, i) => <div key={i}><GameText text={t} /></div>)}</td></tr>)}</tbody>
              </table>
            </TableWrap>
          </Section>
        )}

        {strats.length > 0 && (
          <Section title={'关联策略（' + strats.length + '）'} code="04">
            <div className="flex flex-wrap gap-2">{strats.map((x) => <EntityLink key={x.id} to={href.strat(season, x.id)} img={assetPath(season, 'strat', x.id)} sub={x.initiator ?? undefined}>{x.name}</EntityLink>)}</div>
          </Section>
        )}
        {(ops.length === 0 || strats.length === 0) && (
          <p className="mt-10 text-sm text-dim">{ops.length === 0 && strats.length === 0 ? '没有干员特质或策略提到这件装备。' : ops.length === 0 ? '没有干员特质提到这件装备。' : '没有策略提到这件装备。'}</p>
        )}

        {mech.length > 0 && (
          <Section title="相关机制条目" code="05" note="游戏数据里能查到的机制，都没实测过">
            <MechList items={mech} legend={mf?._meta?.statusLegend} />
          </Section>
        )}
      </div>
      <aside className="lg:pt-8">
        <Panel title="归属" code="BOND">
          <KV rows={[
            ['主题盟约', theme ? <span key="t"><BondChip season={season} id={theme.id} name={theme.name} kind={theme.kind} /><GuessBadge title="装备属于哪个盟约是推测的" /></span> : <Missing key="t" reason="无" />],
            ['赋予盟约', e.giveBondId ? <span key="g">{r.bond.get(e.giveBondId)?.name ?? e.giveBondId}</span> : <span key="g" className="text-xs text-dim">否</span>],
            ['盟约效果引用', bondsRef.length ? <span key="b" className="flex flex-wrap gap-1">{bondsRef.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : null; })}</span> : <span key="b" className="text-dim">—</span>],
          ]} />
        </Panel>
        <div className="mt-4"><Panel title="来源与可信度" code="SRC"><Provenance p={e} /></Panel></div>
      </aside>
      <div className="lg:col-span-2">
        <DevData rows={[
          ['equip id', e.id],
          ['trapId', e.trapId],
          ['主题盟约字段', 'giveBondId = ' + (e.themeBondId ?? '—') + '（语义推测）'],
          ['canGiveBond', e.giveBondId ? 'true → ' + e.giveBondId : 'false'],
          ['fuseWith / fuseResult / upgradeNum', [e.fuse?.with ?? '—', e.fuse?.result ?? '—', e.upgradeNum ?? '—'].join(' / ')],
        ]}>
          <RawKV obj={e.params} />
        </DevData>
      </div>
    </div>
  );

  return (
    <div>
      <PageHead
        kicker="EQUIPMENT · 装备"
        title={<span className="flex items-center gap-3"><Thumb season={season} kind="equip" id={e.id} size={56} className="cut-sm border border-line2" /><span>{e.name}</span></span>}
        sub={<span className="flex flex-wrap gap-2"><Tag tone="accent">{tierLabel(e.tier)} 阶</Tag><Tag>售价 {e.price ?? '未知'}</Tag>{e.hideInShop && <Tag tone="yellow">商店隐藏</Tag>}{(fuseWith || fuseResult) && <Tag tone="accent">可合成</Tag>}</span>}
      />
      <EntityChange season={season} id={e.id} at={(s) => href.equip(s, e.id)} />
      <div className="grid gap-3 md:grid-cols-2">
        <Panel title="基础效果"><GameText text={e.effect.base} className="text-sm" /></Panel>
        <Panel title="进阶效果">{e.effect.advanced ? <GameText text={e.effect.advanced} className="text-sm" /> : <Missing reason="无单独进阶效果（PRTS 标注基础与进阶相同或不存在）" />}</Panel>
      </div>
      <DetailTabs
        defaultTab="data"
        playNote="推算与玩家经验"
        dataNote="解包 / PRTS"
        play={<Section id="analysis" title="适用分析" code="P"><AnalysisSlot season={season} kind="equipment" id={e.id} /></Section>}
        data={data}
      />
    </div>
  );
}