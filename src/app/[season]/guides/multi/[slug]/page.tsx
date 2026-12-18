import PreUpdateNote from '@/components/PreUpdateNote';
import UpdateImpact from '@/components/UpdateImpact';
import { VersionChip } from '@/components/VersionChip';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { eraOf } from '@/lib/versions';
import ClampQuote from '@/components/ClampQuote';
import type { Metadata } from 'next';
import { aka, bonds, clip, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import { BondChip } from '@/components/BondChip';
import { Thumb } from '@/components/Thumb';
import { LineupCard } from '@/components/analysis/common';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { RunFit, RunPinButton } from '@/components/RunPinButton';
import { multiCalc } from '@/lib/calcLink';
import { multiPin } from '@/lib/runPin';
import { href } from '@/lib/format';
import { loadMultiBond, loadMultiLineups, multiHref, multiSlug } from '@/lib/multiBond';
import { getView, seasonIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => (loadMultiBond(season)?.items ?? []).map((it) => ({ season, slug: multiSlug(it.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
const find = (season: string, s: string) => loadMultiBond(season)?.items.find((it) => multiSlug(it.id) === decodeURIComponent(s));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const it = find(season, s);
  if (!it) return { title: '多盟约流派' };
  const { d, r } = getView(season);
  return {
    title: it.name + ' · 多盟约流派',
    description: clip(`${seasonName(d.season)}流派“${it.name}”${aka(it.aliases)}，用到${bonds(it.bondIds.map((id) => r.bond.get(id)?.name))}，收录 ${it.claims.length} 条玩家结论。${it.claims[0]?.statement ?? ''}`),
  };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const it = find(season, s);
  if (!it) notFound();
  const { d } = getView(season);
  const lu = loadMultiLineups(season)?.items[it.id];
  const pin = multiPin(season, it.id);
  const all = loadMultiBond(season)!.items;
  const bond = new Map(d.bonds.map((b) => [b.id, b]));
  const op = new Map(d.operators.map((o) => [o.id, o]));
  const eq = new Map(d.equipment.map((e) => [e.id, e]));
  const st = it.strategyId ? d.strategies.find((x) => x.id === it.strategyId) : undefined;
  const l = lu?.converted ?? lu?.base ?? null;
  const S = d.season;
  const update = updateLabel(season);
  // newest version first: claims written after the latest balance update lead, the rest keep their order
  const claimsByEra = [...it.claims].sort((a, b) => Number(eraOf(S, b.date) === 'current') - Number(eraOf(S, a.date) === 'current'));
  // other archetypes built on at least two of the same bonds, most shared first
  const related = all.filter((x) => x.id !== it.id)
    .map((x) => ({ x, n: x.bondIds.filter((b) => it.bondIds.includes(b)).length }))
    .filter((r) => r.n >= Math.min(2, it.bondIds.length))
    .sort((a, b) => b.n - a.n || b.x.claims.length - a.x.claims.length).slice(0, 8);
  const chip = (id: string, small = false) => { const b = bond.get(id); return b ? <BondChip key={id} season={season} id={id} name={b.name} kind={b.kind} small={small} /> : null; };
  return (
    <div>
      <PageHead kicker="GUIDES · 多盟约流派" title={it.name} right={pin && <RunPinButton season={season} pin={pin} />}
        sub={<>
          {it.aliases.length > 0 && <span className="mb-2 block text-sm">又名 {it.aliases.join('、')}</span>}
          <span className="mb-3 flex flex-wrap items-center gap-1.5 text-sm">
            {it.bondIds.map((id) => chip(id))}
            {st && <><span className="text-dim">·</span><a className="inline-flex items-center gap-1 lnk" href={href.strat(season, st.id)}><Thumb season={season} kind="strat" id={st.id} />{st.name}</a><span className="text-xs text-muted">（{st.initiator}）</span></>}
          </span>
          <GuideZoneNote kinds={['exp', 'calc']}>玩家原话自动摘自攻略动态，引擎阵容只算盟约激活和叠层。<b className="text-warn">没人工复查过</b>。</GuideZoneNote>
        </>} />
      {pin && <RunFit season={season} pin={pin} />}
      <PreUpdateNote season={season} items={it.claims} what="条结论" chips />
      <UpdateImpact season={season} x={[it.bondIds, it.strategyId, it.conversions]} era={eraOfItem(season, it.claims)} what="这个流派的结论" />

      {it.conversions.length > 0 && (
        <Section title="玩家提到的转职">
          <ul className="space-y-1 text-sm">{it.conversions.map((c, i) => (
            <li key={i} className="flex flex-wrap items-center gap-1">
              {c.opId ? <a className="inline-flex items-center gap-1 lnk" href={href.op(season, c.opId)}><Thumb season={season} kind="op" id={c.opId} />{c.op}</a> : c.op}
              <span className="text-dim">→</span>{chip(c.bondId, true)}
            </li>
          ))}</ul>
        </Section>
      )}

      <Section id="lineup" title={lu?.converted ? '引擎阵容（含转职）' : '引擎阵容'} note="按这个流派的盟约和策略求解，只算盟约激活和叠层，不模拟战斗">
        {!lu ? <Missing reason="引擎阵容还没算出来" /> : !l ? <Missing reason={lu.baseInfeasible ?? '引擎没有找到阵容'} /> : (
          <>
            <LineupCard season={season} l={l} title={lu.converted ? '综合最优阵容（含变形同构体转职）' : '综合最优阵容'} />
            <p className="mt-2 text-sm"><a className="lnk" data-calc-link="multi" href={multiCalc(season, it)}>带进计算器，换成我有的干员 →</a></p>
            {lu.converted && lu.conversions.length > 0 && (
              <div className="mt-3 text-sm text-muted">
                <div className="mb-1 text-ink">转职安排</div>
                <ul className="space-y-1">{lu.conversions.map((c, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-1">
                    <a className="inline-flex items-center gap-1 lnk" href={href.op(season, c.opId)}><Thumb season={season} kind="op" id={c.opId} />{op.get(c.opId)?.name}</a>
                    <span>携带变形同构体 +</span>
                    {c.equipId ? <a className="inline-flex items-center gap-1 lnk" href={href.equip(season, c.equipId)}><Thumb season={season} kind="equip" id={c.equipId} />{eq.get(c.equipId)?.name}</a> : '对应装备'}
                    <span className="text-dim">→</span>{chip(c.bondId, true)}
                  </li>
                ))}</ul>
                {lu.isomorphs && <p className="mt-2 text-xs text-dim">变形同构体按 {lu.isomorphs.assumed} 件计（{lu.isomorphs.why}）。不转职时：{lu.base ? `典型叠层 ${lu.base.stackTypical}/回合，${lu.base.feasible ? '能激活全部目标盟约' : '激活不了全部目标盟约'}` : '没有可行阵容'}。</p>}
              </div>
            )}
            {!lu.converted && lu.isomorphs && <p className="mt-2 text-xs text-dim">变形同构体按 {lu.isomorphs.assumed} 件试过，转职没让阵容更好，所以不安排。</p>}
          </>
        )}
      </Section>

      <Section id="claims" title={`玩家结论原文（${it.claims.length}）`} note={'引号里是原帖原话，小字是 AI 的概括，以原帖为准' + (update ? `；${update}后的排在前面` : '')}>
        <ul className="space-y-3">
          {claimsByEra.map((c, i) => (
            <li key={i} className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
              <div className="border-l-2 border-line2 pl-2"><ClampQuote text={c.quote} /></div>
              <p className="mt-1 pl-2 text-xs text-muted"><span className="text-dim">AI 概括：</span>{c.statement}</p>
              <p className="mt-1 pl-2 text-xs text-dim">{c.url ? <a className="lnk" href={c.url} target="_blank" rel="noopener noreferrer nofollow">{c.title || c.platform}</a> : (c.title || c.platform)} · {c.platform}{c.author ? ' · ' + c.author : ''}{c.date && <> · <span className="num">{c.date}</span></>} <VersionChip era={eraOf(S, c.date)} label={update} /></p>
            </li>
          ))}
        </ul>
      </Section>

      {related.length > 0 && (
        <Section title="用到同样盟约的流派">
          <ul className="grid gap-2 sm:grid-cols-2">
            {related.map(({ x }) => (
              <li key={x.id}>
                <a href={multiHref(season, x.id)} className="frame frame-hover group block">
                  <span className="flex flex-col gap-1.5 p-3">
                    <span className="flex items-baseline gap-2"><span className="font-medium group-hover:text-accent">{x.name}</span><span className="num ml-auto text-xs text-muted">{x.claims.length} 条结论</span></span>
                    <span className="flex flex-wrap gap-1">{x.bondIds.map((b) => { const bb = bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} link={false} small /> : null; })}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <a href={'/' + season + '/guides/multi/'} className="lnk mt-8 inline-block text-sm">← 全部多盟约流派</a>
    </div>
  );
}
