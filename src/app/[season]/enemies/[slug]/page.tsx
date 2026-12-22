import { NoIcon } from '@/components/NoIcon';
import EntityChange from '@/components/EntityChange';
import type { Metadata } from 'next';
import { clip, plain, seasonName } from '@/lib/pageMeta';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { Provenance } from '@/components/Sources';
import { Thumb } from '@/components/Thumb';
import { DevData, GameText, KV, Missing, PageHead, Section, TableWrap, Tag } from '@/components/ui';
import { assetPath } from '@/lib/assets';
import { APPLY_WAY_LABEL, DAMAGE_LABEL, ENEMY_LEVEL_LABEL, MOTION_LABEL, STAT_LABEL, bossSlug, enemyHref, enemyIndex, enemySlug, fmtInt, modesText } from '@/lib/enemies';
import type { Boss, Enemy } from '@/lib/schema';
import { href } from '@/lib/format';
import { getView, seasonIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => {
    const { d } = getView(season);
    return [...(d.bosses ?? []).map((b) => ({ season, slug: bossSlug(b) })), ...(d.enemies ?? []).map((e) => ({ season, slug: enemySlug(e) }))];
  });
}
type P = { params: Promise<{ season: string; slug: string }> };
function find(season: string, s: string): { boss?: Boss; enemy?: Enemy } {
  const ix = enemyIndex(getView(season).d);
  const k = decodeURIComponent(s);
  return { boss: ix.boss.get(k), enemy: ix.enemy.get(k) };
}
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug } = await params;
  const { boss, enemy } = find(season, slug);
  const x = boss ?? enemy;
  if (!x) return { title: '敌人' };
  const name = x.name + (boss?.isHidingBoss ? '（隐秘核心）' : '');
  const level = boss ? '领袖' : enemy?.enemyLevel === 'ELITE' ? '精英敌人' : '敌人';
  const text = x.abilities.filter((a) => !a.title).map((a) => plain(a.text)).join('；');
  return {
    title: name + (boss ? ' · 领袖' : ' · 敌人'),
    description: clip(`${seasonName(getView(season).d.season)}${level}${name}${text ? '的能力：' + text : '。' + plain(x.description)}`),
  };
}

function Abilities({ list }: { list: { text: string; title: boolean }[] }) {
  if (!list.length) return <Missing reason="图鉴无能力说明" />;
  return (
    <ul className="space-y-1.5 text-sm">
      {list.map((a, i) => a.title
        ? <li key={i} className="pt-2 font-semibold text-accent2">{a.text}</li>
        : <li key={i} className="border-l-2 border-line2 pl-2"><GameText text={a.text} /></li>)}
    </ul>
  );
}

function Stats({ s, note, hideHp = false }: { s: NonNullable<Boss['stats'] | Enemy['stats']>; note: string; hideHp?: boolean }) {
  const keys = Object.keys(STAT_LABEL).filter((k) => k in s.attrs && !(hideHp && k === 'maxHp'));
  return (
    <div>
      <KV rows={[
        ...keys.map((k) => [STAT_LABEL[k], <span key={k} className="num">{fmtInt(s.attrs[k])}</span>] as [string, ReactNode]),
        ['攻击方式', s.applyWay ? APPLY_WAY_LABEL[s.applyWay] ?? s.applyWay : '—'],
        ['移动方式', s.motion ? MOTION_LABEL[s.motion] ?? s.motion : '—'],
        ['攻击范围半径', s.rangeRadius ?? '—'],
        ['进点扣除生命', s.lifePointReduce ?? '—'],
        ['免疫', s.immune.length ? s.immune.join('、') : '—'],
      ]} />
      <p className="mt-2 text-xs text-dim">{note}</p>
    </div>
  );
}

