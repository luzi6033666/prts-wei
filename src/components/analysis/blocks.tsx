import { Thumb } from '@/components/Thumb';
import Link from 'next/link';
import { loadDerived } from '@/lib/derived';
import { href, tierLabel } from '@/lib/format';
import { Missing, Prov, Tag, TableWrap, TechText } from '@/components/ui';
import { RELIABILITY_LABEL, type Reliability } from '@/engine/stacking';
import { ROLE_LABEL } from '@/engine/roles';
import { names, EngineNote, OpLink, BondLink, GradeTag, Routes, Phases, LineupCard } from './common';
import { CommunityBlock, communityFor, CommunityPairing, communityHref, economyClaims, loadCommunity, SourceLinks } from './community';
import type { CommunityVariant } from '@/engine/guides';
import { loadDiy } from '@/lib/data';
import OperationPlanner from '@/components/calculator/OperationPlanner';
import { PlacementBoard } from '@/components/PlacementBoard';
import { suggestPlacement } from '@/engine/placement';
import { CoreStacksCommunity } from './research';
import { DevourTable } from './DevourTable';
import PreUpdateNote from '@/components/PreUpdateNote';
import { UpdateImpactLine } from '@/components/UpdateImpact';
import { VersionChip } from '@/components/VersionChip';
import { eraOfItem, updateLabel } from '@/lib/eras';

const fmt = (n: number | null | undefined) => (n == null ? '无上限' : Number.isInteger(n) ? String(n) : n.toFixed(1));

function Sub({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-medium text-ink">{title}{note && <span className="ml-2 text-[11px] font-normal text-muted">{note}</span>}</h3>
      {children}
    </div>
  );
}

function NoDerived() {
  return <div className="border border-dashed border-line2 p-4 text-sm text-muted">该赛季为历史版本，不提供攻略引擎分析（仅供数据对比）。</div>;
}

