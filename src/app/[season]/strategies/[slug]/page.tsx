import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import { MechList, asMechFile, mechFor } from '@/components/MechanicsBlock';
import { BondChip, EntityLink } from '@/components/BondChip';
import { Provenance } from '@/components/Sources';
import { GameText, GuessBadge, KV, Missing, PageHead, Panel, Section, TableWrap, Tag } from '@/components/ui';
import { BAND_TYPE_LABEL, SKILL_TYPE_LABEL, availText, fmtVal, href, tierLabel } from '@/lib/format';
import { idFrom, slug } from '@/lib/relations';
import { getView, seasonIds, loadMechanics } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.strategies.map((x) => ({ season, slug: slug(x.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const x = getView(season).r.strat.get(idFrom('strat', s));
  return { title: x ? x.name + ' · 策略' : '策略' };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { d, r } = getView(season);
  const x = r.strat.get(idFrom('strat', s));
  if (!x) notFound();
  const modeName = new Map(d.modes.map((m) => [m.id, m]));
  const bonds = [...new Set(x.relatedBondIds)];
  const av = x.skill ? availText(x.skill.availType, x.skill.availCount) : null;

  return (
    <div>
      <PageHead
        kicker={'STRATEGY // ' + x.id}
        title={x.name}
        sub={<span className="flex flex-wrap gap-2">{x.bandType && <Tag tone="accent">{BAND_TYPE_LABEL[x.bandType] ?? x.bandType}</Tag>}{x.skill && <Tag>{SKILL_TYPE_LABEL[x.skill.type] ?? x.skill.type}</Tag>}{x.inactiveModeIds.length > 0 && <Tag tone="warn">部分模式禁用</Tag>}</span>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div>
          <Section title="效果" code="01">
            <Panel><div className="p-4 text-sm"><GameText text={x.effect} /></div></Panel>
          </Section>

          <Section title={'关联盟约（' + bonds.length + '）'} code="02">
            {bonds.length ? (
              <div className="flex flex-wrap gap-2">
                {bonds.map((b) => { const bb = r.bond.get(b); return bb ? <span key={b} className="inline-flex items-center gap-1"><BondChip season={season} id={b} name={bb.name} kind={bb.kind} /><span className="text-[10px] text-dim">{x.declaredBondIds.includes(b) ? '解包声明' : '文本点名'}</span></span> : null; })}
              </div>
            ) : <Missing reason="无关联盟约" />}
          </Section>

          <Section title="点名的干员 / 装备" code="03">
            <div className="flex flex-wrap gap-2">
              {x.operatorRefIds.map((id) => { const o = r.op.get(id); return o ? <EntityLink key={id} to={href.op(season, id)} sub={tierLabel(o.tier) + '阶'}>{o.name}</EntityLink> : null; })}
              {x.equipmentRefIds.map((id) => { const e = r.equip.get(id); return e ? <EntityLink key={id} to={href.equip(season, id)} sub="装备">{e.name}</EntityLink> : null; })}
              {!x.operatorRefIds.length && !x.equipmentRefIds.length && <Missing reason="效果未点名干员或装备" />}
            </div>
          </Section>

          <Section title="禁用模式" code="04" note="解包 inactiveModeIdList">
            {x.inactiveModeIds.length ? (
              <div className="flex flex-wrap gap-1">{x.inactiveModeIds.map((m) => { const mm = modeName.get(m); return <Tag key={m} tone="warn" title={m}>{mm ? mm.name + (mm.code ? ' · ' + mm.code : '') : m}</Tag>; })}</div>
            ) : <span className="text-sm text-muted">所有已收录模式均可用</span>}
            <p className="mt-2 text-[11px] text-dim">修订期禁用的策略名单官方尚未公布，此处只反映解包表。</p>
          </Section>

          {(() => { const mf = asMechFile(loadMechanics(season)); const items = mechFor(mf, x.id); return items.length ? (
            <Section title="相关机制条目" code="M" note="来自机制研究层；“客户端模板确认”仍为 B 级、未实测">
              <MechList items={items} legend={mf?._meta?.statusLegend} />
            </Section>
          ) : null; })()}

          <Section id="analysis" title="这个策略之后怎么玩" code="05">
            <AnalysisSlot season={season} kind="strategy" id={x.id} />
          </Section>

          {Object.keys(x.params).length > 0 && (
            <Section title="数值参数（解包原值）" code="06">
              {Object.entries(x.params).map(([k, arr]) => (
                <details key={k} className="mb-2 text-xs" open={Object.keys(x.params).length === 1}>
                  <summary className="num cursor-pointer text-muted">{k}（{arr.length}）</summary>
                  {arr.map((bb, i) => (
                    <TableWrap key={i}><table className="tbl"><tbody>{Object.entries(bb).map(([kk, vv]) => <tr key={kk}><td className="num text-muted">{kk}</td><td className="num">{typeof vv === 'number' || typeof vv === 'string' ? fmtVal(vv) : JSON.stringify(vv)}</td></tr>)}</tbody></table></TableWrap>
                  ))}
                </details>
              ))}
            </Section>
          )}
        </div>
        <aside className="lg:pt-8">
          <Panel title="基本信息" code="INFO">
            <KV rows={[
              ['发起人', x.initiator ?? <Missing key="i" />],
              ['初始生命', x.initialHp !== null ? <span key="h" className="num text-lg text-accent">{x.initialHp}</span> : <Missing key="h" />],
              ['类型', x.bandType ? (BAND_TYPE_LABEL[x.bandType] ?? x.bandType) : <Missing key="b" />],
              ['主动/被动', x.skill ? (SKILL_TYPE_LABEL[x.skill.type] ?? x.skill.type) : <Missing key="s" reason="该赛季未收录技能信息" />],
              ['消耗', x.skill ? <span key="c" className="num">{x.skill.cost}</span> : <Missing key="c" reason="未收录" />],
              ['可用次数', av ? <span key="a">{av.text}{av.guess && <GuessBadge />}</span> : <Missing key="a" reason="未收录" />],
              ['目标', x.skill?.targetType ? <span key="t" className="num text-xs">{x.skill.targetType}{x.skill.targetFilter ? ' / ' + x.skill.targetFilter : ''}</span> : <span key="t" className="text-dim">—</span>],
              ['解锁条件', x.unlock ?? <span key="u" className="text-muted">表内无解锁条件</span>],
            ]} />
          </Panel>
          <div className="mt-4"><Panel title="来源与可信度" code="SRC"><Provenance p={x} /></Panel></div>
        </aside>
      </div>
    </div>
  );
}