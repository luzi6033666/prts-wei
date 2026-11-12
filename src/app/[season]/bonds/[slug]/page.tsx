import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import { BondBlock, BondChip, EntityLink } from '@/components/BondChip';
import MechanicsBlock from '@/components/MechanicsBlock';
import { Provenance } from '@/components/Sources';
import { GameText, GuessBadge, KV, Missing, PageHead, Panel, ProfBadge, Rarity, Section, TableWrap, Tag, TierBadge } from '@/components/ui';
import { BAND_TYPE_LABEL, CONDITION_LABEL, fmtVal, href, tierLabel } from '@/lib/format';
import { componentBondIds, idFrom, slug } from '@/lib/relations';
import { getView, loadMechanics, seasonIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.bonds.map((b) => ({ season, slug: slug(b.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  return { title: b ? '【' + b.name + '】盟约' : '盟约' };
}

const MS_TYPE: Record<string, string> = { people: '人数阶段', every_layers: '每 N 层', reach_layers: '达到 N 层' };

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { d, r } = getView(season);
  const b = r.bond.get(idFrom('bond', s));
  if (!b) notFound();
  const members = (r.bondMembers.get(b.id) ?? []).map((id) => r.op.get(id)).filter((o) => !!o).sort((a, c) => a.tier - c.tier || a.name.localeCompare(c.name, 'zh'));
  const stackers = (r.bondStackers.get(b.id) ?? []).map((id) => r.op.get(id)).filter((o) => !!o).sort((a, c) => a.tier - c.tier);
  const overlap = [...(r.bondOverlap.get(b.id) ?? new Map<string, string[]>()).entries()].sort((a, c) => c[1].length - a[1].length);
  const strats = (r.bondStrategies.get(b.id) ?? []).map((id) => r.strat.get(id)).filter((x) => !!x);
  const equips = (r.bondEquipment.get(b.id) ?? []).map((id) => r.equip.get(id)).filter((x) => !!x).sort((a, c) => a.tier - c.tier);
  const cond = b.activation.condition ?? null;
  const modesUsing = d.modes.filter((m) => m.activeBondIds.includes(b.id));
  const mechanics = loadMechanics(season);

  return (
    <div>
      <PageHead
        kicker={'BOND // ' + b.id}
        title={<span className="flex items-center gap-3"><BondBlock id={b.id} name={b.name} kind={b.kind} size={44} />【{b.name}】</span>}
        sub={<span className="flex flex-wrap gap-2"><Tag tone="accent">{b.kind === 'core' ? '核心盟约' : '附加盟约'}</Tag><Tag>{b.activation.count} 人激活</Tag><Tag>成员 {b.memberIds.length}</Tag><Tag>出现在 {modesUsing.length}/{d.modes.length} 个模式</Tag></span>}
        right={<Link href={'/' + season + '/graph/?focus=' + encodeURIComponent(b.id)} className="border border-line2 px-2 py-1 text-xs hover:border-accent hover:text-accent">在关系图中查看 →</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div>
          <Section title="效果" code="01" note="PRTS 带公式文本为主；游戏原文为“受层数影响”的抽象描述">
            <Panel>
              <div className="space-y-4 p-4">
                <div>
                  <div className="mb-1 text-[11px] text-muted">PRTS 公式文本（数值与解包 blackboard 对应）</div>
                  <GameText text={b.effect.text} className="text-sm" />
                </div>
                <div className="border-t border-line pt-3">
                  <div className="mb-1 text-[11px] text-muted">游戏原文（解包）</div>
                  <GameText text={b.effect.textGame} className="text-sm text-muted" />
                </div>
              </div>
            </Panel>
          </Section>

          <Section title="数值参数" code="02" note={b.effect.effectId ? '效果 ID ' + b.effect.effectId : undefined}>
            {b.effect.params.length ? (
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>基础值字段</th><th className="text-right">基础值</th><th>每层字段</th><th className="text-right">每层增量</th><th className="text-right">上限</th></tr></thead>
                  <tbody>
                    {b.effect.params.map((p, i) => (
                      <tr key={i}>
                        <td className="num text-xs text-muted">{p.baseKey ?? '—'}</td>
                        <td className="num text-right">{fmtVal(p.base)}</td>
                        <td className="num text-xs text-muted">{p.perStackKey ?? '—'}</td>
                        <td className="num text-right">{fmtVal(p.perStack)}</td>
                        <td className="num text-right">{p.max === null ? <Missing reason="表内未写明" /> : fmtVal(p.max)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            ) : <Missing reason="无基础值/每层参数" />}
            <div className="mt-2 text-xs">
              {b.effect.formulaCheck
                ? b.effect.formulaCheck.matched === b.effect.formulaCheck.formulas
                  ? <span className="text-conf-a">✓ 公式已与游戏数值核对（{b.effect.formulaCheck.matched}/{b.effect.formulaCheck.formulas} 条公式一致）</span>
                  : <span className="text-warn">公式核对：{b.effect.formulaCheck.matched}/{b.effect.formulaCheck.formulas} 一致，存在未对上的公式</span>
                : <Missing reason="未进行公式核对" />}
            </div>
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer text-muted hover:text-ink">解包 blackboard 原值（{Object.keys(b.effect.blackboard).length} 项）</summary>
              <TableWrap>
                <table className="tbl">
                  <tbody>{Object.entries(b.effect.blackboard).map(([k, v]) => <tr key={k}><td className="num text-muted">{k}</td><td className="num">{fmtVal(v)}</td></tr>)}</tbody>
                </table>
              </TableWrap>
            </details>
          </Section>

          <Section title="层数里程碑" code="03" note="从效果文本结构化提取">
            {b.effect.milestones.length ? (
              <div className="flex flex-wrap gap-2">
                {b.effect.milestones.map((m, i) => (
                  <div key={i} className="border border-accent2/40 bg-panel px-3 py-2 text-sm">
                    <div className="text-[11px] text-muted">{MS_TYPE[m.type] ?? m.type}</div>
                    <div><span className="num text-accent2">{m.value}</span> <span className="text-xs text-muted">{m.label}</span></div>
                  </div>
                ))}
              </div>
            ) : <Missing reason="效果文本中无里程碑节点" />}
          </Section>

          <Section title={'成员干员（' + members.length + '）'} code="04" note="按卫戍阶级排序">
            {members.length ? (
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>干员</th><th>阶级</th><th>星级</th><th>职业</th><th>特质类型</th><th>其它盟约</th></tr></thead>
                  <tbody>
                    {members.map((o) => (
                      <tr key={o.id}>
                        <td className="whitespace-nowrap"><Link href={href.op(season, o.id)} className="hover:text-accent">{o.name}</Link>{o.isSpecial && <Tag tone="yellow" title="由策略或盟约生成的特殊单位">特殊</Tag>}</td>
                        <td><TierBadge tier={o.tier} /></td>
                        <td><Rarity r={o.rarity} /></td>
                        <td><ProfBadge prof={o.profession} name={o.professionName} /></td>
                        <td className="whitespace-nowrap text-xs text-muted">{o.trait.type ?? '—'}</td>
                        <td><div className="flex flex-wrap gap-1">{o.bondIds.filter((x) => x !== b.id).map((x) => { const ob = r.bond.get(x); return ob ? <BondChip key={x} season={season} id={x} name={ob.name} kind={ob.kind} /> : null; })}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            ) : <Missing reason={cond === 'BOARD_ALL_CHESS' ? '该盟约无固定成员名单' : '无成员'} />}
          </Section>

          <Section title={'叠层干员（' + stackers.length + '）'} code="05" note="特质组件中明确点名为该盟约增加层数的干员（含非成员）">
            {stackers.length ? (
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>干员</th><th>阶级</th><th>是否成员</th><th>相关特质原文（普通 / 精锐）</th></tr></thead>
                  <tbody>
                    {stackers.map((o) => {
                      const pick = (cs: typeof o.trait.components.base) => cs.filter((c) => (c.kind === 'add_layers' || c.kind === 'convert_temp_layers') && componentBondIds(c).includes(b.id)).map((c) => c.raw);
                      const base = pick(o.trait.components.base);
                      const elite = pick(o.trait.components.elite);
                      return (
                        <tr key={o.id}>
                          <td className="whitespace-nowrap"><Link href={href.op(season, o.id)} className="hover:text-accent">{o.name}</Link></td>
                          <td><TierBadge tier={o.tier} /></td>
                          <td className="text-xs">{o.bondIds.includes(b.id) ? '成员' : <span className="text-accent2">外部</span>}</td>
                          <td className="text-xs">
                            {base.map((t, i) => <div key={'b' + i}><span className="text-dim">普通 </span><GameText text={t} /></div>)}
                            {elite.map((t, i) => <div key={'e' + i}><span className="text-dim">精锐 </span><GameText text={t} /></div>)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableWrap>
            ) : <Missing reason="没有特质点名为该盟约叠层的干员（不含“自身所属盟约”类泛指叠层）" />}
          </Section>

          <Section title="与其他盟约的干员重合" code="06" note="同时属于两个盟约的干员">
            {overlap.length ? (
              <div className="grid gap-2 md:grid-cols-2">
                {overlap.map(([ob, ops]) => {
                  const o2 = r.bond.get(ob);
                  if (!o2) return null;
                  return (
                    <div key={ob} className="border border-line bg-panel p-2 text-xs">
                      <div className="mb-1 flex items-center justify-between"><BondChip season={season} id={ob} name={o2.name} kind={o2.kind} /><span className="num text-muted">共享 {ops.length}</span></div>
                      <div className="flex flex-wrap gap-1">{ops.map((id) => { const o = r.op.get(id); return o ? <EntityLink key={id} to={href.op(season, id)} sub={tierLabel(o.tier)}>{o.name}</EntityLink> : null; })}</div>
                    </div>
                  );
                })}
              </div>
            ) : <Missing reason="无重合" />}
          </Section>

          <Section title={'关联策略（' + strats.length + '）'} code="07">
            {strats.length ? (
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>策略</th><th>类型</th><th>关联依据</th><th>效果</th></tr></thead>
                  <tbody>
                    {strats.map((x) => (
                      <tr key={x.id}>
                        <td className="whitespace-nowrap"><Link href={href.strat(season, x.id)} className="hover:text-accent">{x.name}</Link></td>
                        <td className="whitespace-nowrap text-xs text-muted">{x.bandType ? BAND_TYPE_LABEL[x.bandType] ?? x.bandType : '—'}</td>
                        <td className="whitespace-nowrap text-xs">{x.declaredBondIds.includes(b.id) ? <Tag tone="accent" title="解包 relateBondList">解包声明</Tag> : <Tag title="策略效果文本中点名该盟约">文本点名</Tag>}</td>
                        <td className="text-xs text-muted"><GameText text={x.effect} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            ) : <Missing reason="无关联策略" />}
          </Section>

          <Section title={'关联装备（' + equips.length + '）'} code="08">
            {equips.length ? (
              <div className="flex flex-wrap gap-2">
                {equips.map((e) => (
                  <EntityLink key={e.id} to={href.equip(season, e.id)} sub={tierLabel(e.tier) + '阶' + (e.themeBondId === b.id ? ' · 主题' : ' · 文本引用')}>{e.name}</EntityLink>
                ))}
              </div>
            ) : <Missing reason="无关联装备" />}
            {equips.some((e) => e.themeBondId === b.id) && <p className="mt-2 text-[11px] text-dim">“主题”来自解包字段 giveBondId，语义为推测：装备的盟约归属<GuessBadge /></p>}
          </Section>

          <Section title="机制语义" code="09" note="加算/乘算、层数上限、结算顺序等；来自机制研究层">
            <MechanicsBlock data={mechanics} bondId={b.id} />
          </Section>

          <Section id="analysis" title="体系分析" code="10">
            <AnalysisSlot season={season} kind="bond" id={b.id} />
          </Section>
        </div>

        <aside className="lg:pt-8">
          <Panel title="激活条件" code="ACT">
            <KV rows={[
              ['激活人数', <span key="c" className="num text-lg text-accent">{b.activation.count}</span>],
              ['阶段人数', b.activation.phaseCounts.length ? <span key="p" className="num">{b.activation.phaseCounts.join(' / ')}<span className="ml-1 text-[11px] text-dim">（bondPhaseCountList 原值）</span></span> : <Missing key="p" reason="表内为空" />],
              ['判定范围', cond ? <span key="d"><span className="num text-xs text-muted">{cond}</span><br />{CONDITION_LABEL[cond] ?? '含义未知'}<GuessBadge title="activeCondition 的含义由字段名与效果文本对照推测，未经实测" /></span> : <Missing key="d" reason="未收录" />],
              ['激活类型', b.activation.activeType ? <span key="t" className="num text-xs">{b.activation.activeType}</span> : <Missing key="t" />],
              ['整备区计入', b.activation.activeInDeck === null || b.activation.activeInDeck === undefined ? <Missing key="i" /> : <span key="i">{b.activation.activeInDeck ? '是' : '否'}<span className="ml-1 text-[11px] text-dim">（activeInDeck）</span></span>],
              ['不可叠层', b.activation.noStack === null || b.activation.noStack === undefined ? <Missing key="n" /> : <span key="n">{b.activation.noStack ? '是' : '否'}<span className="ml-1 text-[11px] text-dim">（noStack）</span></span>],
            ]} />
          </Panel>
          <div className="mt-4">
            <Panel title="来源与可信度" code="SRC"><Provenance p={b} /></Panel>
          </div>
          {modesUsing.length > 0 && (
            <div className="mt-4">
              <Panel title="启用该盟约的模式" code="MODE">
                <div className="flex flex-wrap gap-1">{modesUsing.map((m) => <Tag key={m.id}>{m.name}</Tag>)}</div>
              </Panel>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}