export function StackerTable({ season, rows }: { season: string; rows: { opId: string; typical: number; floor: number; oneShot: number; ceiling: number | null; reliability: string; isMember: boolean; tier: number }[] }) {
  if (!rows.length) return <Missing reason="没有干员为该盟约叠层" />;
  return (
    <TableWrap>
      <table className="tbl min-w-[640px]">
        <thead><tr><th>干员</th><th>阶</th><th>成员</th><th className="text-right">典型/回合</th><th className="text-right">保底/回合</th><th className="text-right">上限/回合</th><th className="text-right">一次性</th><th>触发可靠性</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.opId}>
              <td><OpLink season={season} id={r.opId} /></td>
              <td className="num">{tierLabel(r.tier)}</td>
              <td className="text-xs">{r.isMember ? '是' : <span className="text-muted">否（外部叠层）</span>}</td>
              <td className="num text-right text-accent">{fmt(r.typical)}</td>
              <td className="num text-right">{fmt(r.floor)}</td>
              <td className="num text-right">{r.oneShot && !r.typical ? '—' : fmt(r.ceiling)}</td>
              <td className="num text-right">{r.oneShot || '—'}</td>
              <td className="text-xs text-muted">{RELIABILITY_LABEL[r.reliability as Reliability] ?? r.reliability}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function BondAnalysis({ season, id, full = false }: { season: string; id: string; full?: boolean }) {
  const der = loadDerived(season);
  if (!der) return <NoDerived />;
  const g = der.bonds[id];
  const { op, strat, equip } = names(season);
  if (!g) return <Missing reason="无分析" />;
  const comboList = (list: typeof g.bestAdditional) => list.length ? (
    <div className="grid gap-2 md:grid-cols-2">{list.map((c) => (
      <div key={c.bondId} className="rounded-[var(--r-lg)] border border-line bg-panel p-3">
        <div className="flex flex-wrap items-center gap-2"><BondLink season={season} id={c.bondId} /><GradeTag g={c.grade} /><span className="num ml-auto text-[11px] text-dim">评分 {c.score}</span></div>
        <ul className="mt-1 list-disc pl-4 text-xs text-muted">{c.reasons.map((r, i) => <li key={i}>{r}</li>)}{c.cautions.map((r, i) => <li key={'w' + i} className="text-warn">{r}</li>)}</ul>
      </div>))}</div>
  ) : <Missing reason="无机制联动的搭配" />;
  return (
    <div>
      <EngineNote />
      <Sub title="成型条件"><ul className="list-disc pl-4 text-sm text-muted">{g.formation.map((f, i) => <li key={i}>{f}</li>)}</ul></Sub>
      <CommunityBlock season={season} items={communityFor(season, (it) => it.bonds.some((x) => x.id === id))} />
      <CommunityPairing season={season} bondId={id} />
      <CoreStacksCommunity season={season} id={id} />
      <Sub title="最佳附加盟约" note="组合评分（数据推算），仅列出有干员重合、交叉叠层或事件联动的组合">{comboList(g.bestAdditional)}</Sub>
      <Sub title="最佳辅助核心盟约">{comboList(g.bestCore)}</Sub>
      <Sub title="叠层干员排行" note="按典型每回合层数（一次性层数折算 1/4）排序；典型值依赖可调假设">
        <StackerTable season={season} rows={g.stackers} />
        {g.genericStackers.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-muted">泛用叠层（不限盟约，见特质）：{g.genericStackers.map((x) => <OpLink key={x} season={season} id={x} />)}</div>}
      </Sub>
      {Object.keys(g.lineup.routes).length > 0 && (
        <Sub title="推荐阵容" note={g.lineup.partnerId ? `目标：本盟约 + 【${names(season).bond.get(g.lineup.partnerId)?.name}】` : undefined}>
          <Routes season={season} routes={g.lineup.routes} />
          <div className="mt-3 grid gap-3 text-xs md:grid-cols-3">
            <div><div className="mb-1 text-muted">必选（无可行替代）</div><div className="flex flex-wrap gap-1">{g.required.length ? g.required.map((x) => <OpLink key={x} season={season} id={x} />) : <span className="text-dim">无</span>}</div></div>
            <div><div className="mb-1 text-muted">优先（按边际贡献）</div><div className="flex flex-wrap gap-1">{g.priority.slice(0, 6).map((x) => <OpLink key={x} season={season} id={x} />)}</div></div>
            <div><div className="mb-1 text-muted">可替代</div><ul>{Object.entries(g.alternatives).slice(0, 6).map(([a, b]) => <li key={a}>{op.get(a)?.name} → {b.map((x) => op.get(x)?.name).join('、')}</li>)}</ul></div>
          </div>
        </Sub>
      )}
      {(() => {
        const t = g.lineup.routes.theory; const { d, op } = names(season); const m = d.maps?.[0]; const f = m?.fields[0];
        if (!t || !f) return null;
        if (!full) return <Sub title="站位示例"><a className="lnk text-xs" href={`/${season}/guides/bonds/${encodeURIComponent(id.slice(5))}/#analysis`}>在战场格子上查看理论最优阵容的站位示例 →</a></Sub>;
        const egirActive = t.activeBondIds?.includes('bond.egirShip');
        const res = suggestPlacement(f, t.opIds.map((id) => { const o = op.get(id)!; const rid = o.rangeIds?.base; return { id, name: o.name, position: o.position ?? null, profession: o.profession, isEgir: o.bondIds.includes('bond.egirShip') || (egirActive && o.bondIds.includes('bond.maniShip')), range: rid ? (d.season.ranges?.[rid] ?? null) : null }; }), t.pairs ?? []);
        return (
          <>
            <Sub title="站位示例（理论最优阵容）" note={`${m!.code} ${m!.name} · 场地 1（站位示意，不含攻击范围）`}>
              <PlacementBoard field={f} placements={res.placements} names={Object.fromEntries(t.opIds.map((id) => [id, op.get(id)!.name]))} cell={30} />
              {res.unsatisfied.length > 0 && <p className="mt-1 text-[11px] text-warn">未满足：{res.unsatisfied.map((p) => `${op.get(p.front)?.name} 在 ${op.get(p.back)?.name} 身前`).join('；')}</p>}
              {t.opIds.some((x) => op.get(x)?.bondIds.includes('bond.egirShip')) && <p className="mt-1 text-[11px] text-warn">【阿戈尔】干员开战时会吞噬身前一格的干员（盟约效果原文）。图里按阵容计算排好吞噬顺序（见上方“站位”），其余干员不放在阿戈尔身前。阿戈尔之间谁先吞没有模拟，也没考虑地形，别直接照着摆。社区的站位规则见 <a className="lnk" href={`/${season}/guides/run/#aegir`}>道中运营 · 阿戈尔的最终站位</a>。</p>}
              <p className="mt-1 text-[11px] text-dim">{res.notes[0]} 更多战场与场地可在 <a className="lnk" href={`/${season}/calculator/?bonds=${encodeURIComponent([id, g.lineup.partnerId].filter(Boolean).join(','))}`}>阵容计算器</a> 中切换。</p>
            </Sub>
            {id === 'bond.egirShip' && <DevourTable season={season} opIds={t.opIds} pairs={t.pairs ?? []} />}
          </>
        );
      })()}
      <Sub title="叠层路线（运营）"><Phases season={season} phases={g.phases} /></Sub>
      <Sub title="联动策略">
        {g.strategies.length ? <ul className="space-y-1 text-xs">{g.strategies.map((s) => (
          <li key={s.strategyId}><Link href={href.strat(season, s.strategyId)} className="inline-flex items-center gap-1 align-middle text-accent hover:underline"><Thumb season={season} kind="strat" id={s.strategyId} />{strat.get(s.strategyId)?.name}</Link><span className="text-muted">（{strat.get(s.strategyId)?.initiator}）：{s.evidence.join('；')}</span></li>
        ))}</ul> : <Missing reason="没有与该盟约存在机制联动的策略" />}
      </Sub>
      <Sub title="推荐装备">
        {g.equipment.length ? <ul className="space-y-1 text-xs">{g.equipment.map((e) => (
          <li key={e.equipId}><Link href={href.equip(season, e.equipId)} className="inline-flex items-center gap-1 align-middle text-accent hover:underline"><Thumb season={season} kind="equip" id={e.equipId} />{equip.get(e.equipId)?.name}</Link><span className="text-muted">：{e.why.join('；')}</span></li>
        ))}</ul> : <Missing reason="无" />}
      </Sub>
    </div>
  );
}

const COMPLETENESS: Record<string, { label: string; tone: 'accent' | 'warn' }> = { full: { label: '整理攻略·完整', tone: 'accent' }, partial: { label: '线索/不完整', tone: 'warn' } };

/** the sources of the community archetypes a variant was built from, for its era (src/lib/eras.ts) */
function variantSources(season: string, v: CommunityVariant) {
  return (loadCommunity(season)?.items ?? []).filter((it) => v.archetypeIds.includes(it.id)).map((it) => it.sources);
}

function VariantCard({ season, strategyId, v, open, full }: { season: string; strategyId: string; v: CommunityVariant; open: boolean; full: boolean }) {
  const { op, bond } = names(season);
  const diy = new Map((loadDiy(season)?.candidates ?? []).map((c) => [c.id, c.name]));
  const pb = v.playbook;
  const pbRoster = pb?.opIds.filter((x) => op.has(x)) ?? [];
  const nameOf = (x: string) => op.get(x)?.name ?? diy.get(x) ?? x;
  const onlyPlaybook = v.theory ? pbRoster.filter((x) => !v.theory!.opIds.includes(x)) : [];
  const onlyEngine = v.theory ? v.theory.opIds.filter((x) => !pbRoster.includes(x)) : [];
  const c = v.completeness ? COMPLETENESS[v.completeness] : null;
  const era = eraOfItem(season, variantSources(season, v));
  return (
    <details open={open} className="border border-line bg-panel p-2 text-xs">
      <summary className="cursor-pointer">
        <b className="text-ink">{v.name}</b>
        {c && <span className="ml-1"><Tag tone={c.tone}>{c.label}</Tag></span>}
        <span className="ml-1"><VersionChip era={era} label={updateLabel(season)} /></span>
        <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">{v.bondIds.map((b) => <BondLink key={b} season={season} id={b} />)}</span>
        <span className="text-dim"> · {v.sources} 个来源{v.overlap ? ' · 引擎阵容与原文重合 ' + v.overlap.shared.length + '/' + v.overlap.playbookSize : ''}</span>
      </summary>
      <p className="mt-1 text-[11px] text-dim">{v.bondSource === 'playbook' ? '盟约组合：根据攻略成型阵容与原文盟约人数推算' : v.bondSource === 'community' ? '盟约组合：原攻略无成型阵容，取流派标注的盟约' : '整理攻略与社区标注都没有给出盟约组合，引擎无法计算'}</p>
      {pb ? (
        <div className="mt-2 border-l-2 border-conf-d/60 pl-2">
          <div className="text-muted"><Prov k="exp" className="mr-1" />原文成型阵容（{pb.stage}）</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {pb.opIds.map((x) => op.has(x) ? <OpLink key={x} season={season} id={x} /> : <span key={x} className="chip">{nameOf(x)}<small>自选</small></span>)}
            {pb.extras.map((x, k) => <span key={'e' + k} className="chip text-dim" title="策略赠送单位或未能确认的昵称">{x}</span>)}
          </div>
          {v.explicitBonds.length > 0 && <div className="mt-1 text-muted">原文写明：{v.explicitBonds.map((e) => e.n + (bond.get(e.bondId)?.name ?? e.bondId)).join(' ')}</div>}
          <UpdateImpactLine season={season} x={[pb.opIds, v.bondIds, strategyId]} era={era} />
          {pb.note && <p className="mt-1 text-dim"><TechText text={pb.note} /></p>}
        </div>
      ) : <p className="mt-2 text-dim">整理攻略中没有成型阶段的阵容。</p>}
      {v.notModelled.length > 0 && <ul className="mt-1 text-warn">{v.notModelled.map((n) => <li key={n.bondId}>未计入引擎：【{bond.get(n.bondId)?.name ?? n.bondId}】（{n.reason}）</li>)}</ul>}
      <div className="mt-2 flex flex-wrap gap-2">{v.archetypeIds.map((a) => <a key={a} className="lnk" href={communityHref(season, a)}>查看该流派的整理攻略与原文出处 →</a>)}</div>
      {v.theory ? (
        <div className="mt-2">
          <div className="mb-1 text-muted">引擎按同一盟约组合计算（与原文阵容不同处已标出）{v.overlap && <span className="text-dim"> · 重合 {v.overlap.shared.length}/{v.overlap.playbookSize} 名</span>}{v.locked.length > 0 && <span className="text-dim"> · 已锁定流派名点名的 {v.locked.map(nameOf).join('、')}</span>}</div>
          {full ? <LineupCard season={season} kind="theory" l={v.theory} title="引擎阵容" />
            : <p className="flex flex-wrap items-center gap-1 text-muted">{v.theory.opIds.map((x) => <span key={x} className={pbRoster.includes(x) ? '' : 'text-accent2'}>{nameOf(x)}{v.theory!.grantedIds?.includes(x) ? '（策略赠送）' : ''}{pbRoster.length > 0 && !pbRoster.includes(x) ? '*' : ''}</span>)}<span>· 叠层 {v.theory.stackTypical}/回合 · 购买资金 {v.theory.cost}{v.theory.grantedIds?.length ? '（不含策略赠送）' : ''}{!v.theory.feasible ? ' · 未能全部激活' : ''}</span></p>}
          {pbRoster.length > 0 && (onlyPlaybook.length > 0 || onlyEngine.length > 0) && (
            <p className="mt-1 text-[11px] text-dim">{onlyPlaybook.length > 0 && <>原文有、引擎未选：{onlyPlaybook.map(nameOf).join('、')}。</>}{onlyEngine.length > 0 && <>引擎新增{full ? '' : '（*）'}：{onlyEngine.map(nameOf).join('、')}。</>}</p>
          )}
          {v.notes.map((n, k) => <p key={k} className="mt-1 text-[11px] text-dim">{n}</p>)}
          <a className="lnk mt-1 inline-block" href={`/${season}/calculator/?bonds=${encodeURIComponent(v.bondIds.join(','))}&strategy=${encodeURIComponent(strategyId)}`}>在计算器中展开 →</a>
        </div>
      ) : v.bondIds.length > 0 ? <p className="mt-1 text-dim">引擎未找到可行阵容</p> : null}
    </details>
  );
}

/** 社区评价 (D): one entry per source, near-duplicate statements merged; 8 shown, the rest folded. */
const bigrams = (t: string) => { const x = t.replace(/[\s，。、；：！？“”‘’（）()【】,.;:!?"'-]/g, ''); const s = new Set<string>(); for (let i = 0; i < x.length - 1; i++) s.add(x.slice(i, i + 2)); return s; };
const similar = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)); };
function OpinionsDeduped({ season, id }: { season: string; id: string }) {
  const all = loadCommunity(season)?.strategyOpinions.filter((x) => x.strategy.id === id) ?? [];
  if (!all.length) return null;
  const kept: { opinion: string; sources: { sourceId: string }[]; bg: Set<string> }[] = [];
  const seen = new Set<string>();
  for (const o of all) {
    const bg = bigrams(o.opinion);
    const dup = kept.find((k) => similar(k.bg, bg) >= 0.6);
    if (dup) { for (const s of o.sources) if (!dup.sources.some((x) => x.sourceId === s.sourceId)) dup.sources.push(s); continue; }
    if (o.sources.length && o.sources.every((s) => seen.has(s.sourceId))) continue;
    o.sources.forEach((s) => seen.add(s.sourceId));
    kept.push({ opinion: o.opinion, sources: [...o.sources], bg });
  }
  const label = updateLabel(season);
  const li = (o: (typeof kept)[number], i: number) => <li key={i}>{o.opinion} <VersionChip era={eraOfItem(season, o.sources)} label={label} /> <SourceLinks season={season} refs={o.sources} /></li>;
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-medium text-ink">社区评价<Prov k="exp" className="ml-2 align-middle" /><span className="ml-2 text-[11px] font-normal text-muted">同一来源只保留一条，近似说法已合并（{all.length} → {kept.length}）</span></h3>
      <ul className="space-y-1 text-xs text-muted">{kept.slice(0, 8).map(li)}</ul>
      {kept.length > 8 && <details className="mt-1 text-xs"><summary className="cursor-pointer text-muted">其余 {kept.length - 8} 条</summary><ul className="mt-1 space-y-1 text-muted">{kept.slice(8).map((o, i) => li(o, i + 8))}</ul></details>}
    </div>
  );
}

export function StrategyAnalysis({ season, id }: { season: string; id: string }) {
  const der = loadDerived(season);
  if (!der) return <NoDerived />;
  const g = der.strategies[id];
  const { bond, equip } = names(season);
  if (!g) return <Missing reason="无分析" />;
  return (
    <div>
      <EngineNote />
      <div className="flex flex-wrap items-center gap-2">
        <Tag tone={g.linkLevel === 'core' ? 'accent' : g.linkLevel === 'additional' ? 'yellow' : 'muted'}>{g.linkLevel === 'core' ? '与核心盟约有机制联动' : g.linkLevel === 'additional' ? '仅与附加盟约联动' : '无盟约联动'}</Tag>
      </div>
      <p className="mt-2 text-sm text-ink">{g.summary}</p>
      {g.consensus && (
        <div className={'mt-2 border-l-2 px-3 py-1.5 text-xs ' + (g.consensus.agrees ? 'border-line2 text-muted' : 'border-conf-d bg-conf-d/5 text-ink')}>
          <Prov k="exp" className="mr-1" />{g.consensus.text}
          {g.consensus.top && <> <VersionChip era={eraOfItem(season, loadCommunity(season)?.items.find((x) => x.id === g.consensus!.top!.archetypeId)?.sources ?? [])} label={updateLabel(season)} /> <a className="lnk" href={communityHref(season, g.consensus.top.archetypeId)}>查看「{g.consensus.top.name}」→</a></>}
        </div>
      )}
      {g.tips?.length > 0 && <ul className="mt-2 list-disc pl-4 text-xs text-muted">{g.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>}
      {/二本|晋升|升级调度中心|调度中心升级/.test(names(season).strat.get(id)?.effect ?? '') && (() => {
        const mode = names(season).d.modes.find((m) => m.id === 'mode.mode_single_10');
        const lv = Object.values(mode?.shopLevels ?? {}).map((x) => ({ level: x.shopLevel, upgradePrice: x.initialUpgradePrice }));
        return lv.length ? <Sub title="运营规划（升本时机与晋升奖励）" note="按已知规则推演，以规程等级 10 的升级价为例；晋升次数和升本时机可以改"><OperationPlanner levels={lv} rounds={14} defaultDuet={id === 'strat.band_bonus'} economy={economyClaims(season).slice(0, 12)} /></Sub> : null;
      })()}
      {(g.communityVariants?.length ?? 0) > 0 && (
        <Sub title="社区打法变种" note="盟约取自各流派成型阵容。先列原文阵容（玩家经验），再列相同盟约下的计算器推荐阵容（推算）。">
          <PreUpdateNote season={season} items={g.communityVariants!.map((v) => variantSources(season, v))} impact={g.communityVariants!.map((v) => [v.playbook?.opIds, v.bondIds, id])} what="个变种" chips />
          <div className="space-y-2">{g.communityVariants!.map((v, i) => <VariantCard key={v.archetypeIds.join()} season={season} strategyId={id} v={v} open={i < 3} full={i === 0} />)}</div>
        </Sub>
      )}
      <CommunityPairing season={season} strategyId={id} />
      <OpinionsDeduped season={season} id={id} />
      <CommunityBlock season={season} items={communityFor(season, (it) => it.strategies.some((x) => x.id === id))} title="使用该策略的社区流派" />
      {g.linkLevel === 'generic' && <p className="mt-2 text-xs"><Link className="text-accent hover:underline" href={`/${season}/guides/`}>查看当前版本推荐体系 →</Link></p>}
      {g.families.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{g.families.map((f) => <Tag key={f} tone="yellow">作用对象：{f}</Tag>)}</div>}
      {(names(season).strat.get(id)?.bondEffectReplacements ?? []).map((r) => (
        <div key={r.fromEffectId} className="mt-2 border-l-2 border-accent2 bg-accent2/5 px-3 py-1.5 text-xs text-muted">
          <span className="text-accent2">效果替换：</span>
          选择本策略后，{r.bondId ? <BondLink season={season} id={r.bondId} /> : '盟约'} 换用另一版效果（<span className="cursor-help underline decoration-dotted underline-offset-2" title={'游戏数据：' + r.fromEffectId + ' → ' + r.toEffectId + '\n' + (Object.entries(r.params).filter(([k]) => k !== 'key').map(([k, v]) => k + ' = ' + v).join('\n') || '参数暂缺')}>参数</span>），效果文本见策略原文。计算器只算激活和叠层，不受替换影响。
        </div>
      ))}
      {g.routes.map((r, i) => (
        <div key={r.coreId} className="mt-5 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num text-xs text-accent">{i === 0 ? '首选' : '次选'}</span>
            <BondLink season={season} id={r.coreId} />
            {r.partnerId && <><span className="text-dim">+</span><BondLink season={season} id={r.partnerId} /></>}
          </div>
          <ul className="mt-2 space-y-0.5 text-xs text-muted">{r.evidence.map((e, j) => <li key={j} className="flex flex-wrap items-center gap-1">{e.bondId && <BondLink season={season} id={e.bondId} />}<span>{e.text}</span></li>)}</ul>
          <div className="mt-3"><Routes season={season} routes={r.routes} lite={i > 0} /></div>
          <Sub title="运营方向"><Phases season={season} phases={r.phases} /></Sub>
          {r.equipment.length > 0 && <Sub title="装备推荐"><ul className="space-y-1 text-xs">{r.equipment.slice(0, 6).map((e) => (
            <li key={e.equipId}><Link href={href.equip(season, e.equipId)} className="inline-flex items-center gap-1 align-middle text-accent hover:underline"><Thumb season={season} kind="equip" id={e.equipId} />{equip.get(e.equipId)?.name}</Link><span className="text-muted">：{e.why.join('；')}</span></li>))}</ul></Sub>}
        </div>
      ))}
      {g.notRecommended.length > 0 && (
        <Sub title="不推荐组合" note="与首选核心盟约之间没有任何联动">
          <ul className="text-xs text-muted">{g.notRecommended.map((n) => <li key={n.bondId}>【{bond.get(g.routes[0]?.coreId)?.name}】+【{bond.get(n.bondId)?.name}】：{n.why}</li>)}</ul>
        </Sub>
      )}
      <div className="mt-4 text-xs"><Link className="text-accent hover:underline" href={`/${season}/calculator/?strategy=${encodeURIComponent(id)}${g.routes[0] ? '&bonds=' + encodeURIComponent([g.routes[0].coreId, g.routes[0].partnerId].filter(Boolean).join(',')) : ''}`}>在阵容计算器中用自己的干员计算 →</Link></div>
    </div>
  );
}

export function OperatorAnalysis({ season, id }: { season: string; id: string }) {
  const der = loadDerived(season);
  if (!der) return <NoDerived />;
  const a = der.operators[id];
  const { strat } = names(season);
  if (!a) return <Missing reason="无分析" />;
  return (
    <div>
      <EngineNote />
      <div className="flex flex-wrap gap-1">{a.roles.map((r) => <Tag key={r} tone="accent">{ROLE_LABEL[r]}</Tag>)}</div>
      <Sub title="能推进的叠层体系" note="普通状态，精锐数值见右列">
        {a.stacks.length ? (
          <TableWrap><table className="tbl"><thead><tr><th>盟约</th><th className="text-right">典型/回合</th><th className="text-right">保底</th><th className="text-right">上限</th><th className="text-right">一次性</th><th className="text-right">精锐 典型/一次性</th><th>可靠性</th></tr></thead>
            <tbody>{a.stacks.map((s) => { const e = a.stacksElite.find((x) => x.bondId === s.bondId); return (
              <tr key={s.bondId}><td><BondLink season={season} id={s.bondId} /></td><td className="num text-right text-accent">{fmt(s.typical)}</td><td className="num text-right">{fmt(s.floor)}</td><td className="num text-right">{s.oneShot && !s.typical ? '—' : fmt(s.ceiling)}</td><td className="num text-right">{s.oneShot || '—'}</td><td className="num text-right">{e ? `${fmt(e.typical)} / ${e.oneShot || '—'}` : '—'}</td><td className="text-xs text-muted">{RELIABILITY_LABEL[s.reliability as Reliability]}</td></tr>); })}</tbody></table></TableWrap>
        ) : <Missing reason="该干员特质不直接增加盟约层数（或目标随位置/阵容决定）" />}
      </Sub>
      <Sub title="适合的盟约组合">
        {a.combos.length ? <ul className="space-y-1 text-xs">{a.combos.map((c) => (
          <li key={c.a + c.b} className="flex flex-wrap items-center gap-1"><BondLink season={season} id={c.a} /><span className="text-dim">+</span><BondLink season={season} id={c.b} /><GradeTag g={c.grade} /><span className="text-muted">{c.how}</span></li>))}</ul> : <Missing reason="未参与任何有联动的组合" />}
      </Sub>
      <Sub title="联动策略">
        {a.strategies.length ? <ul className="space-y-1 text-xs">{a.strategies.map((s) => (
          <li key={s.strategyId}><Link href={href.strat(season, s.strategyId)} className="inline-flex items-center gap-1 align-middle text-accent hover:underline"><Thumb season={season} kind="strat" id={s.strategyId} />{strat.get(s.strategyId)?.name}</Link><span className="text-muted">：{s.why}</span></li>))}</ul> : <Missing reason="无" />}
      </Sub>
      {a.partners?.length > 0 && (
        <Sub title="站位搭档" note="作用于身前/身后一格，按单人站位预估的收益（层/回合）">
          <ul className="space-y-0.5 text-xs">{a.partners.map((x) => <li key={x.opId + x.role} className="flex flex-wrap items-center gap-1"><span className="text-muted">{x.role === 'front' ? '放在其身前：' : '放在其身后：'}</span><OpLink season={season} id={x.opId} /><span className="num text-accent">+{x.gain}</span><span className="text-muted">{x.why}</span></li>)}</ul>
        </Sub>
      )}
      {a.priceNote && <p className="mt-3 text-xs text-accent2">价格：{a.priceNote}</p>}
      <Sub title="不可替代性与替代干员">
        <p className="text-xs"><Tag tone={a.irreplaceable.value ? 'warn' : 'muted'}>{a.irreplaceable.value ? '不可替代' : '可替代'}</Tag> <span className="text-muted">{a.irreplaceable.why}</span></p>
        {a.alternatives.length > 0 && <ul className="mt-1 space-y-0.5 text-xs">{a.alternatives.map((x) => <li key={x.opId} className="flex items-center gap-1"><OpLink season={season} id={x.opId} /><span className="text-muted">{x.why}</span></li>)}</ul>}
      </Sub>
      <CommunityBlock season={season} items={communityFor(season, (it) => it.operators.some((x) => x.id === id))} title="包含该干员的社区流派" />
      <div className="mt-4 text-xs"><Link className="text-accent hover:underline" href={`/${season}/calculator/?lock=${encodeURIComponent(id)}`}>以该干员为核心计算阵容 →</Link></div>
    </div>
  );
}

export function EquipmentAnalysis({ season, id }: { season: string; id: string }) {
  const der = loadDerived(season);
  if (!der) return <NoDerived />;
  const a = der.equipment[id];
  const { strat } = names(season);
  if (!a) return <Missing reason="无分析" />;
  const routes = Object.values(der.bonds).filter((g) => a.bonds.some((b) => b.bondId === g.bondId) && g.lineup.routes.theory);
  return (
    <div>
      <EngineNote />
      <Sub title="适用盟约">{a.bonds.length ? <ul className="space-y-1 text-xs">{a.bonds.map((b) => <li key={b.bondId} className="flex flex-wrap items-center gap-1"><BondLink season={season} id={b.bondId} /><span className="text-muted">{b.why}</span></li>)}</ul> : <Missing reason="无明确的盟约联动（通用装备）" />}</Sub>
      <Sub title="推荐携带者" note="适用盟约中的输出组件，按阶级排序">{a.carriers.length ? <div className="flex flex-wrap gap-1">{a.carriers.map((x) => <OpLink key={x} season={season} id={x} />)}</div> : <Missing reason="无" />}</Sub>
      <Sub title="适用阵容">{routes.length ? <ul className="space-y-1 text-xs">{routes.map((g) => <li key={g.bondId}><Link href={`/${season}/guides/bonds/${encodeURIComponent(g.bondId.slice(5))}/`} className="text-accent hover:underline">【{names(season).bond.get(g.bondId)?.name}】推荐阵容</Link></li>)}</ul> : <Missing reason="无" />}</Sub>
      <Sub title="怎么拿到">
        <div className="space-y-1 text-xs">
          <div>按等阶刷新在调度中心（价格见上）</div>
          {a.producers.length > 0 && <div className="flex flex-wrap items-center gap-1">干员特质产出：{a.producers.map((x) => <OpLink key={x} season={season} id={x} />)}</div>}
          {a.strategies.length > 0 && <div>相关策略：{a.strategies.map((s) => <Link key={s} href={href.strat(season, s)} className="inline-flex items-center gap-1 align-middle mr-2 text-accent hover:underline"><Thumb season={season} kind="strat" id={s} />{strat.get(s)?.name}</Link>)}</div>}
        </div>
      </Sub>
    </div>
  );
}