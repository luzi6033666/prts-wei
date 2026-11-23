import ClampQuote from '@/components/ClampQuote';
import type { Metadata } from 'next';
import { BondChip } from '@/components/BondChip';
import { Thumb } from '@/components/Thumb';
import { LineupCard } from '@/components/analysis/common';
import { GuideZoneNote, Missing, PageHead, Prov, Section } from '@/components/ui';
import { href } from '@/lib/format';
import { loadMultiBond, loadMultiLineups, type MultiArchetype, type MultiLineup } from '@/lib/multiBond';
import { getView, seasonParams } from '@/lib/view';

export const metadata: Metadata = { title: '多盟约流派' };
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

function Archetype({ season, d, it, lu }: { season: string; d: V; it: MultiArchetype; lu: MultiLineup | undefined }) {
  const bond = new Map(d.bonds.map((b) => [b.id, b]));
  const op = new Map(d.operators.map((o) => [o.id, o]));
  const eq = new Map(d.equipment.map((e) => [e.id, e]));
  const st = it.strategyId ? d.strategies.find((s) => s.id === it.strategyId) : undefined;
  const l = lu?.converted ?? lu?.base ?? null;
  return (
    <article id={it.id} className="scroll-mt-16 rounded-[var(--r-lg)] border border-line bg-panel p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{it.name}</h3>
        {it.aliases.length > 0 && <span className="text-xs text-dim">又名 {it.aliases.join('、')}</span>}
        <span className="text-xs text-muted">{it.claims.length} 条结论</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
        {it.bondIds.map((id) => { const b = bond.get(id); return b ? <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} /> : null; })}
        {st && <><span className="text-dim">·</span><a className="inline-flex items-center gap-1 lnk" href={href.strat(season, st.id)}><Thumb season={season} kind="strat" id={st.id} />{st.name}</a><span className="text-xs text-muted">（{st.initiator}）</span></>}
      </div>
      {it.conversions.length > 0 && (
        <div className="mt-2 text-xs text-muted">玩家提到的转职：{it.conversions.map((c, i) => (
          <span key={i}>{i > 0 && '；'}{c.opId ? <a className="inline-flex items-center gap-1 align-middle lnk" href={href.op(season, c.opId)}><Thumb season={season} kind="op" id={c.opId} />{c.op}</a> : c.op} → 【{bond.get(c.bondId)?.name}】</span>
        ))}</div>
      )}
      <div className="mt-3">
        {!lu ? <Missing reason="引擎阵容还没算出来" /> : !l ? <Missing reason={lu.baseInfeasible ?? '引擎没有找到阵容'} /> : (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-xs text-muted" data-multi-summary>
              <span className="text-dim">{lu.converted ? '引擎阵容（含转职）' : '引擎阵容'}</span>
              <span className="flex flex-wrap items-center gap-1">{l.opIds.map((id) => <a key={id} href={href.op(season, id)} title={op.get(id)?.name}><Thumb season={season} kind="op" id={id} /></a>)}</span>
              <span>典型叠层 <b className="num text-ink">{l.stackTypical}</b>/回合 · 资金 <b className="num text-ink">{l.cost}</b> · 激活 <b className="num text-ink">{l.activeBondIds.length}</b> 个盟约</span>
            </div>
            <details className="mt-2">
              <summary className="text-sm text-accent">阵容详情和转职安排</summary>
              <div className="mt-2">
            <LineupCard season={season} l={l} title={lu.converted ? '引擎阵容（含变形同构体转职）' : '引擎阵容'} />
            {lu.converted && lu.conversions.length > 0 && (
              <div className="mt-2 text-xs text-muted">
                <div>转职安排：{lu.conversions.map((c, i) => (
                  <span key={i}>{i > 0 && '；'}<a className="inline-flex items-center gap-1 align-middle lnk" href={href.op(season, c.opId)}><Thumb season={season} kind="op" id={c.opId} />{op.get(c.opId)?.name}</a> 携带 变形同构体 + {c.equipId ? <a className="inline-flex items-center gap-1 align-middle lnk" href={href.equip(season, c.equipId)}><Thumb season={season} kind="equip" id={c.equipId} />{eq.get(c.equipId)?.name}</a> : '对应装备'} → 视为【{bond.get(c.bondId)?.name}】</span>
                ))}</div>
                {lu.isomorphs && <div className="mt-1 text-dim">变形同构体按 {lu.isomorphs.assumed} 件计（假设：{lu.isomorphs.why}）。不转职时的阵容：{lu.base ? `典型叠层 ${lu.base.stackTypical}/回合，${lu.base.feasible ? '可激活全部目标盟约' : '无法激活全部目标盟约'}` : '无'}。</div>}
              </div>
            )}
            {!lu.converted && lu.isomorphs && <p className="mt-2 text-xs text-dim">变形同构体按 {lu.isomorphs.assumed} 件试过，转职没有让阵容更好，所以不安排。</p>}
              </div>
            </details>
          </>
        )}
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-accent">玩家结论原文（{it.claims.length}）</summary>
        <ul className="mt-2 space-y-2">
          {it.claims.map((c, i) => (
            <li key={i} className="text-sm">
              <div><ClampQuote text={c.quote} /></div>
              <div className="text-xs text-dim">{c.statement} · {c.url ? <a className="lnk" href={c.url} target="_blank" rel="noopener noreferrer nofollow">{c.platform}{c.author ? ' · ' + c.author : ''}</a> : c.platform} · <span className="num">{c.date}</span></div>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const f = loadMultiBond(season);
  const lu = loadMultiLineups(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="多盟约流派" /><Missing reason="该赛季没有多盟约流派数据" /></div>);
  const conv = f.items.filter((it) => it.strategyId === 'strat.band_damaztic' || it.strategyId === 'strat.band_mech');
  const rest = f.items.filter((it) => !conv.includes(it));
  return (
    <div>
      <PageHead kicker="GUIDES · 多盟约" title="多盟约流派"
        sub={<GuideZoneNote kinds={['exp', 'calc']}>从攻略动态里挑出多盟约的打法，按盟约组合和策略归类，附玩家原话和引擎算的阵容。<b className="text-warn">自动整理，未经人工复查</b>。</GuideZoneNote>} />
      <div className="mb-4 border-l-2 border-line2 bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted">
        盟约和策略由 AI 从流派名和原帖里读出，再对照原文逐项核对，对不上的已丢掉。常见缩写：「精灵奥」= 精准 + 灵巧 + 奥术，「大变」= 变形同构，「大丑」= 森蚺的暴躁铁皮。
        这里只收名字里就有多个盟约的流派，和靠转职的大变、森蚺流派；单一大盟约的流派见<a className="lnk" href={'/' + season + '/guides/'}>攻略中心</a>。
        引擎阵容只算盟约激活和叠层，不模拟战斗。{lu?._meta.isomorphLimitation}
      </div>
      <Section title="变形同构体转职对照" code="00"><ConversionTable season={season} d={d} /></Section>
      <Section title={`转职流派（${conv.length}）`} code="01" note="变形同构（大变）与森蚺（大丑）">
        <div className="grid items-start gap-3 lg:grid-cols-2">{conv.map((it) => <Archetype key={it.id} season={season} d={d} it={it} lu={lu?.items[it.id]} />)}</div>
      </Section>
      <Section title={`其他多盟约流派（${rest.length}）`} code="02" note="按结论条数从多到少">
        <div className="grid items-start gap-3 lg:grid-cols-2">{rest.map((it) => <Archetype key={it.id} season={season} d={d} it={it} lu={lu?.items[it.id]} />)}</div>
      </Section>
      <p className="mt-4 text-xs text-dim">{f._meta.note} 生成：{f._meta.from}{lu ? '；引擎阵容 ' + lu._meta.generatedAt.slice(0, 10) : ''}。</p>
    </div>
  );
}
