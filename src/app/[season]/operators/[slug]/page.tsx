import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import { MechList, asMechFile, mechFor } from '@/components/MechanicsBlock';
import { BondChip, EntityLink } from '@/components/BondChip';
import { Provenance } from '@/components/Sources';
import { GameText, KV, Missing, PageHead, Panel, ProfBadge, Rarity, Section, TableWrap, Tag, TierBadge } from '@/components/ui';
import type { Operator, TraitComponent } from '@/lib/schema';
import { CAP_SCOPE_LABEL, EVENT_LABEL, KIND_LABEL, TARGET_MODE_LABEL, TRIGGER_LABEL, fmtVal, href, tierLabel } from '@/lib/format';
import { componentBondIds, idFrom, slug, type Relations } from '@/lib/relations';
import { flaggedIds, getView, seasonIds, loadMechanics } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.operators.map((o) => ({ season, slug: slug(o.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const o = getView(season).r.op.get(idFrom('op', s));
  return { title: o ? o.name + ' · 干员' : '干员' };
}

const yesNo = (v: boolean | undefined) => (v === undefined ? <span className="text-dim">—</span> : v ? <span className="text-accent">是</span> : <span className="text-dim">否</span>);

function CompTable({ season, cs, r }: { season: string; cs: TraitComponent[]; r: Relations }) {
  if (!cs.length) return <Missing reason="该态特质未解析出组件" />;
  return (
    <TableWrap>
      <table className="tbl min-w-[900px]">
        <thead><tr><th>效果类型</th><th>触发时机</th><th>事件</th><th>目标</th><th>数量</th><th>上限</th><th>需已激活</th><th>临时</th><th>每次事件</th><th>整备区生效</th><th>原文片段</th></tr></thead>
        <tbody>
          {cs.map((c, i) => {
            const bids = componentBondIds(c);
            return (
              <tr key={i}>
                <td className="whitespace-nowrap">{KIND_LABEL[c.kind] ?? c.kind}<div className="num text-[10px] text-dim">{c.kind}</div></td>
                <td className="whitespace-nowrap text-xs">{c.triggers.length ? c.triggers.map((t) => TRIGGER_LABEL[t] ?? t).join(' / ') : '—'}</td>
                <td className="whitespace-nowrap text-xs">{c.event ? <>{EVENT_LABEL[c.event] ?? ''}<div className="num text-[10px] text-dim">{c.event}</div></> : '—'}</td>
                <td className="text-xs">
                  {c.target && <div className="text-muted">{TARGET_MODE_LABEL[c.target.mode] ?? c.target.mode}</div>}
                  <div className="flex flex-wrap gap-1">{bids.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : <span key={b} className="num">{b}</span>; })}</div>
                  {!c.target && !bids.length && <span className="text-dim">—</span>}
                </td>
                <td className="num whitespace-nowrap">{c.amount ? c.amount.kind === 'fixed' ? '+' + fmtVal(c.amount.value) : <span className="text-xs">= {c.amount.by}</span> : '—'}{c.perLayers ? <div className="text-[10px] text-dim">每 {c.perLayers} 层</div> : null}</td>
                <td className="num whitespace-nowrap text-xs">{c.cap ? (CAP_SCOPE_LABEL[c.cap.scope] ?? c.cap.scope) + ' ' + c.cap.value : '—'}</td>
                <td>{yesNo(c.requiresActive)}</td>
                <td>{yesNo(c.temporary)}</td>
                <td>{yesNo(c.perEvent)}</td>
                <td>{yesNo(c.worksInDeck)}</td>
                <td className="min-w-[14rem] text-xs text-muted"><GameText text={c.raw} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableWrap>
  );
}

function SkillCard({ title, s }: { title: string; s: Operator['gameSkill']['base'] }) {
  return (
    <Panel title={title}>
      {s ? (
        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">{s.name ?? <Missing reason="技能名未收录" />}</span>{s.level !== undefined && <Tag>技能等级 {s.level}</Tag>}<span className="num text-[11px] text-dim">{s.skillId}</span></div>
          <GameText text={s.description ?? null} className="text-muted" />
          <KV rows={[
            ['技力', <span key="sp" className="num">{s.spCost ?? '—'}{s.initSp !== null && s.initSp !== undefined ? '（初始 ' + s.initSp + '）' : ''}</span>],
            ['回复方式', <span key="t" className="num text-xs">{s.spType ?? '—'}</span>],
            ['触发', <span key="k" className="num text-xs">{s.skillType ?? '—'}</span>],
            ['持续', <span key="d" className="num text-xs">{s.duration !== null && s.duration !== undefined ? s.duration + ' 秒' : '—'}{s.durationType ? ' · ' + s.durationType : ''}</span>],
            ['充能次数', <span key="c" className="num">{s.maxChargeTime ?? '—'}</span>],
          ]} />
        </div>
      ) : <Missing reason="未收录" />}
    </Panel>
  );
}

function StateCol({ s }: { s: Operator['states']['base'] }) {
  return (
    <KV rows={[
      ['精英化', <span key="e" className="num">{s.elite ?? '—'}</span>],
      ['等级', <span key="l" className="num">{s.level ?? '—'}</span>],
      ['技能等级', <span key="s" className="num">{s.skillLevel ?? '—'}</span>],
      ['模组等级', <span key="m" className="num">{s.moduleLevel ?? '—'}</span>],
      ['购买 / 售出', s.price ? <span key="p" className="num">{s.price.buy} / {s.price.sell}</span> : <Missing key="p" reason="未收录" />],
      ['装备槽', <span key="q" className="num">{s.equipSlots ?? '—'}</span>],
      ...(s.upgradeFrom ? [['合成精锐', <span key="u" className="num">{s.upgradeFrom} 名同名干员</span>] as [string, React.ReactNode]] : []),
    ]} />
  );
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { r } = getView(season);
  const o = r.op.get(idFrom('op', s));
  if (!o) notFound();
  const unparsed = flaggedIds(season, 'trait-unparsed').has(o.id);
  const strats = (r.opStrategies.get(o.id) ?? []).map((id) => r.strat.get(id)).filter((x) => !!x);
  const equips = o.equipmentRefIds.map((id) => r.equip.get(id)).filter((x) => !!x);
  const hasComps = o.trait.components.base.length + o.trait.components.elite.length > 0;

  return (
    <div>
      <PageHead
        kicker={'OPERATOR // ' + o.charId}
        title={<span>{o.name}{o.appellation && <span className="ml-3 text-base font-normal text-muted">{o.appellation}</span>}</span>}
        sub={<span className="flex flex-wrap items-center gap-2"><TierBadge tier={o.tier} /><Rarity r={o.rarity} /><ProfBadge prof={o.profession} name={o.professionName} />{o.trait.type && <Tag tone="accent">{o.trait.type}</Tag>}{o.isSpecial && <Tag tone="yellow" title="由策略或盟约生成的特殊单位，不在商店中出现">特殊单位</Tag>}<Tag>{o.chessType}</Tag></span>}
        right={<Link href={'/' + season + '/graph/?focus=' + encodeURIComponent(o.id)} className="border border-line2 px-2 py-1 text-xs hover:border-accent hover:text-accent">在关系图中查看 →</Link>}
      />

      <Section title="卫戍协议专属特质" code="01" note="仅在卫戍协议中生效；与干员原本技能相互独立">
        <div className="grid gap-3 md:grid-cols-2">
          <Panel title="普通态"><GameText text={o.trait.base} className="text-sm" /></Panel>
          <Panel title="精锐态">{o.trait.eliteSameAsBase ? <div className="text-sm"><GameText text={o.trait.elite ?? o.trait.base} /><div className="mt-1 text-[11px] text-dim">精锐特质与普通特质相同（解包确认）</div></div> : <GameText text={o.trait.elite} className="text-sm" />}</Panel>
        </div>
        <div className="mt-4">
          <div className="mb-2 text-xs text-muted">结构化组件：由特质文本解析，已与游戏 blackboard 数值核对。</div>
          {unparsed && <div className="mb-2 border border-warn/60 bg-warn/10 p-2 text-xs text-warn">校验提示：该干员特质含叠层描述，但未解析出叠层组件。以上方原文为准。</div>}
          {hasComps ? (
            <div className="space-y-3">
              <div><div className="mb-1 text-[11px] text-muted">普通态组件</div><CompTable season={season} cs={o.trait.components.base} r={r} /></div>
              <div><div className="mb-1 text-[11px] text-muted">精锐态组件</div><CompTable season={season} cs={o.trait.components.elite} r={r} /></div>
            </div>
          ) : <Missing reason="该赛季此干员特质未结构化解析，请以原文为准" />}
        </div>
      </Section>

      <Section title="所属盟约" code="02">
        <div className="flex flex-wrap gap-2">{o.bondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} extra={bb.kind === 'core' ? '核心' : '附加'} /> : <span key={b} className="num">{b}</span>; })}</div>
      </Section>

      <Section title="干员原本技能" code="03" note={o.gameSkill.note}>
        <div className="grid gap-3 md:grid-cols-2">
          <SkillCard title="普通态默认技能" s={o.gameSkill.base} />
          <SkillCard title="精锐态默认技能" s={o.gameSkill.elite} />
        </div>
        <div className="mt-3 text-sm"><span className="text-muted">默认模组 </span>{o.gameSkill.module ? <><span>{o.gameSkill.module.name ?? <Missing reason="模组名未收录" />}</span> <span className="num text-[11px] text-dim">{o.gameSkill.module.id}</span></> : <Missing reason="无默认模组" />}</div>
      </Section>

      <Section title="养成状态与价格" code="04" note="卫戍协议内固定的养成状态">
        <div className="grid gap-3 md:grid-cols-2">
          <Panel title="普通态"><StateCol s={o.states.base} /></Panel>
          <Panel title="精锐态"><StateCol s={o.states.elite} /></Panel>
        </div>
        {o.prototype && <p className="mt-2 text-xs text-muted">原型（玩家未持有时的补位）：{o.prototype}</p>}
      </Section>

      <Section title={'关联策略（' + strats.length + '）'} code="05" note="策略效果中点名该干员">
        {strats.length ? <div className="flex flex-wrap gap-2">{strats.map((x) => <EntityLink key={x.id} to={href.strat(season, x.id)} sub={x.initiator ?? undefined}>{x.name}</EntityLink>)}</div> : <Missing reason="没有策略点名该干员" />}
      </Section>

      <Section title={'特质涉及的装备（' + equips.length + '）'} code="06">
        {equips.length ? <div className="flex flex-wrap gap-2">{equips.map((e) => <EntityLink key={e.id} to={href.equip(season, e.id)} sub={tierLabel(e.tier) + '阶'}>{e.name}</EntityLink>)}</div> : <Missing reason="特质未涉及商店装备" />}
      </Section>

      {(() => { const mf = asMechFile(loadMechanics(season)); const items = mechFor(mf, o.id); return items.length ? (
        <Section title="相关机制条目" code="M" note="来自机制研究层；“客户端模板确认”仍为 B 级、未实测">
          <MechList items={items} legend={mf?._meta?.statusLegend} />
        </Section>
      ) : null; })()}

      <Section id="analysis" title="体系与替代分析" code="07">
        <AnalysisSlot season={season} kind="operator" id={o.id} />
      </Section>

      <Section title="来源与可信度" code="08">
        <Panel><div className="p-4"><Provenance p={o} /></div></Panel>
      </Section>
    </div>
  );
}