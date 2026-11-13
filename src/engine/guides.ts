/**
 * Guide generation (P4): bond guides, strategy routes, operator/equipment reverse lookups, stacking summaries.
 * Everything is derived from the database through the engine; outputs carry evidence strings and are graded D
 * ("引擎推导，未经实测") in the UI.
 */
import type { SeasonData, Operator, Bond, Strategy, Equipment } from '@/lib/schema';
import { analyzeAllPairs, type PairAnalysis, producerTags, consumerTags, EVENT_TAGS } from './synergy';
import { calculate, isGenericFor, STRATEGY_UNITS, type Lineup, type Objective, type CalcResult } from './lineup';
import { stackersForBond, defaultContext, operatorStacking, type StackerRow } from './stacking';
import { bondAffinities, profileStrategy, grantedCarrier, type BondAffinity } from './affinity';
import { operatorRoles, isGenericStacker, type Role } from './roles';
import { bestPartners, isInteractionUnit } from './positional';

export interface LineupSummary {
  opIds: string[];
  feasible: boolean;
  missing: { bondId: string; missing: number }[];
  activeBondIds: string[];
  milestones: { bondId: string; phase: number }[];
  stackTypical: number; stackFloor: number; oneShot: number; cost: number; maxTier: number; highTierCount: number; power: number;
  perBond: Record<string, { typical: number; floor: number; oneShot: number }>;
  members: { opId: string; roles: Role[]; marginal: number; substituteId: string | null; breaksActivation: boolean; irreplaceable: boolean }[];
  excluded: { opId: string; reason: string }[];
  conflicts: string[];
  notes: string[];
  genericIds: string[];
  pairs: { back: string; front: string; gain: number }[];
  beneficiaries: number;
  /** units handed out by the strategy: bought for 0 (策略赠送) */
  grantedIds: string[];
}

export function summarize(l: Lineup | null, targets: string[] = [], ops?: Map<string, Operator>): LineupSummary | null {
  if (!l) return null;
  const m = l.metrics;
  return {
    opIds: l.opIds, feasible: m.feasible, missing: m.missing, activeBondIds: m.activeBondIds, milestones: m.milestones,
    stackTypical: +m.stackTypical.toFixed(2), stackFloor: +m.stackFloor.toFixed(2), oneShot: m.oneShot, cost: m.cost, maxTier: m.maxTier,
    highTierCount: m.highTierCount, power: m.power,
    perBond: Object.fromEntries(Object.entries(m.perBond).map(([k, v]) => [k, { typical: +v.typical.toFixed(2), floor: +v.floor.toFixed(2), oneShot: v.oneShot }])),
    members: (l.members ?? []).map((x) => ({ opId: x.opId, roles: x.roles, marginal: x.marginal, substituteId: x.substitute?.opId ?? null, breaksActivation: x.breaksActivation, irreplaceable: x.irreplaceable })),
    excluded: (l.excludedWhy ?? []).slice(0, 4).map((x) => ({ opId: x.opId, reason: x.reason })),
    conflicts: l.conflicts, notes: l.notes.filter((n) => !n.startsWith('站位：')),
    genericIds: ops ? l.opIds.filter((id) => ops.has(id) && isGenericFor(ops.get(id)!, targets)) : [],
    pairs: (l.pairs ?? []).map((p) => ({ back: p.back, front: p.front, gain: p.gain })),
    beneficiaries: +l.metrics.beneficiaries.toFixed(1),
    grantedIds: m.grantedIds ?? [],
  };
}

/** Guide lineups: target bonds activated by real members; at most 2 non-member stacking/interaction units. */
export const GUIDE_CONSTRAINTS = { requireRealActivation: true, maxGeneric: 2 } as const;

/** Memoised guide calculation: a strategy only changes the calculator result through multi-bond scoring (众志合一)
 *  and the units it hands out (STRATEGY_UNITS); effect replacements / notes are shown on the strategy page itself. */
const calcCache = new WeakMap<SeasonData, Map<string, CalcResult>>();
/** true when the engine's lineup search is affected by this strategy at all */
export const strategyModelled = (strategyId: string | null) => strategyId === 'strat.band_amiya' || !!(strategyId && STRATEGY_UNITS[strategyId]);
function guideCalc(d: SeasonData, targets: string[], strategyId: string | null, width: number, opts: { maxGeneric?: number; locked?: string[] } = {}): CalcResult {
  const sid = strategyModelled(strategyId) ? strategyId : null;
  const maxGeneric = opts.maxGeneric ?? GUIDE_CONSTRAINTS.maxGeneric;
  const locked = opts.locked ?? [];
  let m = calcCache.get(d); if (!m) { m = new Map(); calcCache.set(d, m); }
  const k = targets.join('+') + '|' + (sid ?? '') + '|' + width + '|' + maxGeneric + '|' + locked.join(',');
  let r = m.get(k);
  if (!r) { r = calculate(d, { targetBondIds: targets, strategyIds: sid ? [sid] : [], beamWidth: width, requireRealActivation: true, maxGeneric, locked }); m.set(k, r); }
  return r;
}

export type RouteKind = 'theory' | 'stable' | 'budget' | 'ceiling';
export const ROUTE_LABEL: Record<RouteKind, string> = { theory: '理论最优', stable: '实战稳定', budget: '低成本', ceiling: '高上限' };
export const ROUTE_DESC: Record<RouteKind, string> = {
  theory: '综合评分最高（计算器“综合最优”目标）',
  stable: '保底叠层（确定触发部分）占比最高，受战斗条件影响最小',
  budget: '购买总资金最少且能激活目标盟约',
  ceiling: '优先达成目标盟约高阶段效果（满编），代价是叠层速度或成本',
};

