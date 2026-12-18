import { assetPath } from '@/lib/assets';
import EntityChange from '@/components/EntityChange';
import type { Metadata } from 'next';
import { bonds, clip, plain, seasonName } from '@/lib/pageMeta';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import { ConversionNote, hasConversionNote } from '@/components/ConversionNote';
import DetailTabs from '@/components/DetailTabs';
import { MechList, asMechFile, mechFor } from '@/components/MechanicsBlock';
import { BondChip, EntityLink } from '@/components/BondChip';
import { Provenance } from '@/components/Sources';
import { DevData, GameText, KV, Missing, PageHead, Panel, ProfBadge, Rarity, Section, Tag, TierBadge } from '@/components/ui';
import { Thumb } from '@/components/Thumb';
import type { Operator, TraitComponent } from '@/lib/schema';
import { CAP_SCOPE_LABEL, EVENT_LABEL, KIND_LABEL, SKILL_TRIGGER_LABEL, SP_TYPE_LABEL, TARGET_MODE_LABEL, TRIGGER_LABEL, fmtVal, href, tierLabel } from '@/lib/format';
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
  if (!o) return { title: '干员' };
  const { d, r } = getView(season);
  return {
    title: o.name + ' · 干员',
    description: clip(`${seasonName(d.season)}${o.isSpecial ? '特殊单位' : '干员'}${o.name}，${tierLabel(o.tier)} 阶${o.professionName ?? ''}，盟约${bonds(o.bondIds.map((id) => r.bond.get(id)?.name))}。${o.trait.base ? '特质：' + plain(o.trait.base) : ''}`),
  };
}

