import { assetPath } from '@/lib/assets';
import EntityChange from '@/components/EntityChange';
import type { Metadata } from 'next';
import { clip, plain, seasonName } from '@/lib/pageMeta';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import DetailTabs from '@/components/DetailTabs';
import { MechList, asMechFile, mechFor } from '@/components/MechanicsBlock';
import { BondChip, EntityLink } from '@/components/BondChip';
import { Provenance } from '@/components/Sources';
import { DevData, GameText, GuessBadge, KV, Missing, PageHead, Panel, RawKV, Section, Tag } from '@/components/ui';
import { Thumb } from '@/components/Thumb';
import { BAND_TYPE_LABEL, SKILL_TYPE_LABEL, availText, href, tierLabel } from '@/lib/format';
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
  if (!x) return { title: '策略' };
  return { title: x.name + ' · 策略', description: clip(`${seasonName(getView(season).d.season)}策略“${x.name}”${x.initiator ? '，发起人' + x.initiator : ''}${x.initialHp != null ? `，初始生命 ${x.initialHp}` : ''}。${plain(x.effect)}`) };
}

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { d, r } = getView(season);
  const x = r.strat.get(idFrom('strat', s));
  if (!x) notFound();
  const modeName = new Map(d.modes.map((m) => [m.id, m]));
  const bonds = [...new Set(x.relatedBondIds)];
  const av = x.skill ? availText(x.skill.availType, x.skill.availCount) : null;
  const mf = asMechFile(loadMechanics(season));
  const mech = mechFor(mf, x.id);

  const data = (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div>
        {bonds.length + x.operatorRefIds.length + x.equipmentRefIds.length > 0 ? (
          <Section title="关联" code="01" note="策略数据或效果文本里提到的盟约、干员和装备">
            {bonds.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs text-dim">盟约 <span className="num">{bonds.length}</span></div>
                <div className="flex flex-wrap gap-2">
                  {bonds.map((b) => { const bb = r.bond.get(b); return bb ? <span key={b} className="inline-flex items-center gap-1"><BondChip season={season} id={b} name={bb.name} kind={bb.kind} /><span className="text-[11px] text-dim">{x.declaredBondIds.includes(b) ? '策略数据' : '效果文本提到'}</span></span> : null; })}
                </div>
              </div>
            )}
            {x.operatorRefIds.length + x.equipmentRefIds.length > 0 && (
              <div className={bonds.length ? 'mt-4' : ''}>
                <div className="mb-1.5 text-xs text-dim">点名的干员 / 装备</div>
                <div className="flex flex-wrap gap-2">
                  {x.operatorRefIds.map((id) => { const o = r.op.get(id); return o ? <EntityLink key={id} to={href.op(season, id)} img={assetPath(season, 'op', id)} sub={tierLabel(o.tier) + '阶'}>{o.name}</EntityLink> : null; })}
                  {x.equipmentRefIds.map((id) => { const e = r.equip.get(id); return e ? <EntityLink key={id} to={href.equip(season, id)} img={assetPath(season, 'equip', id)} sub="装备">{e.name}</EntityLink> : null; })}
                </div>
              </div>
            )}
          </Section>
        ) : (
          <p className="mt-10 text-sm text-dim" id="strat-no-links">效果没有关联具体的盟约、干员或装备。</p>
        )}

        <Section title="禁用模式" code="03">
          {x.inactiveModeIds.length ? (
            <div className="flex flex-wrap gap-1">{x.inactiveModeIds.map((m) => { const mm = modeName.get(m); return <Tag key={m} tone="warn">{mm ? mm.name + (mm.code ? ' · ' + mm.code : '') : m}</Tag>; })}</div>
          ) : <span className="text-sm text-muted">所有已收录的模式都能用</span>}
          <p className="mt-2 text-[11px] text-dim">只按游戏数据。修订期会禁哪些策略，官方还没公布。</p>
        </Section>

        {mech.length > 0 && (
          <Section title="相关机制条目" code="04" note="游戏数据里能查到的机制，都没实测过">
            <MechList items={mech} legend={mf?._meta?.statusLegend} />
          </Section>
        )}
      </div>
      <aside className="lg:pt-8">
        <Panel title="来源与可信度" code="SRC"><Provenance p={x} /></Panel>
      </aside>
      <div className="lg:col-span-2">
        <DevData rows={[
          ['strategy id', x.id],
          ['bandType', x.bandType ?? '—'],
          ['skill.type', x.skill?.type ?? '—'],
          ['availType · availCount', x.skill ? (x.skill.availType ?? '—') + ' · ' + x.skill.availCount : '—'],
          ['targetType / targetFilter', x.skill?.targetType ? x.skill.targetType + (x.skill.targetFilter ? ' / ' + x.skill.targetFilter : '') : '—'],
          ['inactiveModeIdList', x.inactiveModeIds.join(', ') || '—'],
          ['relateBondList', x.declaredBondIds.join(', ') || '—'],
        ]}>
          {Object.entries(x.params).map(([k, arr]) => (
            <div key={k}>
              <div className="num mb-1 text-muted">{k}（{arr.length}）</div>
              {arr.map((bb, i) => <RawKV key={i} obj={bb} />)}
            </div>
          ))}
        </DevData>
      </div>
    </div>
  );

  return (
    <div>
      <PageHead
        kicker="STRATEGY · 策略"
        title={<span className="flex items-center gap-3"><Thumb season={season} kind="strat" id={x.id} size={56} className="cut-sm border border-line2" /><span>{x.name}<span className="ml-3 text-base font-normal text-muted">{x.initiator}</span></span></span>}
        sub={<span className="flex flex-wrap gap-2">{x.bandType && <Tag tone="accent">{BAND_TYPE_LABEL[x.bandType] ?? x.bandType}</Tag>}{x.skill && <Tag>{SKILL_TYPE_LABEL[x.skill.type] ?? x.skill.type}</Tag>}{x.inactiveModeIds.length > 0 && <Tag tone="warn">部分模式禁用</Tag>}</span>}
      />
      <EntityChange season={season} id={x.id} at={(s) => href.strat(s, x.id)} />
      <div className="grid gap-3 lg:grid-cols-[1fr_20rem] lg:items-start">
        <Panel title="效果" code="EFF"><GameText text={x.effect} className="text-sm" /></Panel>
        <Panel title="基本信息" code="INFO">
          <KV rows={[
            ['发起人', x.initiator ?? <Missing key="i" />],
            ['初始生命', x.initialHp !== null ? <span key="h" className="num font-medium">{x.initialHp}</span> : <Missing key="h" />],
            ['主动/被动', x.skill ? (SKILL_TYPE_LABEL[x.skill.type] ?? x.skill.type) : <Missing key="s" reason="该赛季未收录技能信息" />],
            ['消耗', x.skill ? <span key="c" className="num">{x.skill.cost}</span> : <Missing key="c" reason="未收录" />],
            ['可用次数', av ? <span key="a">{av.text}{av.guess && <GuessBadge />}</span> : <Missing key="a" reason="未收录" />],
            ['解锁条件', x.unlock ?? <span key="u" className="text-muted" title="游戏数据里没写解锁条件">无</span>],
          ]} />
        </Panel>
      </div>
      <DetailTabs
        defaultTab="data"
        playNote="推算与玩家经验"
        dataNote="解包 / PRTS"
        play={<Section id="analysis" title="选了这个策略之后怎么玩" code="P"><AnalysisSlot season={season} kind="strategy" id={x.id} /></Section>}
        data={data}
      />
    </div>
  );
}