function routesFrom(r: CalcResult, d: SeasonData): Partial<Record<RouteKind, LineupSummary>> {
  const ops = new Map(d.operators.map((o) => [o.id, o]));
  const t = r.input.targetBondIds;
  const pick = (o: Objective) => r.best[o];
  const all = [r.best.overall, r.best.fastest_stacking, r.best.lowest_cost, r.best.easiest, r.best.power, r.best.multi_bond, r.best.full_bond, ...r.pareto].filter((x): x is Lineup => !!x && x.metrics.feasible);
  const stable = all.slice().sort((a, b) => (b.metrics.stackFloor * 2 + b.metrics.stackTypical * 0.25) - (a.metrics.stackFloor * 2 + a.metrics.stackTypical * 0.25))[0] ?? null;
  return { theory: summarize(pick('overall'), t, ops) ?? undefined, stable: summarize(stable, t, ops) ?? undefined, budget: summarize(pick('lowest_cost'), t, ops) ?? undefined, ceiling: summarize(pick('full_bond'), t, ops) ?? undefined };
}

export interface Phases { early: string[]; mid: string[]; late: string[]; notes: string[] }

function phasesFor(d: SeasonData, targets: string[], late: string[] | undefined): Phases {
  const primary = targets[0];
  const rows = targets.flatMap((t) => stackersForBond(d, t));
  const byTier = (lo: number, hi: number) => {
    const ids = new Set<string>();
    for (const r of rows.filter((r) => r.tier >= lo && r.tier <= hi && (r.base?.typical ?? 0) + (r.base?.oneShot ?? 0) > 0)) ids.add(r.opId);
    for (const o of d.operators.filter((o) => !o.isSpecial && o.tier >= lo && o.tier <= hi && o.bondIds.includes(primary))) ids.add(o.id);
    return [...ids].slice(0, 8);
  };
  const perRound = rows.filter((r) => r.tier <= 2 && (r.base?.typical ?? 0) > 0).map((r) => r.name);
  const oneShot = rows.filter((r) => r.tier <= 2 && (r.base?.oneShot ?? 0) > 0).map((r) => r.name);
  const notes: string[] = [];
  if (perRound.length) notes.push(`每回合叠层类（${[...new Set(perRound)].slice(0, 4).join('、')}）越早上场累计层数越多：总层数≈每回合层数×剩余回合数。`);
  if (oneShot.length) notes.push(`“获得时”类（${[...new Set(oneShot)].slice(0, 4).join('、')}）层数与获取时机无关，但晚拿则前期享受不到层数加成。`);
  const pb = d.bonds.find((b) => b.id === primary);
  if (pb && pb.activation.phaseCounts.length > 1) notes.push(`中期目标：凑齐 ${pb.activation.count} 人激活【${pb.name}】，后期向 ${pb.activation.phaseCounts.at(-1)} 名不同成员的阶段效果过渡。`);
  return { early: byTier(1, 2), mid: byTier(3, 4), late: late ?? [], notes };
}

/* ------------------------------------------------------------------ bond guide */
export interface BondGuide {
  bondId: string;
  bestAdditional: { bondId: string; grade: PairAnalysis['grade']; score: number; reasons: string[]; cautions: string[] }[];
  bestCore: { bondId: string; grade: PairAnalysis['grade']; score: number; reasons: string[]; cautions: string[] }[];
  stackers: { opId: string; typical: number; floor: number; oneShot: number; ceiling: number | null; reliability: string; isMember: boolean; tier: number }[];
  genericStackers: string[];
  strategies: { strategyId: string; score: number; evidence: string[] }[];
  equipment: { equipId: string; why: string[] }[];
  lineup: { routes: Partial<Record<RouteKind, LineupSummary>>; partnerId: string | null } ;
  required: string[];
  priority: string[];
  alternatives: Record<string, string[]>;
  phases: Phases;
  formation: string[];
}

export function equipmentFor(d: SeasonData, targets: string[]): { equipId: string; why: string[] }[] {
  const consumers = new Set(d.operators.filter((o) => o.bondIds.some((b) => targets.includes(b))).flatMap((o) => consumerTags(o).map((c) => c.tag)));
  const bondTexts = d.bonds.filter((b) => targets.includes(b.id)).map((b) => b.effect.text ?? '').join(' ');
  return d.equipment.map((e) => {
    const why: string[] = [];
    if (e.themeBondId && targets.includes(e.themeBondId)) why.push(`主题盟约为【${d.bonds.find((b) => b.id === e.themeBondId)?.name}】（解包 giveBondId，语义为推测）`);
    const tags = producerTags((e.effect.base ?? '') + (e.effect.advanced ?? ''));
    for (const t of tags) if (consumers.has(t)) why.push(`产生「${EVENT_TAGS.find((x) => x.id === t)?.label}」，被体系内干员特质用于叠层`);
    if (/元素爆发/.test(e.effect.base ?? '') && /元素/.test(bondTexts)) why.push('增伤条件（元素爆发）与盟约效果一致');
    if (/寒冷|冻结/.test(e.effect.base ?? '') && /寒冷|冻结/.test(bondTexts)) why.push('施加寒冷/冻结，与盟约增伤条件一致');
    if (e.components.base.some((c) => c.kind === 'add_layers')) why.push('装备本身提供盟约层数');
    if (/携带装备/.test(bondTexts)) why.push('盟约效果按携带装备数量增益');
    return { equipId: e.id, why };
  }).filter((x) => x.why.length).sort((a, b) => b.why.length - a.why.length).slice(0, 10);
}