/** One card per parsed trait component; cards (not a wide table) so that 390px screens are not clipped. */
function CompCards({ season, cs, r, full }: { season: string; cs: TraitComponent[]; r: Relations; full?: string | null }) {
  if (!cs.length) return <Missing reason="该态特质未解析出组件" />;
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {cs.map((c, i) => {
        const bids = componentBondIds(c);
        const flags = [c.requiresActive && '需盟约已激活', c.temporary && '临时', c.perEvent && '每次事件触发', c.worksInDeck && '整备区生效'].filter(Boolean) as string[];
        return (
          <div key={i} className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm text-ink">{KIND_LABEL[c.kind] ?? c.kind}</span>
              {c.triggers.map((t) => <Tag key={t}>{TRIGGER_LABEL[t] ?? t}</Tag>)}
              {flags.map((f) => <Tag key={f} tone="yellow">{f}</Tag>)}
            </div>
            <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1">
              {c.event && <><dt className="text-muted">事件</dt><dd>{EVENT_LABEL[c.event] ?? <span className="num">{c.event}</span>}</dd></>}
              {(c.target || bids.length > 0) && <><dt className="text-muted">目标</dt><dd className="flex flex-wrap items-center gap-1">{c.target && <span>{TARGET_MODE_LABEL[c.target.mode] ?? c.target.mode}</span>}{bids.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : <span key={b} className="num">{b}</span>; })}</dd></>}
              {c.amount && <><dt className="text-muted">数量</dt><dd className="num">{c.amount.kind === 'fixed' ? '+' + fmtVal(c.amount.value) : '= ' + c.amount.by}{c.perLayers ? '（每 ' + c.perLayers + ' 层）' : ''}</dd></>}
              {c.cap && <><dt className="text-muted">上限</dt><dd className="num">{(CAP_SCOPE_LABEL[c.cap.scope] ?? c.cap.scope) + ' ' + c.cap.value}</dd></>}
              {/* the whole trait is already shown above the tabs: repeat only a fragment that differs from it */}
              {c.raw && c.raw.trim() !== (full ?? '').trim() && <><dt className="text-muted">原文</dt><dd className="text-muted"><GameText text={c.raw} /></dd></>}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

function SkillCard({ title, s }: { title: string; s: Operator['gameSkill']['base'] }) {
  return (
    <Panel title={title}>
      {s ? (
        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">{s.name ?? <Missing reason="技能名未收录" />}</span>{s.level !== undefined && <Tag>技能等级 {s.level}</Tag>}</div>
          <GameText text={s.description ?? null} className="text-muted" />
          <KV rows={[
            ['技力', <span key="sp" className="num">{s.spCost ?? '—'}{s.initSp !== null && s.initSp !== undefined ? '（初始 ' + s.initSp + '）' : ''}</span>],
            ['回复方式', s.spType == null ? '—' : SP_TYPE_LABEL[String(s.spType)] ?? <span key="t" className="num text-xs">{String(s.spType)}</span>],
            ['开启方式', s.skillType == null ? '—' : SKILL_TRIGGER_LABEL[s.skillType] ?? <span key="k" className="num text-xs">{s.skillType}</span>],
            ['持续', <span key="d" className="num">{s.duration !== null && s.duration !== undefined ? s.duration + ' 秒' : '—'}</span>],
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
      ['购买 / 售出', s.price ? <span key="p"><span className="num">{s.price.buy} / {s.price.sell}</span>{s.price.note && <span className="block text-[11px] text-muted">{s.price.note}</span>}</span> : <Missing key="p" reason="未收录" />],
      ['装备槽', <span key="q" className="num">{s.equipSlots ?? '—'}</span>],
      ...(s.upgradeFrom ? [['合成精锐', <span key="u" className="num">{s.upgradeFrom} 名同名干员</span>] as [string, React.ReactNode]] : []),
    ]} />
  );
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { d, r } = getView(season);
  const o = r.op.get(idFrom('op', s));
  if (!o) notFound();
  const unparsed = flaggedIds(season, 'trait-unparsed').has(o.id);
  const strats = (r.opStrategies.get(o.id) ?? []).map((id) => r.strat.get(id)).filter((x) => !!x);
  const equips = o.equipmentRefIds.map((id) => r.equip.get(id)).filter((x) => !!x);
  const hasComps = o.trait.components.base.length + o.trait.components.elite.length > 0;
  const mf = asMechFile(loadMechanics(season));
  const mech = mechFor(mf, o.id);
  const sk = (x: Operator['gameSkill']['base']) => (x ? [x.skillId, x.spType, x.skillType, x.durationType].map((v) => v ?? '—').join(' · ') : '—');

  const data = (
    <div>
      <Section title="特质拆解" code="01" note="从特质原文拆出触发时机、目标和层数，数值和游戏数据对过，以原文为准">
        {unparsed && <div className="mb-2 border border-warn/60 bg-warn/10 p-2 text-xs text-warn">校验提示：该干员特质含叠层描述，但未解析出叠层组件。以页首原文为准。</div>}
        {hasComps ? (
          <div className="space-y-3">
            <div><div className="mb-1 text-[11px] text-muted">普通态</div><CompCards season={season} cs={o.trait.components.base} r={r} full={o.trait.base} /></div>
            <div><div className="mb-1 text-[11px] text-muted">精锐态</div><CompCards season={season} cs={o.trait.components.elite} r={r} full={o.trait.elite ?? o.trait.base} /></div>
          </div>
        ) : <Missing reason="这名干员的特质还没拆解，看原文" />}
      </Section>

      <Section title="干员原本技能" code="02" note="默认带的技能，等级按这个阶级的养成状态；和卫戍协议特质、盟约效果互不影响">
        <div className="grid gap-3 md:grid-cols-2">
          <SkillCard title="普通态默认技能" s={o.gameSkill.base} />
          <SkillCard title="精锐态默认技能" s={o.gameSkill.elite} />
        </div>
        <div className="mt-3 text-sm"><span className="text-muted">默认模组 </span>{o.gameSkill.module ? <span>{o.gameSkill.module.name ?? <Missing reason="模组名未收录" />}</span> : <Missing reason="无默认模组" />}</div>
      </Section>

      <Section title="养成状态与价格" code="03" note="卫戍协议内固定的养成状态">
        <div className="grid gap-3 md:grid-cols-2">
          <Panel title="普通态"><StateCol s={o.states.base} /></Panel>
          <Panel title="精锐态"><StateCol s={o.states.elite} /></Panel>
        </div>
        {o.prototype && <p className="mt-2 text-xs text-muted">原型（玩家未持有时的补位）：{o.prototype}</p>}
      </Section>

      {strats.length + equips.length > 0 ? (
        <Section title="关联策略与装备" code="04" note="效果里点名该干员的策略，和特质提到的商店装备">
          {strats.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs text-dim">策略 <span className="num">{strats.length}</span></div>
              <div className="flex flex-wrap gap-2">{strats.map((x) => <EntityLink key={x.id} to={href.strat(season, x.id)} img={assetPath(season, 'strat', x.id)} sub={x.initiator ?? undefined}>{x.name}</EntityLink>)}</div>
            </div>
          )}
          {equips.length > 0 && (
            <div className={strats.length ? 'mt-4' : ''}>
              <div className="mb-1.5 text-xs text-dim">装备 <span className="num">{equips.length}</span></div>
              <div className="flex flex-wrap gap-2">{equips.map((e) => <EntityLink key={e.id} to={href.equip(season, e.id)} img={assetPath(season, 'equip', e.id)} sub={tierLabel(e.tier) + '阶'}>{e.name}</EntityLink>)}</div>
            </div>
          )}
        </Section>
      ) : (
        <p className="mt-10 text-sm text-dim" id="op-no-links">没有策略点名该干员，特质也不涉及商店装备。</p>
      )}

      {mech.length > 0 && (
        <Section title="相关机制条目" code="06" note="游戏数据里能查到的机制，都没实测过">
          <MechList items={mech} legend={mf?._meta?.statusLegend} />
        </Section>
      )}

      <Section title="来源与可信度" code="07">
        <Panel><div className="p-4"><Provenance p={o} /></div></Panel>
      </Section>

      <DevData rows={[
        ['op id', o.id],
        ['charId', o.charId],
        ['chessType', o.chessType],
        ['profession', o.profession ?? '—'],
        ['普通态技能 skillId · spType · skillType · durationType', sk(o.gameSkill.base)],
        ['精锐态技能 skillId · spType · skillType · durationType', sk(o.gameSkill.elite)],
        ['默认模组 id', o.gameSkill.module?.id ?? '—'],
        ['特质组件 kind / event（普通）', o.trait.components.base.map((c) => c.kind + (c.event ? '/' + c.event : '')).join(', ') || '—'],
        ['特质组件 kind / event（精锐）', o.trait.components.elite.map((c) => c.kind + (c.event ? '/' + c.event : '')).join(', ') || '—'],
      ]} />
    </div>
  );

  return (
    <div>
      <PageHead
        kicker="OPERATOR · 干员"
        title={<span className="flex items-center gap-3"><Thumb season={season} kind="op" id={o.id} size={56} className="cut-sm border border-line2" /><span>{o.name}{o.appellation && <span className="ml-3 text-base font-normal text-muted">{o.appellation}</span>}</span></span>}
        sub={<span className="flex flex-wrap items-center gap-2"><TierBadge tier={o.tier} /><Rarity r={o.rarity} /><ProfBadge prof={o.profession} name={o.professionName} />{o.trait.type && <Tag tone="accent">{o.trait.type}</Tag>}{o.isSpecial && <Tag tone="yellow" title="由策略或盟约生成的特殊单位，不在商店中出现">特殊单位</Tag>}{o.bondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : null; })}</span>}
        right={<Link href={'/' + season + '/graph/?focus=' + encodeURIComponent(o.id)} className="border border-line2 px-2 py-1 text-xs hover:border-accent hover:text-accent">在关系图中查看 →</Link>}
      />
      <EntityChange season={season} id={o.id} at={(s) => href.op(s, o.id)} />
      <div className="grid gap-3 md:grid-cols-2">
        <Panel title="卫戍协议特质 · 普通态"><GameText text={o.trait.base} className="text-sm" /></Panel>
        <Panel title="卫戍协议特质 · 精锐态">{o.trait.eliteSameAsBase ? <div className="text-sm"><GameText text={o.trait.elite ?? o.trait.base} /><div className="mt-1 text-[11px] text-dim">精锐特质与普通特质相同（解包确认）</div></div> : <GameText text={o.trait.elite} className="text-sm" />}</Panel>
      </div>
      <p className="mt-1 text-[11px] text-dim">特质仅在卫戍协议中生效，与干员原本技能相互独立。</p>
      <DetailTabs
        defaultTab="data"
        playNote="推算与玩家经验"
        dataNote="解包 / PRTS"
        play={<>
          <Section id="analysis" title="适合的体系和替代干员" code="P"><AnalysisSlot season={season} kind="operator" id={o.id} /></Section>
          {hasConversionNote(o, d) && <Section id="convert" title="带变形同构体多一个盟约" note="对应关系来自装备天赋原文；叠层是推断"><ConversionNote season={season} o={o} d={d} /></Section>}
        </>}
        data={data}
      />
    </div>
  );
}