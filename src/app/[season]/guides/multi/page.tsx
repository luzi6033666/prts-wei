import PreUpdateNote from '@/components/PreUpdateNote';
import { impactBrief } from '@/components/UpdateImpact';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { eraOf } from '@/lib/versions';
import { seasonMeta } from '@/lib/pageMeta';
import { BondChip } from '@/components/BondChip';
import { Thumb } from '@/components/Thumb';
import MultiBrowser, { type MultiCardData } from '@/components/MultiBrowser';
import { GuideZoneNote, Missing, PageHead, Prov } from '@/components/ui';
import { kwOf } from '@/lib/keywords';
import { assetPath } from '@/lib/assets';
import { href } from '@/lib/format';
import { CONVERSION_STRATEGIES, loadMultiBond, loadMultiLineups, multiHref } from '@/lib/multiBond';
import { getView, seasonParams } from '@/lib/view';

export const generateMetadata = seasonMeta('多盟约流派', ({ d }, name) => {
  const n = loadMultiBond(d.season.id)?.items.length;
  return n ? `${name}里同时开几个盟约的打法，共 ${n} 个流派，附玩家原话和引擎算的阵容。` : `${name}没有多盟约流派数据。`;
});
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

type V = ReturnType<typeof getView>['d'];

function ConversionTable({ season, d }: { season: string; d: V }) {
  const iso = d.equipment.find((e) => e.isomorph);
  if (!iso?.isomorph) return <Missing reason="本赛季没有变形同构体数据" />;
  const bond = new Map(d.bonds.map((b) => [b.id, b]));
  const eq = new Map(d.equipment.map((e) => [e.id, e]));
  return (
    <div>
      <p className="mb-2 text-sm text-muted">
        <a className="inline-flex items-center gap-1 align-middle lnk" href={href.equip(season, iso.id)}><Thumb season={season} kind="equip" id={iso.id} />变形同构体</a>
        ：「携带者获得额外盟约（由另一件携带装备而定）」。下表是它的装备天赋原文：同时携带左列装备，携带者视为右列盟约的成员。<Prov k="data" />
      </p>
      <div className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {iso.isomorph.rows.map((r) => {
          const b = r.bondId ? bond.get(r.bondId) : undefined;
          return (
            <div key={r.raw} className="flex flex-wrap items-center gap-1">
              {r.equipIds.slice(0, 1).map((id) => <a key={id} className="inline-flex items-center gap-1 hover:text-accent" href={href.equip(season, id)}><Thumb season={season} kind="equip" id={id} />{eq.get(id)?.name}</a>)}
              {r.equipIds.length > 1 && <span className="text-[11px] text-dim">等 {r.equipIds.length} 件同系列</span>}
              <span className="text-dim">→</span>
              {b ? <BondChip season={season} id={b.id} name={b.name} kind={b.kind} /> : <span className="text-warn">{r.raw}</span>}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-dim">怎么拿到：选策略“变形同构”（变形者集群），每 5 回合给 1 件；缪尔赛思获得时给 1 件，精锐给 2 件。</p>
    </div>
  );
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const f = loadMultiBond(season);
  const lu = loadMultiLineups(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="多盟约流派" />
      <PreUpdateNote season={season} /><Missing reason="该赛季没有多盟约流派数据" /></div>);
  const op = new Map(d.operators.map((o) => [o.id, o]));
  const st = new Map(d.strategies.map((x) => [x.id, x]));
  const bondNames = new Map(d.bonds.map((b) => [b.id, b.name]));
  const update = updateLabel(season);
  const S = d.season;
  const since = (it: { claims: { date?: string | null }[] }) => it.claims.filter((c) => eraOf(S, c.date) === 'current').length;
  // the archetypes players still write about after the latest balance update come first
  const items: MultiCardData[] = [...f.items].sort((a, b) => since(b) - since(a) || b.claims.length - a.claims.length).map((it) => {
    const x = lu?.items[it.id];
    const l = x?.converted ?? x?.base ?? null;
    const s = it.strategyId ? st.get(it.strategyId) : undefined;
    const era = eraOfItem(season, it.claims);
    return {
      kw: kwOf(it.name, ...it.aliases, ...it.bondIds.map((b) => bondNames.get(b)), s?.name), id: it.id, href: multiHref(season, it.id), name: it.name, aliases: it.aliases, bondIds: it.bondIds,
      strat: s ? { id: s.id, name: s.name, img: assetPath(season, 'strat', s.id) } : null,
      conversion: !!it.strategyId && CONVERSION_STRATEGIES.has(it.strategyId), claims: it.claims.length,
      claimsSince: since(it), era, impact: impactBrief(season, [it.bondIds, it.strategyId, it.conversions], era),
      lineup: l ? { faces: l.opIds.map((id) => ({ id, name: op.get(id)?.name ?? id, img: assetPath(season, 'op', id) })), stack: l.stackTypical, converted: !!x?.converted } : null,
      noLineup: !x ? '引擎阵容还没算出来' : l ? null : x.baseInfeasible ?? '引擎没有找到阵容',
    };
  });
  const bonds = Object.fromEntries(d.bonds.map((b) => [b.id, { n: b.name, k: b.kind }]));
  return (
    <div>
      <PageHead kicker="GUIDES · 多盟约" title="多盟约流派"
        sub={<GuideZoneNote kinds={['exp', 'calc']}>从攻略动态里挑出同时开几个盟约的打法，附玩家原话和引擎算的阵容。<b className="text-warn">自动整理，没人工复查过</b>。</GuideZoneNote>} />
      <div className="mb-4 border-l-2 border-line2 bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted">
        常见缩写：「精灵奥」= 精准 + 灵巧 + 奥术，「大变」= 变形同构，「大丑」= 森蚺的暴躁铁皮。只收名字里就有几个盟约的流派，和靠转职的大变、大丑流派；单一大盟约的打法见<a className="lnk" href={'/' + season + '/guides/core-stacks/'}>大盟约叠什么</a>。
        引擎阵容只算盟约激活和叠层，不模拟战斗。
      </div>
      <PreUpdateNote season={season} items={f.items.map((it) => it.claims)} impact={f.items.map((it) => [it.bondIds, it.strategyId, it.conversions])} what="个流派" chips />
      <MultiBrowser season={season} items={items} bonds={bonds} update={update} />
      <details className="mt-6 rounded-[var(--r-lg)] border border-line bg-panel p-3" id="multi-isomorph">
        <summary className="text-sm text-muted hover:text-ink">变形同构体转职对照：带哪件装备算哪个盟约</summary>
        <div className="mt-3"><ConversionTable season={season} d={d} /></div>
      </details>
      <p className="mt-4 text-xs text-dim">盟约和策略由 AI 从流派名和原帖里读出，再对照原文逐项核对，对不上的已丢掉。{lu?._meta.isomorphLimitation}</p>
    </div>
  );
}