export function bondGuide(d: SeasonData, bondId: string, pairs: PairAnalysis[], calcWidth = 20): BondGuide {
  const b = d.bonds.find((x) => x.id === bondId)!;
  const mine = pairs.filter((p) => p.a === bondId || p.b === bondId).map((p) => ({ ...p, other: p.a === bondId ? p.b : p.a }));
  const kindOf = (id: string) => d.bonds.find((x) => x.id === id)!.kind;
  const fmt = (p: (typeof mine)[number]) => ({ bondId: p.other, grade: p.grade, score: +p.score.toFixed(1), reasons: p.reasons, cautions: p.cautions });
  const bestAdditional = mine.filter((p) => kindOf(p.other) === 'additional' && p.grade !== 'not_recommended').slice(0, 5).map(fmt);
  const bestCore = mine.filter((p) => kindOf(p.other) === 'core' && p.grade !== 'not_recommended').slice(0, 3).map(fmt);
  const rows: StackerRow[] = stackersForBond(d, bondId);
  const stackers = rows.filter((r) => !d.operators.find((o) => o.id === r.opId)!.isSpecial).slice(0, 15).map((r) => ({ opId: r.opId, typical: r.base?.typical ?? 0, floor: r.base?.floor ?? 0, oneShot: r.base?.oneShot ?? 0, ceiling: r.base?.ceiling ?? null, reliability: r.base?.reliability ?? 'fixed', isMember: r.isMember, tier: r.tier }));
  const genericStackers = d.operators.filter((o) => !o.isSpecial && isGenericStacker(o)).map((o) => o.id);
  const strategies = d.strategies.map((s) => ({ s, a: bondAffinities(d, s).find((x) => x.bondId === bondId) }))
    .filter((x) => x.a).sort((x, y) => y.a!.score - x.a!.score).slice(0, 8)
    .map((x) => ({ strategyId: x.s.id, score: x.a!.score, evidence: x.a!.evidence.map((e) => e.text) }));
  const partner = (b.kind === 'core' ? bestAdditional[0]?.bondId : bestCore[0]?.bondId) ?? null;
  let routes: Partial<Record<RouteKind, LineupSummary>> = {};
  let required: string[] = [], priority: string[] = [];
  const alternatives: Record<string, string[]> = {};
  if (b.kind === 'core') {
    const r = guideCalc(d, partner ? [bondId, partner] : [bondId], null, calcWidth);
    routes = routesFrom(r, d);
    const t = routes.theory;
    if (t) {
      required = t.members.filter((m) => m.irreplaceable).map((m) => m.opId);
      priority = t.members.filter((m) => !m.irreplaceable).sort((x, y) => y.marginal - x.marginal).map((m) => m.opId);
      for (const m of t.members) if (m.substituteId) alternatives[m.opId] = [m.substituteId];
    }
  }
  const formation: string[] = [];
  formation.push(`激活：场上 ${b.activation.count} 名不同【${b.name}】干员${b.activation.condition === 'BOARD_AND_DECK' ? '（整备区成员也计入）' : ''}`);
  for (const ms of b.effect.milestones) formation.push(`阶段：${ms.label}`);
  if (b.memberIds.length) formation.push(`成员共 ${b.memberIds.length} 名，1~2 阶 ${b.memberIds.filter((id) => (d.operators.find((o) => o.id === id)?.tier ?? 9) <= 2).length} 名`);
  return {
    bondId, bestAdditional, bestCore, stackers, genericStackers, strategies, equipment: equipmentFor(d, partner ? [bondId, partner] : [bondId]),
    lineup: { routes, partnerId: partner }, required, priority, alternatives,
    phases: phasesFor(d, partner ? [bondId, partner] : [bondId], routes.theory?.opIds), formation,
  };
}

/* ------------------------------------------------------------------ strategy guide */
export interface Evidence { bondId: string | null; text: string }
export interface StrategyRoute {
  coreId: string; partnerId: string | null; affinity: number;
  /** why this core / partner — each line tagged with the bond it is about */
  evidence: Evidence[];
  routes: Partial<Record<RouteKind, LineupSummary>>;
  equipment: { equipId: string; why: string[] }[];
  phases: Phases;
}
export interface CommunityInput { items: { id: string; name: string; bonds: { id: string | null }[]; strategies: { id: string | null }[]; sources: unknown[] }[] }

/** Curated playbooks (data/curated/<s>/guides.json): one per community archetype. */
export interface PlaybookOp { name: string; id: string | null; diy?: boolean; entityId?: string | null; kind?: string; unresolved?: boolean; offRoster?: boolean }
export interface PlaybookInput { items: { id: string; archetypeId: string; name: string; completeness?: string | null; lineups: { stage: string; note?: string | null; operators: PlaybookOp[] }[] }[] }
/** DIY candidates (diy.json): bonds count only when matched by faction (fallback【协防干员】is a C-grade guess). */
export type DiyBonds = Record<string, { name: string; bondIds: string[]; faction: boolean }>;

export interface ArchetypeBonds {
  archetypeId: string;
  guideId: string | null;
  /** where the bond combination came from: the playbook's 成型 lineup, community.bonds (no usable playbook), or nothing */
  source: 'playbook' | 'community' | 'none';
  stage: string | null;
  note: string | null;
  /** op.* / diy.* ids of the playbook stage lineup */
  opIds: string[];
  /** names in the lineup that are not roster/DIY operators (strategy units, unresolved nicknames) */
  extras: string[];
  /** distinct members per bond in that lineup */
  counts: Record<string, number>;
  /** “3不屈3卡西米尔…” counts written in the stage note */
  explicit: { bondId: string; n: number }[];
  /** engine targets, core bonds first */
  bondIds: string[];
  /** bonds named by the playbook / community that are not engine targets, with the reason (never silently dropped) */
  notModelled: { bondId: string; reason: string }[];
}

export interface CommunityVariant {
  name: string;
  archetypeIds: string[];
  guideId: string | null;
  completeness: 'full' | 'partial' | null;
  bondIds: string[];
  bondSource: ArchetypeBonds['source'];
  explicitBonds: { bondId: string; n: number }[];
  notModelled: { bondId: string; reason: string }[];
  sources: number;
  /** the playbook's own 成型 lineup (D, from the curated guide) */
  playbook: { stage: string; opIds: string[]; extras: string[]; note: string | null } | null;
  theory: LineupSummary | null;
  /** engine lineup ∩ playbook lineup (roster operators only) */
  overlap: { shared: string[]; playbookSize: number } | null;
  /** false: the engine's lineup search ignores this strategy (same lineup on every strategy page) */
  strategyModelled: boolean;
  /** playbook operators named in the archetype name, locked into the engine lineup */
  locked: string[];
  notes: string[];
}