export default async function Page({ params }: P) {
  const { season, slug } = await params;
  const { d } = getView(season);
  const { boss, enemy } = find(season, slug);
  if (!boss && !enemy) notFound();
  const modeName = new Map(d.modes.map((m) => [m.id, m.name]));
  const bossWeights = [...new Set((d.bosses ?? []).map((b) => b.weight))];
  const ix = enemyIndex(d);
  const icon = assetPath(season, 'enemy', (boss ?? enemy)!.enemyId);
  const self = boss ? { id: boss.id, slug: bossSlug(boss) } : { id: enemy!.id, slug: enemySlug(enemy!) };
  const head = (name: string, sub: ReactNode, kicker = 'ENEMY · 敌人') => (
    <>
      <PageHead kicker={kicker} title={<span className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {icon ? <img src={icon} alt="" width={56} height={56} className="rounded-[var(--r-md)] border border-line bg-panel2" /> : <NoIcon size={56} />}
        <span>{name}</span></span>} sub={sub} />
      <EntityChange season={season} id={self.id} at={(s) => enemyHref(s, self.slug)} />
    </>
  );

  if (boss) {
    const pair = boss.hiddenCoreOf ? ix.boss.get(boss.hiddenCoreOf.slice(5)) : boss.hiddenCoreId ? ix.boss.get(boss.hiddenCoreId.slice(5)) : undefined;
    const byRound = new Map<string, string[]>();
    for (const a of boss.appearances) { const k = '第 ' + a.round + ' 回合（' + a.candidates + ' 名候选）'; byRound.set(k, [...(byRound.get(k) ?? []), a.modeId]); }
    const hpRows = d.modes.filter((m) => m.id in boss.hp);
    return (
      <div>
        {head(boss.name, <span className="flex flex-wrap items-center gap-2">
          <Tag tone="accent">领袖</Tag>
          {boss.isHidingBoss && <span className="tg y">隐秘核心形态</span>}
          {boss.damageType.map((x) => <Tag key={x}>{DAMAGE_LABEL[x] ?? x}伤害</Tag>)}
          {pair && <a className="lnk text-xs" href={enemyHref(season, bossSlug(pair))}>{boss.isHidingBoss ? '→ 常规形态' : '→ 隐秘核心形态'}</a>}
          <a className="lnk text-xs" href={'/' + season + '/enemies/'}>← 领袖与敌人</a>
        </span>, 'ENEMY · 领袖')}
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div>
            <Section title="能力" code="01" note="游戏内敌人图鉴的能力条目（这个模式专用的版本）"><Abilities list={boss.abilities} /></Section>
            {boss.description && <Section title="图鉴描述" code="02"><p className="whitespace-pre-line text-sm text-muted">{boss.description}</p></Section>}
            <Section title="出场" code="03" note={'这一回合从候选领袖里抽一名，' + (bossWeights.length === 1 ? `每名权重都是 ${bossWeights[0]}` : `这名的权重是 ${boss.weight}`) + '，抽法没核实'}>
              {byRound.size ? <ul className="space-y-2 text-sm">{[...byRound.entries()].map(([k, ids]) => <li key={k}><span className="text-ink">{k}</span><div className="text-xs text-muted">{modesText(ids, d.modes)}</div></li>)}</ul> : <Missing reason="battleDataDict 中未出场" />}
            </Section>
            <Section title="各模式生命值" code="04" note={'与 PRTS 比对 ' + boss.hpCheck.matched + '/' + boss.hpCheck.compared + ' 一致'}>
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>模式</th><th className="text-right">生命值</th>{pair && <th className="text-right">{boss.isHidingBoss ? '常规形态' : '隐秘核心'}</th>}<th>备注</th></tr></thead>
                  <tbody>
                    {hpRows.map((m) => {
                      const unused = boss.hpUnusedModeIds.includes(m.id);
                      const ph = pair && m.id in pair.hp && !pair.hpUnusedModeIds.includes(m.id) ? pair.hp[m.id] : null;
                      return (
                        <tr key={m.id} className={unused ? 'text-dim' : ''}>
                          <td className="whitespace-nowrap">{m.name}</td>
                          <td className="num text-right">{fmtInt(boss.hp[m.id])}</td>
                          {pair && <td className="num text-right" style={!boss.isHidingBoss && ph !== null ? { color: 'var(--color-accent2)' } : undefined}>{ph === null ? '—' : fmtInt(ph)}</td>}
                          <td className="text-xs">{unused ? '这个模式不出场（游戏数据里仍有数值）' : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableWrap>
              {boss.appearances.some((a) => !(a.modeId in boss.hp)) && <p className="mt-2 text-xs text-dim">{modesText(boss.appearances.filter((a) => !(a.modeId in boss.hp)).map((a) => a.modeId), d.modes)}：会出场，但游戏数据里没有这个模式的生命值，未知。</p>}
            </Section>
          </div>
          <aside className="space-y-6">
            <Section title="属性" code="05">
              {boss.stats ? <Stats s={boss.stats} hideHp note="敌人数据库 0 级的数值（数据库的生命值不适用，生命值看左边各模式表）。卫戍协议是否按模式调整攻击、防御等，没核实，相关的缩放表是空的。" /> : <Missing reason="数据库无记录" />}
              {boss.stats && boss.stats.levelOverrides.length > 0 && (
                <div className="mt-3 text-xs">
                  <div className="mb-1 text-muted">关卡里改过的数值</div>
                  <ul className="space-y-1">{boss.stats.levelOverrides.map((o) => <li key={o.levelId}><span className="cursor-help text-dim underline decoration-dotted underline-offset-2" title={o.levelId + '（按游戏数据的引用关系区分联合 / 个人模拟）'}>{o.levelId.endsWith('_s') ? '个人模拟关卡' : '联合模拟关卡'}</span>：{Object.entries(o.attrs).map(([k, v]) => (STAT_LABEL[k] ?? k) + ' ' + v).join('，')}</li>)}</ul>
                </div>
              )}
            </Section>
            <Section title="来源" code="06"><Provenance p={boss} /></Section>
          </aside>
        </div>
        <DevData rows={[['bossId', boss.bossId], ['enemyId', boss.enemyId], ['handbookEnemyId', boss.handbookEnemyId], ['enemyIndex', boss.enemyIndex ?? '—'], ['sortId', String(boss.sortId)], ['weight', String(boss.weight)], ['levels', [...new Set(boss.appearances.map((a) => a.levelId))].join(' ')]]} />
      </div>
    );
  }

  const e = enemy!;
  const evById = new Map(d.events.map((x) => [x.id, x]));
  const link = (eid: string) => { const x = ix.enemy.get(eid); return x ? <a key={eid} className="lnk inline-flex items-center gap-1 align-middle" href={enemyHref(season, enemySlug(x))}><Thumb season={season} kind="enemy" id={x.enemyId} />{x.name}</a> : <span key={eid} className="cursor-help text-dim underline decoration-dotted underline-offset-2" title={eid}>未收录的敌人</span>; };
  const join = (ids: string[]) => ids.map((id, i) => <span key={id + i}>{i > 0 && '、'}{link(id)}</span>);
  return (
    <div>
      {head(e.name, <span className="flex flex-wrap items-center gap-2">
        {e.special.map((x) => <Tag key={x.type} tone="accent">{x.typeName.replace('特训敌人·', '特训·')}{x.role === 'attached' ? '（随行）' : ''}</Tag>)}
        {e.categories.includes('bounty') && <Tag tone="yellow">悬赏</Tag>}
        {e.categories.includes('strategy') && <Tag tone="yellow">策略带来</Tag>}
        {e.enemyLevel && <Tag>{ENEMY_LEVEL_LABEL[e.enemyLevel] ?? e.enemyLevel}</Tag>}
        {e.damageType.map((x) => <Tag key={x}>{DAMAGE_LABEL[x] ?? x}伤害</Tag>)}
        <a className="lnk text-xs" href={'/' + season + '/enemies/'}>← 领袖与敌人</a>
      </span>, 'ENEMY · 敌人')}
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div>
          <Section title="能力" code="01" note="游戏内敌人图鉴的能力条目"><Abilities list={e.abilities} /></Section>
          {e.description && <Section title="图鉴描述" code="02"><p className="whitespace-pre-line text-sm text-muted">{e.description}</p></Section>}
          {e.special.length > 0 && (
            <Section title="特训敌人" code="03">
              <ul className="space-y-3 text-sm">
                {e.special.map((x) => (
                  <li key={x.type} className="border-l-2 border-line2 pl-3">
                    <div><a className="lnk" href={'/' + season + '/enemies/#type-' + x.type}>{x.typeName}</a> · {x.role === 'main' ? '主敌人' : '随行敌人'}</div>
                    {x.role === 'main' && <div className="text-xs text-muted">随机权重 <span className="num">{x.randomWeight}</span> · 出现在{x.isInFirstHalf ? '前半' : '后半'}<span className="text-dim" title={'isInFirstHalf = ' + String(x.isInFirstHalf)}>（字段含义是推测的）</span></div>}
                    {!!x.attachedNormal?.length && <div className="text-xs">随行普通敌人：{join(x.attachedNormal)}</div>}
                    {!!x.attachedElite?.length && <div className="text-xs">随行精英敌人：{join(x.attachedElite)}</div>}
                    {x.attachedTo.length > 0 && <div className="text-xs">作为随行出现于：{x.attachedTo.map((a, i) => <span key={a.enemyId + a.as}>{i > 0 && '、'}{link(a.enemyId)}<span className="text-dim">（{a.as === 'normal' ? '普通' : '精英'}）</span></span>)}</div>}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {!!e.strategies?.length && (
            <Section title="由策略带来" code="04">
              <ul className="space-y-1 text-sm">
                {e.strategies.map((x) => { const s = d.strategies.find((y) => y.id === x.strategyId); return s && (
                  <li key={x.strategyId}><a className="lnk" href={href.strat(season, s.id)}>{s.name}</a>{x.round != null && <>：从第 <span className="num">{x.round}</span> 回合起可能遇到</>}{x.variant && <span className="text-xs text-dim">。出场的是它的另一个版本，数值可能和右边不同。</span>}</li>); })}
              </ul>
            </Section>
          )}
          {e.bounty.length > 0 && (
            <Section title="悬赏" code="04" note="机变阶段·敌人轮选里指向这个敌人的悬赏">
              <ul className="space-y-1 text-sm">
                {e.bounty.map((b) => { const ev = evById.get(b.eventId); return (
                  <li key={b.effectId}>
                    <a className="lnk" href={'/' + season + '/events/#' + encodeURIComponent(b.eventId)}>{ev?.name ?? b.eventId}</a>
                    {b.coin != null && <span className="text-xs text-muted"> · 击倒奖励 <span className="num">{b.coin}</span> 资金</span>}
                    {b.variant && <span className="text-xs text-dim" title={b.effectId}> · 另有一版效果也指向它（悬赏文本里没提这个敌人，用途未知）</span>}
                  </li>); })}
              </ul>
            </Section>
          )}
        </div>
        <aside className="space-y-6">
          <Section title="属性" code="05">
            {e.stats ? <Stats s={e.stats} note="敌人数据库 0 级的数值，只有这一个来源（PRTS 敌方资料没列属性）。卫戍协议里是否按模式或回合调整，没核实。" /> : <Missing reason="数据库无记录" />}
            {e.stats?.autochessOverride && <p className="mt-2 text-xs">卫戍协议里的覆写值：{Object.entries(e.stats.autochessOverride).map(([k, v]) => (STAT_LABEL[k] ?? k) + ' ' + v).join('，')}</p>}
            {e.randomAttr && <div className="mt-3"><KV rows={[['飞行单位（随机表）', e.randomAttr.isFlyEnemy ? '是' : '否'], ['战力系数', <span key="f" className="num" title="enemyBattleEffectivenessFactor">{e.randomAttr.enemyBattleEffectivenessFactor}</span>], ['附带敌人', e.randomAttr.extraEnemyKeyList?.length ? join(e.randomAttr.extraEnemyKeyList) : '—']]} /><p className="mt-1 text-xs text-dim">随机敌人表里的原值，战力系数的用途没核实。</p></div>}
          </Section>
          <Section title="来源" code="06"><Provenance p={e} /></Section>
        </aside>
      </div>
      <DevData rows={[['enemyId', e.enemyId], ['enemyIndex', e.enemyIndex ?? '—'], ['rewardType', e.rewardType ?? '—'], ['PRTS 列于', e.prtsListedIn.join('、') || '—']]} />
    </div>
  );
}