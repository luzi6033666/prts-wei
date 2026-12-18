import { assetPath } from '@/lib/assets';
import EntityChange from '@/components/EntityChange';
import { Thumb } from '@/components/Thumb';
import type { Metadata } from 'next';
import { clip, plain, seasonName } from '@/lib/pageMeta';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AnalysisSlot from '@/components/AnalysisSlot';
import DetailTabs from '@/components/DetailTabs';
import { BondBlock, BondChip, EntityLink } from '@/components/BondChip';
import MechanicsBlock from '@/components/MechanicsBlock';
import { Provenance } from '@/components/Sources';
import { DevData, RawKV, GameText, GuessBadge, KV, Missing, PageHead, Panel, ProfBadge, Rarity, Section, TableWrap, Tag, TierBadge } from '@/components/ui';
import { BAND_TYPE_LABEL, CONDITION_LABEL, fmtVal, href, paramFormula, tierLabel } from '@/lib/format';
import { idFrom, slug } from '@/lib/relations';
import { getView, loadMechanics, seasonIds } from '@/lib/view';
import { loadDerived } from '@/lib/derived';
import { CoreStacksMechanics } from '@/components/analysis/research';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => getView(season).d.bonds.map((b) => ({ season, slug: slug(b.id) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug: s } = await params;
  const b = getView(season).r.bond.get(idFrom('bond', s));
  if (!b) return { title: '盟约' };
  return {
    title: '【' + b.name + '】盟约',
    description: clip(`${seasonName(getView(season).d.season)}${b.kind === 'core' ? '核心' : '附加'}盟约【${b.name}】，${b.activation.count} 人激活，成员 ${b.memberIds.length} 名。${plain(b.effect.text ?? b.effect.textGame)}`),
  };
}

const MS_TYPE: Record<string, string> = { people: '人数阶段', every_layers: '每 N 层', reach_layers: '达到 N 层' };

export default async function Page({ params }: P) {
  const { season, slug: s } = await params;
  const { d, r } = getView(season);
  const b = r.bond.get(idFrom('bond', s));
  if (!b) notFound();
  const members = (r.bondMembers.get(b.id) ?? []).map((id) => r.op.get(id)).filter((o) => !!o).sort((a, c) => a.tier - c.tier || a.name.localeCompare(c.name, 'zh'));
  const overlap = [...(r.bondOverlap.get(b.id) ?? new Map<string, string[]>()).entries()].sort((a, c) => c[1].length - a[1].length);
  const strats = (r.bondStrategies.get(b.id) ?? []).map((id) => r.strat.get(id)).filter((x) => !!x);
  const equips = (r.bondEquipment.get(b.id) ?? []).map((id) => r.equip.get(id)).filter((x) => !!x).sort((a, c) => a.tier - c.tier);
  const cond = b.activation.condition ?? null;
  const modesUsing = d.modes.filter((m) => m.activeBondIds.includes(b.id));
  const mechanics = loadMechanics(season);
  const fc = b.effect.formulaCheck;

  const data = (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div>
        <Section title="游戏原文" code="01" note="游戏里的原文，只写“受层数影响”；带公式的版本在页首">
          <Panel><div className="p-4"><GameText text={b.effect.textGame} className="text-sm text-muted" /></div></Panel>
        </Section>

        <Section title="随层数变化的数值" code="02" note="基础值和每层加多少取自游戏数据，对应上面公式里的那一句">
          {b.effect.params.length ? (
            <ul className="space-y-2">
              {b.effect.params.map((p, i) => {
                const f = paramFormula(b.effect.text, p.base, p.perStack);
                return (
                  <li key={i} className="border border-line bg-panel p-3 text-sm">
                    {f ? (
                      <>
                        <div className="prose-game">{f.before}<b className="text-accent">{f.formula}</b>{f.after}</div>
                        <div className="num mt-1 text-xs text-muted">基础 {f.baseShown}{f.unit} · 每层 +{f.perShown}{f.unit} · 上限 {p.max === null ? '游戏数据没写' : f.scale === 1 ? fmtVal(p.max) + f.unit : fmtVal(p.max * f.scale) + f.unit + '（游戏数据原值 ' + fmtVal(p.max) + '，按与基础值相同的比例换算）'}</div>
                      </>
                    ) : (
                      <div className="text-xs text-muted">参数 {i + 1}：未能在公式文本中定位对应句子（含义未确定），原始键名与数值见下方开发者数据。</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : <Missing reason="无基础值/每层参数" />}
          <div className="mt-2 text-xs">
            {fc
              ? fc.matched === fc.formulas
                ? <span className="text-conf-a">✓ 公式文本已与游戏数值核对（{fc.matched}/{fc.formulas} 条一致）</span>
                : <span className="text-warn">公式核对：{fc.matched}/{fc.formulas} 一致，存在未对上的公式</span>
              : <Missing reason="未进行公式核对" />}
          </div>
        </Section>

        <Section title="层数里程碑" code="03" note="从效果原文里摘出来的">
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
              <table className="tbl tbl-stack tbl-stack-row">
                <thead><tr><th>干员</th><th>阶级</th><th>星级</th><th>职业</th><th>特质类型</th><th>其它盟约</th></tr></thead>
                <tbody>
                  {members.map((o) => (
                    <tr key={o.id}>
                      <td className="whitespace-nowrap"><a href={href.op(season, o.id)} className="inline-flex items-center gap-1 align-middle font-medium hover:text-accent"><Thumb season={season} kind="op" id={o.id} />{o.name}</a>{o.isSpecial && <Tag tone="yellow" title="由策略或盟约生成的特殊单位">特殊</Tag>}</td>
                      <td><TierBadge tier={o.tier} /></td>
                      <td><Rarity r={o.rarity} /></td>
                      <td><ProfBadge prof={o.profession} name={o.professionName} /></td>
                      <td data-label="特质" className="whitespace-nowrap text-xs text-muted">{o.trait.type ?? '—'}</td>
                      <td data-label="其它盟约"><div className="inline-flex flex-wrap gap-1 align-middle">{o.bondIds.filter((x) => x !== b.id).map((x) => { const ob = r.bond.get(x); return ob ? <BondChip key={x} season={season} id={x} name={ob.name} kind={ob.kind} small /> : null; })}{o.bondIds.length < 2 && <span className="text-dim">—</span>}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : <Missing reason={cond === 'BOARD_ALL_CHESS' ? '该盟约无固定成员名单' : '无成员'} />}
          <p className="mt-2 text-xs text-muted">为该盟约叠层的干员（含非成员、含“自身所属盟约”等位置类叠层）以攻略引擎为准，见 <a href="#analysis" className="lnk">「玩法」中的叠层干员排行</a>。</p>
        </Section>

        <Section title="与其他盟约的干员重合" code="05" note="同时属于两个盟约的干员">
          {overlap.length ? (
            <div className="grid gap-2 md:grid-cols-2">
              {overlap.map(([ob, ops]) => {
                const o2 = r.bond.get(ob);
                if (!o2) return null;
                return (
                  <div key={ob} className="border border-line bg-panel p-2 text-xs">
                    <div className="mb-1 flex items-center justify-between"><BondChip season={season} id={ob} name={o2.name} kind={o2.kind} /><span className="num text-muted">共享 {ops.length}</span></div>
                    <div className="flex flex-wrap gap-1">{ops.map((id) => { const o = r.op.get(id); return o ? <EntityLink key={id} to={href.op(season, id)} img={assetPath(season, 'op', id)} sub={tierLabel(o.tier)}>{o.name}</EntityLink> : null; })}</div>
                  </div>
                );
              })}
            </div>
          ) : <Missing reason="无重合" />}
        </Section>

        {b.kind === 'core' && loadDerived(season) && (
          <Section id="stack-mechanics" title="与附加盟约的叠层关系" code="05B" note="哪些干员把本盟约和小盟约连在一起">
            <CoreStacksMechanics season={season} id={b.id} />
          </Section>
        )}

        <Section title={'关联策略（' + strats.length + '）'} code="06">
          {strats.length ? (
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>策略</th><th>类型</th><th>关联依据</th><th>效果</th></tr></thead>
                <tbody>
                  {strats.map((x) => (
                    <tr key={x.id}>
                      <td className="whitespace-nowrap"><a href={href.strat(season, x.id)} className="inline-flex items-center gap-1 align-middle hover:text-accent"><Thumb season={season} kind="strat" id={x.id} />{x.name}</a></td>
                      <td className="whitespace-nowrap text-xs text-muted">{x.bandType ? BAND_TYPE_LABEL[x.bandType] ?? x.bandType : '—'}</td>
                      <td className="whitespace-nowrap text-xs">{x.declaredBondIds.includes(b.id) ? <Tag tone="accent" title="游戏数据（relateBondList）里标注了这个盟约">游戏数据</Tag> : <Tag title="策略效果文本中点名该盟约">文本点名</Tag>}</td>
                      <td className="text-xs text-muted"><GameText text={x.effect} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : <Missing reason="无关联策略" />}
        </Section>

        <Section title={'关联装备（' + equips.length + '）'} code="07">
          {equips.length ? (
            <div className="flex flex-wrap gap-2">
              {equips.map((e) => <EntityLink key={e.id} to={href.equip(season, e.id)} img={assetPath(season, 'equip', e.id)} sub={tierLabel(e.tier) + '阶' + (e.themeBondId === b.id ? ' · 主题' : ' · 文本引用')}>{e.name}</EntityLink>)}
            </div>
          ) : <Missing reason="无关联装备" />}
          {equips.some((e) => e.themeBondId === b.id) && <p className="mt-2 text-[11px] text-dim">装备的“主题盟约”是从游戏数据推测的<GuessBadge /></p>}
        </Section>

        <Section title="机制语义" code="08" note="加算还是乘算、层数上限、结算顺序等">
          <MechanicsBlock data={mechanics} bondId={b.id} />
        </Section>
      </div>

      <aside className="lg:pt-8">
        <Panel title="激活条件" code="ACT">
          <KV rows={[
            ['激活人数', <span key="c" className="num font-medium">{b.activation.count}</span>],
            ['阶段人数', b.activation.phaseCounts.length ? <span key="p" className="num">{b.activation.phaseCounts.join(' / ')}</span> : <Missing key="p" reason="游戏数据没写" />],
            ['判定范围', cond ? <span key="d">{CONDITION_LABEL[cond] ?? '含义未知'}<GuessBadge title="对照字段名和效果原文推测的，没实测过" /></span> : <Missing key="d" reason="未收录" />],
            ['整备区计入', b.activation.activeInDeck === null || b.activation.activeInDeck === undefined ? <Missing key="i" /> : <span key="i">{b.activation.activeInDeck ? '是' : '否'}</span>],
            ['不可叠层', b.activation.noStack === null || b.activation.noStack === undefined ? <Missing key="n" /> : <span key="n">{b.activation.noStack ? '是' : '否'}</span>],
          ]} />
        </Panel>
        <div className="mt-4"><Panel title="来源与可信度" code="SRC"><Provenance p={b} /></Panel></div>
        {modesUsing.length > 0 && (
          <div className="mt-4">
            <Panel title="启用该盟约的模式" code="MODE">
              <div className="flex flex-wrap gap-1">{modesUsing.map((m) => <Tag key={m.id}>{m.name}</Tag>)}</div>
            </Panel>
          </div>
        )}
      </aside>

      <div className="lg:col-span-2">
        <DevData rows={[
          ['bond id', b.id],
          ['effectId', b.effect.effectId ?? '—'],
          ['activeCondition', cond ?? '—'],
          ['activeType', b.activation.activeType ?? '—'],
          ['activeInDeck', String(b.activation.activeInDeck ?? '—')],
          ['noStack', String(b.activation.noStack ?? '—')],
          ['bondPhaseCountList', b.activation.phaseCounts.join(', ') || '—'],
        ]}>
          {b.effect.params.length > 0 && (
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
                      <td className="num text-right">{p.max === null ? '—' : fmtVal(p.max)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
          <div>
            <div className="mb-1 text-muted">blackboard 原值（{Object.keys(b.effect.blackboard).length} 项）</div>
            <RawKV obj={b.effect.blackboard} />
          </div>
        </DevData>
      </div>
    </div>
  );

  return (
    <div>
      <PageHead
        kicker="BOND · 盟约"
        title={<span className="flex items-center gap-3"><BondBlock id={b.id} name={b.name} kind={b.kind} size={44} />【{b.name}】</span>}
        sub={<span className="flex flex-wrap gap-2"><Tag tone="accent">{b.kind === 'core' ? '核心盟约' : '附加盟约'}</Tag><Tag>{b.activation.count} 人激活</Tag><Tag>成员 {b.memberIds.length}</Tag><Tag>出现在 {modesUsing.length}/{d.modes.length} 个模式</Tag></span>}
        right={<Link href={'/' + season + '/graph/?focus=' + encodeURIComponent(b.id)} className="border border-line2 px-2 py-1 text-xs hover:border-accent hover:text-accent">在关系图中查看 →</Link>}
      />
      <EntityChange season={season} id={b.id} at={(s) => href.bond(s, b.id)} />
      {b.effect.text ? (
        <Panel title="效果" code="EFF" right={<span className="text-[11px] text-dim">PRTS 公式文本，数值已与解包参数对应</span>}>
          <GameText text={b.effect.text} className="text-sm" />
        </Panel>
      ) : (
        <Panel title="效果" code="EFF" right={<span className="text-[11px] text-dim">游戏原文</span>}>
          <GameText text={b.effect.textGame} className="text-sm" />
          {b.effect.prtsStale && <p className="mt-2 text-xs text-muted">这个盟约在最近的更新里改过，PRTS 还没更新带公式的写法，先显示游戏原文。数值暂时对不上句子，原始数值在页面下方的“开发者数据”里。<a className="lnk" href={'/' + season + '/changes/#bonds'}>看改了什么 →</a></p>}
        </Panel>
      )}
      <DetailTabs
        defaultTab="data"
        playNote="推算与玩家经验"
        dataNote="解包 / PRTS"
        play={<Section id="analysis" title="选择这个盟约之后怎么玩" code="P"><AnalysisSlot season={season} kind="bond" id={b.id} /></Section>}
        data={data}
      />
    </div>
  );
}