/** Engine pick vs community consensus (M2). */
export interface Consensus {
  engineBondIds: string[];
  top: { name: string; archetypeId: string; sources: number; bondIds: string[] } | null;
  agrees: boolean;
  text: string;
}

export interface StrategyGuide {
  strategyId: string;
  /** engine pick vs the community archetype with the most sources */
  consensus?: Consensus | null;
  /** one entry per community archetype (variant) using this strategy, engine lineup for its bonds (D) */
  communityVariants?: CommunityVariant[];
  families: string[];
  generic: boolean;
  /** 'core' = direct core-bond link; 'additional' = only an additional bond links; 'generic' = no link */
  linkLevel: 'core' | 'additional' | 'generic';
  summary: string;
  tips: string[];
  routes: StrategyRoute[];
  notRecommended: { bondId: string; why: string }[];
}

const FAMILY_TIPS: Record<string, string> = {
  economy: '资金类效果：可以更早升级调度中心或多刷新，把节省的资金换成更早成型。',
  refresh: '刷新类效果：配合需要找特定干员凑人数的体系（核心盟约 6 人阶段）价值更高。',
  equipment: '装备类效果：得到的装备优先给体系内的输出组件携带；【维多利亚】只对携带装备的【维多利亚】干员增益。',
  gain_unit: '获得干员类效果：免费补充干员（同盟约或同阶），帮助凑齐体系人数；对所有盟约同样有效，本身不决定体系选择。',
  elite: '精锐类效果：精锐干员会激活【绝技】，并让特质数值翻倍。',
  redeploy: '部署/复活类效果：与“部署时叠层”“被击倒时叠层/召唤”的特质联动。',
  stack_cap: '叠层上限类效果：对“每回合/每场至多叠加”的战斗内叠层干员有效。',
  active_count: '按激活盟约数量增益：倾向多盟约同时激活的阵容（见计算器“多盟约联动”目标）。',
};

const CN_NUM: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const esc = (x: string) => x.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');

/** “3不屈3卡西米尔”“6名维多利亚”“三精准三奥术” in a playbook note → bond counts. Negated ones (“不需要凑六莱塔尼亚”) are skipped. */
export function explicitBondCounts(d: SeasonData, text: string | null | undefined): { bondId: string; n: number }[] {
  if (!text) return [];
  const names = d.bonds.flatMap((b) => [...new Set([b.name, b.name.replace(/干员$/, '')])].map((n) => ({ n, id: b.id }))).sort((a, b) => b.n.length - a.n.length);
  const alt = new RegExp(names.map((x) => esc(x.n)).join('|'), 'g');
  const rx = new RegExp('(?<![0-9])([1-9一二两三四五六七八九])\\s*(?:名|个)?\\s*(' + alt.source + ')', 'g');
  const out: { bondId: string; n: number }[] = [];
  for (const m of text.matchAll(rx)) {
    const pre = text.slice(Math.max(0, (m.index ?? 0) - 4), m.index);
    if (/不|无需|无须|别/.test(pre.replace(alt, ''))) continue; // “3不屈3卡西米尔”: the 不 of 不屈 is not a negation
    const id = names.find((x) => x.n === m[2])!.id;
    if (!out.some((o) => o.bondId === id)) out.push({ bondId: id, n: Number(m[1]) || CN_NUM[m[1]] });
  }
  return out;
}

const MAX_CORE = 2;

/**
 * Bond combination of a community archetype, derived from its curated playbook's 成型 lineup:
 * bonds whose distinct members in that lineup reach the activation count, plus counts written in the stage note.
 * Falls back to community.bonds only when the playbook has no usable lineup.
 */
export function archetypeBonds(d: SeasonData, it: CommunityInput['items'][number], guide: PlaybookInput['items'][number] | undefined, diy: DiyBonds = {}): ArchetypeBonds {
  const bond = new Map(d.bonds.map((b) => [b.id, b]));
  const ops = new Map(d.operators.map((o) => [o.id, o]));
  const communityIds = [...new Set(it.bonds.map((b) => b.id).filter((x): x is string => !!x && bond.has(x)))];
  const resolve = (o: PlaybookOp) => (o.id && ops.has(o.id) ? o.id : o.entityId?.startsWith('diy.') && diy[o.entityId] ? o.entityId : null);
  const stages = guide?.lineups ?? [];
  const stage = [...stages].reverse().find((l) => l.operators.filter(resolve).length >= 2) ?? [...stages].reverse().find((l) => l.operators.some(resolve)) ?? null;
  const opIds = stage ? [...new Set(stage.operators.map(resolve).filter((x): x is string => !!x))] : [];
  const extras = stage ? stage.operators.filter((o) => !resolve(o)).map((o) => o.name) : [];
  const counts: Record<string, number> = {};
  for (const id of opIds) for (const b of ops.get(id)?.bondIds ?? (diy[id]?.faction ? diy[id].bondIds : [])) counts[b] = (counts[b] ?? 0) + 1;
  const note = stage?.note ?? null;
  const explicit = explicitBondCounts(d, note).filter((e) => bond.has(e.bondId));
  const act = (id: string) => bond.get(id)!.activation.count;
  const isCore = (id: string) => bond.get(id)!.kind === 'core';
  const counted = Object.entries(counts).filter(([b, n]) => act(b) >= 2 && n >= act(b)).sort((a, b) => b[1] - a[1]).map(([b]) => b);
  const exIds = explicit.map((e) => e.bondId);
  let source: ArchetypeBonds['source'] = 'playbook';
  let cores = [...new Set([...exIds.filter(isCore), ...counted.filter(isCore)])];
  let adds = [...new Set([...exIds.filter((b) => !isCore(b)), ...counted.filter((b) => !isCore(b))])];
  if (!cores.length && !adds.length) {
    source = communityIds.length ? 'community' : 'none';
    cores = communityIds.filter(isCore); adds = communityIds.filter((b) => !isCore(b));
  }
  const limit = Math.max(4, Math.min(5, exIds.length));
  const ordered = [...cores.slice(0, MAX_CORE), ...adds];
  const bondIds = ordered.slice(0, limit);
  const notModelled: ArchetypeBonds['notModelled'] = [];
  const nm = (b: string, reason: string) => { if (!bondIds.includes(b) && !notModelled.some((x) => x.bondId === b)) notModelled.push({ bondId: b, reason }); };
  for (const b of cores.slice(MAX_CORE)) nm(b, '引擎每个阵容至多计算 ' + MAX_CORE + ' 个核心盟约');
  for (const b of ordered.slice(limit)) nm(b, '超出引擎同时计算的盟约数上限（' + limit + ' 个）' + (counts[b] ? '；原文阵容中有 ' + counts[b] + ' 名' : ''));
  if (source === 'playbook') {
    for (const b of d.bonds) {
      if (b.name.length < 2 || bondIds.includes(b.id) || !note?.includes(b.name.replace(/干员$/, ''))) continue;
      const n = b.name.replace(/干员$/, '');
      const transfer = new RegExp('转(?:职)?(?:成|为)?【?' + esc(n) + '|' + esc(n) + '】?转职').test(note);
      nm(b.id, transfer ? '原文靠转职补足（引擎不模拟转职）；成型阵容中有 ' + (counts[b.id] ?? 0) + ' 名成员' : '原文提及，但成型阵容中只有 ' + (counts[b.id] ?? 0) + ' 名成员（激活需 ' + b.activation.count + ' 名）');
    }
    for (const b of communityIds) nm(b, '社区流派标注了该盟约，但整理攻略的成型阵容中只有 ' + (counts[b] ?? 0) + ' 名成员（激活需 ' + act(b) + ' 名）');
  }
  return { archetypeId: it.id, guideId: guide?.id ?? null, source, stage: stage?.stage ?? null, note, opIds, extras, counts, explicit, bondIds, notModelled };
}

/** One variant per community archetype that uses this strategy; bonds from the archetype's playbook (see archetypeBonds). */
export function communityVariants(d: SeasonData, strategyId: string, community: CommunityInput | null, calcWidth = 20, playbooks: PlaybookInput | null = null, diy: DiyBonds = {}): CommunityVariant[] {
  if (!community) return [];
  const ops = new Map(d.operators.map((o) => [o.id, o]));
  const strat = d.strategies.find((x) => x.id === strategyId);
  const modelled = strategyModelled(strategyId);
  const out: CommunityVariant[] = [];
  for (const it of community.items.filter((x) => x.strategies.some((y) => y.id === strategyId))) {
    const guide = playbooks?.items.find((g) => g.archetypeId === it.id);
    const ab = archetypeBonds(d, it, guide, diy);
    const roster = ab.opIds.filter((id) => ops.has(id));
    const notes: string[] = [];
    // operators named in the archetype name (刷砾机 → 砾) are locked; the strategy initiator's name refers to the strategy
    const locked = roster.filter((id) => { const n = ops.get(id)!.name; return n !== strat?.initiator && it.name.includes(n) && !STRATEGY_UNITS[strategyId]?.includes(n); });
    let targets = ab.bondIds.slice();
    const notModelled = ab.notModelled.slice();
    let theory: LineupSummary | null = null;
    // unit handed out by the strategy is locked by the calculator; it must not use up the (playbook-based) non-member allowance
    const granted = STRATEGY_UNITS[strategyId] ? d.operators.filter((o) => o.name === STRATEGY_UNITS[strategyId]).map((o) => o.id) : [];
    if (targets.length) {
      for (let tries = 0; tries < 4; tries++) {
        const generic = (ids: string[]) => ids.filter((id) => !granted.includes(id) && isGenericFor(ops.get(id)!, targets)).length;
        const maxGeneric = Math.min(2, Math.max(generic(roster), generic(locked))) + granted.filter((id) => isGenericFor(ops.get(id)!, targets)).length;
        const r = guideCalc(d, targets, strategyId, calcWidth, { maxGeneric, locked });
        theory = routesFrom(r, d).theory ?? null;
        if ((theory && theory.feasible) || targets.length <= 1) break;
        const drop = targets[targets.length - 1];
        notModelled.push({ bondId: drop, reason: '引擎在 8 个战场位内无法与其余盟约同时激活，已移出计算' });
        targets = targets.slice(0, -1);
      }
    }
    if (!modelled && theory) notes.push('阵容与所选策略无关（引擎未建模该策略效果），各策略页上同一流派的引擎阵容相同。');
    if (strat?.initiator && it.name.includes(strat.initiator)) {
      const same = d.operators.find((o) => o.name === strat.initiator);
      if (same && (theory?.opIds.includes(same.id) || roster.includes(same.id))) notes.push('流派名中的“' + strat.initiator + '”指策略「' + strat.name + '」（发起人' + strat.initiator + '）；阵容中的【' + strat.initiator + '】是同名干员，与策略无关。');
      else if (same) notes.push('流派名中的“' + strat.initiator + '”指策略「' + strat.name + '」（发起人' + strat.initiator + '），不是同名干员。');
    }
    if (ab.opIds.some((id) => !ops.has(id))) notes.push('原文阵容含自选干员（' + ab.opIds.filter((id) => !ops.has(id)).map((id) => diy[id]?.name ?? id).join('、') + '），引擎阵容不使用自选干员。');
    const shared = theory ? roster.filter((id) => theory!.opIds.includes(id)) : [];
    out.push({
      name: it.name, archetypeIds: [it.id], guideId: ab.guideId, completeness: guide?.completeness === 'full' ? 'full' : guide?.completeness === 'partial' ? 'partial' : null,
      bondIds: targets, bondSource: ab.source, explicitBonds: ab.explicit, notModelled, sources: it.sources.length,
      playbook: ab.stage ? { stage: ab.stage, opIds: ab.opIds, extras: ab.extras, note: ab.note } : null,
      theory, overlap: theory && roster.length ? { shared, playbookSize: roster.length } : null,
      strategyModelled: modelled, locked, notes,
    });
  }
  return out.sort((a, b) => b.sources - a.sources);
}

function consensusFor(d: SeasonData, plan: { coreId: string; partnerId: string | null }[], linkLevel: StrategyGuide['linkLevel'], variants: CommunityVariant[]): Consensus | null {
  const top = variants.find((v) => v.bondIds.length) ?? null;
  if (!top) return null;
  const name = (id: string) => d.bonds.find((b) => b.id === id)?.name ?? id;
  const engineBondIds = plan[0] ? [plan[0].coreId, plan[0].partnerId].filter((x): x is string => !!x) : [];
  const agrees = !!plan[0] && top.bondIds.includes(plan[0].coreId);
  const t = { name: top.name, archetypeId: top.archetypeIds[0], sources: top.sources, bondIds: top.bondIds };
  const comm = '社区来源最多的流派是「' + top.name + '」（' + top.sources + ' 个来源，盟约 ' + top.bondIds.map((b) => '【' + name(b) + '】').join('') + '）';
  let text: string;
  if (!plan[0]) text = '引擎：该策略与盟约没有机制联动，不据此推荐体系；' + comm + '。';
  else if (agrees) text = '引擎首选与社区一致：' + comm + '。';
  else text = (linkLevel === 'additional' && plan[0].partnerId ? '策略只与附加盟约【' + name(plan[0].partnerId) + '】联动，引擎按与它的组合评分首选核心【' + name(plan[0].coreId) + '】' : '引擎按机制联动首选【' + name(plan[0].coreId) + '】') + '；' + comm + '。两者依据不同：引擎只看策略文本与盟约、特质之间的联动，社区的选择还考虑了伤害、经济、实战容错等引擎没有建模的因素。';
  return { engineBondIds, top: t, agrees, text };
}

export function strategyGuide(d: SeasonData, s: Strategy, pairs: PairAnalysis[], calcWidth = 20, community: CommunityInput | null = null, playbooks: PlaybookInput | null = null, diy: DiyBonds = {}): StrategyGuide {
  const prof = profileStrategy(s);
  const aff = bondAffinities(d, s);
  const kind = (id: string) => d.bonds.find((b) => b.id === id)!.kind;
  const name = (id: string) => d.bonds.find((b) => b.id === id)!.name;
  const coreAff = aff.filter((a) => kind(a.bondId) === 'core');
  const addAff = aff.filter((a) => kind(a.bondId) === 'additional');
  const tips = prof.families.map((f) => FAMILY_TIPS[f.id]).filter(Boolean);
  const carrier = grantedCarrier(s);
  if (carrier) {
    const u = d.operators.find((o) => o.name === carrier);
    tips.push(carrier + '是策略赠送的特殊干员' + (u ? '，本身属于' + u.bondIds.map((b) => '【' + (d.bonds.find((x) => x.id === b)?.name ?? b) + '】').join('') : '') + '；它的装备栏只让它自己变强。按“携带装备的成员”增益的盟约（如【维多利亚】）需要先给它转职（如变形同构体）才能吃到这些装备。');
  }
  const pairOf = (a: string, b: string) => pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
  let plan: { coreId: string; partnerId: string | null; affinity: number; evidence: Evidence[] }[] = [];
  let linkLevel: StrategyGuide['linkLevel'];
  let summary: string;
  if (coreAff.length) {
    linkLevel = 'core';
    plan = coreAff.slice(0, 2).map((c) => {
      const ev: Evidence[] = c.evidence.map((e) => ({ bondId: c.bondId, text: e.text }));
      const partner = addAff.map((a) => ({ a, p: pairOf(c.bondId, a.bondId) })).filter((x) => x.p && x.p.grade !== 'not_recommended')
        .sort((x, y) => (y.a.score + y.p!.score) - (x.a.score + x.p!.score))[0];
      if (partner) ev.push(...partner.a.evidence.map((e) => ({ bondId: partner.a.bondId, text: e.text })), { bondId: partner.a.bondId, text: `【${name(c.bondId)}】+【${name(partner.a.bondId)}】组合：${partner.p!.reasons[0] ?? GRADE_SHORT(partner.p!.grade)}` });
      const fb = !partner ? pairs.filter((p) => p.a === c.bondId && kind(p.b) === 'additional' && p.grade !== 'not_recommended')[0] : undefined;
      if (fb) ev.push({ bondId: fb.b, text: `附加盟约按组合评分选择（与策略无直接联动）：${fb.reasons[0] ?? ''}` });
      return { coreId: c.bondId, partnerId: partner?.a.bondId ?? fb?.b ?? null, affinity: c.score, evidence: ev };
    });
    summary = `首选【${name(plan[0].coreId)}】：${coreAff[0].evidence.map((e) => e.text).join('；')}`;
  } else if (addAff.length) {
    linkLevel = 'additional';
    const a = addAff[0];
    const cores = pairs.filter((p) => p.b === a.bondId && p.grade !== 'not_recommended').slice(0, 2);
    plan = cores.map((p) => ({
      coreId: p.a, partnerId: a.bondId, affinity: 0,
      evidence: [...a.evidence.map((e) => ({ bondId: a.bondId, text: e.text })), { bondId: p.a, text: `核心盟约按与【${name(a.bondId)}】的组合评分选择：${p.reasons[0] ?? GRADE_SHORT(p.grade)}` }],
    }));
    summary = `与核心盟约无直接联动；与附加盟约【${name(a.bondId)}】联动：${a.evidence.map((e) => e.text).join('；')}。`;
  } else {
    linkLevel = 'generic';
    summary = '无盟约联动：该策略与任何盟约都没有机制联动，不改变体系选择。按“当前版本推荐体系”或下方社区打法选择核心盟约即可。';
  }
  const routes: StrategyRoute[] = plan.map((c) => {
    const targets = c.partnerId ? [c.coreId, c.partnerId] : [c.coreId];
    const r = guideCalc(d, targets, s.id, calcWidth);
    const routes = routesFrom(r, d);
    return { ...c, routes, equipment: equipmentFor(d, targets), phases: phasesFor(d, targets, routes.theory?.opIds) };
  });
  const notRecommended = plan.length ? pairs.filter((p) => p.a === plan[0].coreId && p.grade === 'not_recommended').slice(0, 5)
    .map((p) => ({ bondId: p.b, why: p.cautions[0] ?? '无联动' })) : [];
  const communityVariantsOut = communityVariants(d, s.id, community, calcWidth, playbooks, diy);
  return { strategyId: s.id, families: prof.families.map((f) => f.label), generic: linkLevel === 'generic', linkLevel, summary, tips, routes, notRecommended, consensus: consensusFor(d, plan, linkLevel, communityVariantsOut), communityVariants: communityVariantsOut };
}

const GRADE_SHORT = (g: PairAnalysis['grade']) => ({ S: 'S 级组合', A: 'A 级组合', B: 'B 级组合', C: 'C 级组合', conditional: '特定条件成立', not_recommended: '无联动' })[g];

/* ------------------------------------------------------------------ operator advice */
export interface OperatorAdvice {
  opId: string;
  roles: Role[];
  stacks: { bondId: string; typical: number; floor: number; oneShot: number; ceiling: number | null; reliability: string }[];
  stacksElite: { bondId: string; typical: number; oneShot: number }[];
  combos: { a: string; b: string; grade: PairAnalysis['grade']; how: string }[];
  strategies: { strategyId: string; why: string }[];
  alternatives: { opId: string; why: string }[];
  irreplaceable: { value: boolean; why: string };
  /** interaction units (阿米娅/铃兰/华法琳/塞雷娅/帕拉斯…): best units to stand in front of / behind */
  partners: { opId: string; role: 'front' | 'behind'; gain: number; why: string }[];
  priceNote: string | null;
}

export function operatorAdvice(d: SeasonData, op: Operator, pairs: PairAnalysis[]): OperatorAdvice {
  const ctx = defaultContext(d);
  const sb = operatorStacking(op, false, ctx), se = operatorStacking(op, true, ctx);
  const stacks = Object.entries(sb.byBond).map(([bondId, v]) => ({ bondId, typical: v.typical, floor: v.floor, oneShot: v.oneShot, ceiling: v.ceiling, reliability: v.reliability }));
  const stacksElite = Object.entries(se.byBond).map(([bondId, v]) => ({ bondId, typical: v.typical, oneShot: v.oneShot }));
  const combos = pairs.filter((p) => p.grade !== 'not_recommended' && (p.sharedOpIds.includes(op.id) || p.crossStackers.some((c) => c.opId === op.id) || p.links.some((l) => l.producer.id === op.id || l.consumer.id === op.id)))
    .slice(0, 8).map((p) => ({ a: p.a, b: p.b, grade: p.grade, how: p.sharedOpIds.includes(op.id) ? '同时属于两盟约' : p.crossStackers.some((c) => c.opId === op.id) ? '为两盟约叠层' : '事件联动的一端' }));
  const strategies: OperatorAdvice['strategies'] = [];
  for (const s of d.strategies) {
    const prof = profileStrategy(s);
    if (s.operatorRefIds.includes(op.id)) { strategies.push({ strategyId: s.id, why: '策略文本点名该干员' }); continue; }
    const cons = consumerTags(op).map((c) => c.tag).filter((t) => prof.producer.includes(t));
    if (cons.length) { strategies.push({ strategyId: s.id, why: `策略产生「${EVENT_TAGS.find((x) => x.id === cons[0])?.label}」，该干员特质以此叠层` }); continue; }
    if (prof.families.some((f) => f.id === 'on_gain') && op.trait.components.base.some((c) => c.triggers.includes('on_gain') && c.kind === 'add_layers')) strategies.push({ strategyId: s.id, why: '策略可额外触发“获得时”特质' });
    else if (prof.families.some((f) => f.id === 'prep_end') && op.trait.components.base.some((c) => c.triggers.includes('prep_end') && c.kind === 'add_layers')) strategies.push({ strategyId: s.id, why: '策略可让“休整期结束时”特质额外触发' });
    else if (prof.families.some((f) => f.id === 'all_bonds') && op.bondIds.length >= 3) strategies.push({ strategyId: s.id, why: '三盟约干员：对其使用可一次推进 3 个盟约' });
  }
  // alternatives: share a bond and push the same bond with ≥50% of this op's typical, or same component kinds
  const mainBond = stacks.sort((a, b) => b.typical + b.oneShot / 4 - (a.typical + a.oneShot / 4))[0]?.bondId;
  const alternatives: OperatorAdvice['alternatives'] = [];
  if (mainBond) {
    const mine = (sb.byBond[mainBond]?.typical ?? 0) + (sb.byBond[mainBond]?.oneShot ?? 0) / 4;
    for (const r of stackersForBond(d, mainBond)) {
      if (r.opId === op.id) continue;
      const v = (r.base?.typical ?? 0) + (r.base?.oneShot ?? 0) / 4;
      if (v >= mine * 0.5) alternatives.push({ opId: r.opId, why: `同为【${d.bonds.find((b) => b.id === mainBond)?.name}】叠层（${v.toFixed(1)} vs ${mine.toFixed(1)}）` });
    }
  } else {
    const kinds = new Set(op.trait.components.base.map((c) => c.kind));
    for (const o of d.operators) if (o.id !== op.id && !o.isSpecial && o.bondIds.some((b) => op.bondIds.includes(b)) && o.trait.components.base.some((c) => kinds.has(c.kind)))
      alternatives.push({ opId: o.id, why: '同盟约且特质类型相同' });
  }
  const unique = op.trait.components.base.filter((c) => ['copy_trait', 'retrigger_on_gain', 'stack_amount_modifier', 'bond_enhance', 'grant_trait', 'board_size'].includes(c.kind));
  const irreplaceable = unique.length
    ? { value: true, why: `特质类型独有：${unique.map((c) => c.raw).join('；')}` }
    : alternatives.length ? { value: false, why: `有 ${alternatives.length} 名可替代干员` } : { value: true, why: '没有找到提供同类效果的同盟约干员' };
  const partners = isInteractionUnit(op) ? bestPartners(op, d.operators, ctx) : [];
  return { opId: op.id, roles: operatorRoles(op), stacks, stacksElite, combos, strategies: strategies.slice(0, 10), alternatives: alternatives.slice(0, 6), irreplaceable, partners, priceNote: op.states.base.price?.note ?? null };
}

/* ------------------------------------------------------------------ equipment reverse */
export interface EquipmentAdvice { equipId: string; bonds: { bondId: string; why: string }[]; producers: string[]; carriers: string[]; strategies: string[] }
export function equipmentAdvice(d: SeasonData, e: Equipment): EquipmentAdvice {
  const bonds: EquipmentAdvice['bonds'] = [];
  for (const b of d.bonds) {
    const why = equipmentFor(d, [b.id]).find((x) => x.equipId === e.id)?.why.filter((w) => !w.startsWith('装备本身提供'));
    if (why?.length) bonds.push({ bondId: b.id, why: why.join('；') });
  }
  const producers = d.operators.filter((o) => o.equipmentRefIds.includes(e.id)).map((o) => o.id);
  const carrierBond = e.themeBondId ?? bonds[0]?.bondId;
  const carriers = carrierBond ? d.operators.filter((o) => !o.isSpecial && o.bondIds.includes(carrierBond) && operatorRoles(o).includes('carry')).sort((a, b) => b.tier - a.tier).slice(0, 5).map((o) => o.id) : [];
  const strategies = d.strategies.filter((s) => s.equipmentRefIds.includes(e.id) || (/装备/.test(s.effect) && profileStrategy(s).families.some((f) => f.id === 'equipment'))).map((s) => s.id);
  return { equipId: e.id, bonds: bonds.slice(0, 6), producers, carriers, strategies };
}

/* ------------------------------------------------------------------ stacking overview (P3 deliverable) */
export interface StackingOverview {
  fastestPerBond: Record<string, string[]>;
  multiBond: { opId: string; bondIds: string[]; total: number }[];
  lowCost: { opId: string; bondId: string; typical: number; oneShot: number; tier: number }[];
  highEfficiency: { opId: string; bondId: string; typical: number; reliability: string }[];
  lateBurst: { opId: string; why: string }[];
  steadiest: { opId: string; bondId: string; floor: number }[];
}

export function stackingOverview(d: SeasonData): StackingOverview {
  const ctx = defaultContext(d);
  const fastestPerBond: StackingOverview['fastestPerBond'] = {};
  for (const b of d.bonds) fastestPerBond[b.id] = stackersForBond(d, b.id).filter((r) => !d.operators.find((o) => o.id === r.opId)!.isSpecial).slice(0, 5).map((r) => r.opId);
  const rows = d.operators.filter((o) => !o.isSpecial).map((o) => ({ o, s: operatorStacking(o, false, ctx) }));
  const multiBond = rows.map(({ o, s }) => {
    const explicit = Object.entries(s.byBond).filter(([b]) => o.trait.components.base.some((c) => c.target?.mode === 'explicit' && c.target.bondIds.includes(b)));
    return { opId: o.id, bondIds: explicit.map(([b]) => b), total: explicit.reduce((x, [, v]) => x + v.typical + v.oneShot / 4, 0) };
  }).filter((x) => x.bondIds.length >= 2).sort((a, b) => b.total - a.total).slice(0, 15);
  const flat = rows.flatMap(({ o, s }) => Object.entries(s.byBond).map(([bondId, v]) => ({ o, bondId, v })));
  const lowCost = flat.filter((x) => x.o.tier <= 2).sort((a, b) => b.v.typical + b.v.oneShot / 4 - (a.v.typical + a.v.oneShot / 4)).slice(0, 15)
    .map((x) => ({ opId: x.o.id, bondId: x.bondId, typical: x.v.typical, oneShot: x.v.oneShot, tier: x.o.tier }));
  const highEfficiency = flat.sort((a, b) => b.v.typical - a.v.typical).slice(0, 15).map((x) => ({ opId: x.o.id, bondId: x.bondId, typical: x.v.typical, reliability: x.v.reliability }));
  const steadiest = flat.filter((x) => x.v.floor > 0).sort((a, b) => b.v.floor - a.v.floor).slice(0, 15).map((x) => ({ opId: x.o.id, bondId: x.bondId, floor: x.v.floor }));
  const lateBurst = d.operators.filter((o) => !o.isSpecial && o.trait.components.base.some((c) => c.kind.startsWith('scale_') || c.kind === 'stack_cap_modifier' || c.kind === 'stack_amount_modifier'))
    .map((o) => ({ opId: o.id, why: o.trait.components.base.find((c) => c.kind.startsWith('scale_') || c.kind.startsWith('stack_'))!.raw }));
  return { fastestPerBond, multiBond, lowCost, highEfficiency, lateBurst, steadiest };
}

export { analyzeAllPairs };