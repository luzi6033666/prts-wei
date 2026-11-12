/**
 * P6 lineup calculator.
 * Algorithm (explainable, deterministic):
 *  1. Candidate set: allowed operators that are members of a target bond, explicitly stack a target bond,
 *     have relative/generic stacking, or are locked. (Others cannot change any computed metric.)
 *  2. For each objective run a beam search over combinations (width W, depth = board size) using the
 *     objective score plus an activation-progress heuristic; collect all complete lineups.
 *  3. Evaluate every lineup on the same metric vector; return the Pareto front and the best lineup per objective.
 *  4. Explain: marginal contribution of each member, best substitute per member, and for strong excluded
 *     candidates the best swap delta.
 * Hard constraint: target bonds must be active (otherwise lineup is marked infeasible and ranked after feasible ones).
 * Limits (stated in output): no damage simulation; positional traits assume best arrangement; elite state only if listed.
 */
import type { SeasonData, Operator, Strategy, Equipment } from '@/lib/schema';
import { computeActivation, type BondState } from './activation';
import { DEFAULT_ASSUMPTIONS, type Assumptions } from './assumptions';
import { defaultContext, operatorStacking, estimateComponent, type StackContext } from './stacking';
import { operatorRoles, isGenericStacker, type Role } from './roles';

export type Objective = 'overall' | 'fastest_stacking' | 'lowest_cost' | 'easiest' | 'power' | 'multi_bond' | 'full_bond';
export const OBJECTIVES: { id: Objective; label: string; desc: string }[] = [
  { id: 'overall', label: '综合最优', desc: '叠层、成本、成型难度、激活数的加权和（权重见算法说明）' },
  { id: 'fastest_stacking', label: '叠层最快', desc: '目标盟约每回合典型叠层 + 一次性层数折算' },
  { id: 'lowest_cost', label: '成本最低', desc: '购买总资金最少（满足目标盟约激活）' },
  { id: 'easiest', label: '最容易成型', desc: '高阶（≥5 阶）干员最少、最高阶最低' },
  { id: 'power', label: '战斗力最高（代理）', desc: '代理指标：阶级总和 + 达成的盟约阶段数 + 激活盟约数；不是伤害计算' },
  { id: 'multi_bond', label: '多盟约联动最强', desc: '激活盟约数量、多盟约干员数量' },
  { id: 'full_bond', label: '满编阶段优先', desc: '优先达成目标盟约的高阶段效果（如 6 名不同成员），其次叠层' },
];

export interface CalcInput {
  targetBondIds: string[];
  pool?: string[];
  locked?: string[];
  excluded?: string[];
  strategyIds?: string[];
  equipmentIds?: string[];
  boardSize?: number;
  eliteIds?: string[];
  targetLayers?: Record<string, number>;
  maxTier?: number;
  assumptions?: Partial<Assumptions>;
  beamWidth?: number;
  /** 调和 +1 also counts toward later phases (unknown; default false) */
  maniCountsForPhases?: boolean;
}

export interface LineupMetrics {
  feasible: boolean;
  missing: { bondId: string; missing: number }[];
  activeBondIds: string[];
  activeCount: number;
  milestones: { bondId: string; phase: number }[];
  stackTypical: number;
  stackFloor: number;
  stackCeiling: number | null;
  oneShot: number;
  perBond: Record<string, { typical: number; floor: number; oneShot: number }>;
  roundsToTarget: Record<string, number | null>;
  cost: number;
  maxTier: number;
  highTierCount: number;
  power: number;
  multiBondOps: number;
  bondStates?: BondState[];
}

export interface MemberExplain {
  opId: string;
  roles: Role[];
  activates: string[];
  stack: Record<string, number>;
  marginal: number;
  substitute: { opId: string; delta: number } | null;
  irreplaceable: boolean;
  /** removing this member makes a target bond inactive */
  breaksActivation: boolean;
  notes: string[];
}

export interface Lineup {
  key: string;
  opIds: string[];
  metrics: LineupMetrics;
  bondStates: BondState[];
  scores: Record<Objective, number>;
  members?: MemberExplain[];
  excludedWhy?: { opId: string; bestSwapOut: string | null; delta: number; reason: string }[];
  conflicts: string[];
  notes: string[];
}

export interface CalcResult {
  input: Required<Pick<CalcInput, 'targetBondIds' | 'boardSize'>> & { assumptions: Assumptions };
  candidates: string[];
  best: Record<Objective, Lineup | null>;
  pareto: Lineup[];
  evaluated: number;
  limitations: string[];
  extraSources: { kind: 'strategy' | 'equipment'; id: string; name: string; bondIds: string[]; oneShot: number; typical: number; note: string }[];
  infeasibleReason?: string;
}

interface Prepared {
  d: SeasonData;
  ops: Map<string, Operator>;
  targets: string[];
  primary: string | undefined;
  board: number;
  elite: Set<string>;
  a: Assumptions;
  input: CalcInput;
  strategies: Strategy[];
  equipment: Equipment[];
}

export const LIMITATIONS = [
  '不进行伤害或战斗模拟；“战斗力”为代理指标（阶级、阶段效果、激活盟约数），只用于排序。',
  '位置类特质（身前/身后一格、同一行）假设可以排到收益最大的位置。',
  '条件触发类叠层（击倒、冻结、恐惧、元素爆发等）按“上限 × 达成比例”估算，比例为可调假设。',
  '技能类叠层按自然回复技力模型估算开启次数，攻击/受击回复技力的技能为近似值。',
  '加算/乘算等属性公式不参与本计算；本计算只处理盟约激活与层数。',
  '【调和】激活人数+1 的作用范围、投资人 100 层后的 3 次触发等按文本最直接的解释处理，详见机制研究页。',
];

function prepare(d: SeasonData, input: CalcInput): Prepared {
  return {
    d, ops: new Map(d.operators.map((o) => [o.id, o])), targets: input.targetBondIds, primary: input.targetBondIds[0],
    board: input.boardSize ?? d.season.constants.maxBoard ?? 8, elite: new Set(input.eliteIds ?? []),
    a: { ...DEFAULT_ASSUMPTIONS, ...(input.assumptions ?? {}) }, input,
    strategies: d.strategies.filter((s) => input.strategyIds?.includes(s.id)),
    equipment: d.equipment.filter((e) => input.equipmentIds?.includes(e.id)),
  };
}

export function candidateIds(d: SeasonData, input: CalcInput): string[] {
  const allowed = new Set(input.pool ?? d.operators.filter((o) => !o.isSpecial).map((o) => o.id));
  for (const l of input.locked ?? []) allowed.add(l);
  for (const x of input.excluded ?? []) allowed.delete(x);
  const t = new Set(input.targetBondIds);
  const ctx = defaultContext(d);
  const out: string[] = [];
  for (const o of d.operators) {
    if (!allowed.has(o.id)) continue;
    if (input.maxTier && o.tier > input.maxTier && !(input.locked ?? []).includes(o.id)) continue;
    const member = o.bondIds.some((b) => t.has(b));
    const s = operatorStacking(o, false, ctx);
    const stacks = Object.keys(s.byBond).some((b) => t.has(b));
    const rel = o.trait.components.base.some((c) => c.target && ['self_and_front', 'self_and_behind'].includes(c.target.mode));
    if (member || stacks || rel || isGenericStacker(o) || (input.locked ?? []).includes(o.id)) out.push(o.id);
  }
  return out;
}

export function evaluate(p: Prepared, opIds: string[]): Lineup {
  const board = opIds.map((id) => p.ops.get(id)!);
  const bondStates = computeActivation({ board, bonds: p.d.bonds, elite: p.elite, maniCountsForPhases: p.input.maniCountsForPhases });
  const active = new Set(bondStates.filter((s) => s.active).map((s) => s.bondId));
  const t = p.targets;
  const investor = active.has('bond.investShip') ? 2 : 1;
  const bestNeighbor = (self: string) => {
    let best: string | undefined, score = -1;
    for (const id of opIds) if (id !== self) {
      const sc = p.ops.get(id)!.bondIds.filter((b) => t.includes(b) && active.has(b)).length;
      if (sc > score) { score = sc; best = id; }
    }
    return best;
  };
  const ctx: StackContext = {
    ...defaultContext(p.d), activeBondIds: active, board: opIds, assumptions: p.a, investorMultiplier: investor,
    mostLayersBondId: p.primary, frontOf: bestNeighbor, behindOf: bestNeighbor,
  };
  const perBond: LineupMetrics['perBond'] = Object.fromEntries(t.map((b) => [b, { typical: 0, floor: 0, oneShot: 0 }]));
  let ceiling: number | null = 0;
  for (const o of board) {
    const s = operatorStacking(o, p.elite.has(o.id), ctx);
    for (const [b, v] of Object.entries(s.byBond)) {
      if (!perBond[b]) continue;
      perBond[b].typical += v.typical; perBond[b].floor += v.floor; perBond[b].oneShot += v.oneShot;
      ceiling = ceiling == null || v.ceiling == null ? null : ceiling + v.ceiling;
    }
  }
  // equipment carried by a member of the primary target (assumption)
  for (const e of p.equipment) for (const c of e.components.base) {
    const carrier = board.find((o) => p.primary && o.bondIds.includes(p.primary)) ?? board[0];
    if (!carrier) break;
    for (const est of estimateComponent(c, carrier, false, ctx)) if (perBond[est.bondId]) {
      perBond[est.bondId].typical += est.typical; perBond[est.bondId].oneShot += est.oneShot; perBond[est.bondId].floor += est.floor;
    }
  }
  const sum = (k: 'typical' | 'floor' | 'oneShot') => Object.values(perBond).reduce((s, v) => s + v[k], 0);
  const missing = bondStates.filter((s) => t.includes(s.bondId) && !s.active).map((s) => ({ bondId: s.bondId, missing: s.missing || (s.note ? 1 : 0) }));
  const milestones = bondStates.flatMap((s) => s.phaseReached.slice(1).map((ph) => ({ bondId: s.bondId, phase: ph })));
  const roundsToTarget: LineupMetrics['roundsToTarget'] = {};
  for (const b of t) {
    const goal = p.input.targetLayers?.[b];
    if (goal == null) continue;
    const rate = perBond[b].typical;
    const left = Math.max(0, goal - perBond[b].oneShot);
    roundsToTarget[b] = left === 0 ? 0 : rate > 0 ? Math.ceil(left / rate) : null;
  }
  const price = (o: Operator) => (o.states.base.price?.buy ?? o.tier) * (p.elite.has(o.id) ? (o.states.elite.upgradeFrom ?? 3) : 1);
  const metrics: LineupMetrics = {
    feasible: missing.length === 0, missing,
    activeBondIds: [...active], activeCount: active.size, milestones,
    stackTypical: sum('typical'), stackFloor: sum('floor'), stackCeiling: ceiling, oneShot: sum('oneShot'),
    perBond, roundsToTarget,
    cost: board.reduce((s, o) => s + price(o), 0),
    maxTier: Math.max(0, ...board.map((o) => o.tier)),
    highTierCount: board.filter((o) => o.tier >= 5).length,
    power: board.reduce((s, o) => s + o.tier, 0) + 3 * milestones.length + active.size,
    multiBondOps: board.filter((o) => o.bondIds.filter((b) => active.has(b)).length >= 2).length,
    bondStates,
  };
  const conflicts: string[] = [];
  const solo = bondStates.find((s) => s.bondId === 'bond.soloShip');
  if (solo && solo.count > 1) conflicts.push('多名【独行】干员同时在场，【独行】失效');
  if (board.some((o) => o.bondIds.includes('bond.egirShip')) && active.has('bond.egirShip')) conflicts.push('【阿戈尔】战斗开始时会吞噬身前一格干员（5000 物理伤害），需安排站位');
  const notes: string[] = [];
  if (board.some((o) => o.trait.components.base.some((c) => c.target && ['self_and_front', 'self_and_behind'].includes(c.target.mode)))) notes.push('含“身前/身后一格”类特质：已假设排到收益最大的位置');
  if (investor > 1) notes.push('【投资人】已激活：“获得时”类特质按触发 2 次计算');
  return { key: [...opIds].sort().join(','), opIds, metrics, bondStates, scores: scoreAll(metrics, p), conflicts, notes };
}

/** Weights are part of the documented algorithm (methodology page). */
export const WEIGHTS = {
  primaryLayer: 1.0, partnerLayer: 0.6, floor: 0.5, cost: 0.3, highTier: 1.5, activeBond: 1.0,
  corePhase: 25, additionalPhase: 8, partnerFactor: 0.6, depthPerMember: 2, otherPhase: 3,
};

function depthScore(m: LineupMetrics, p: Prepared) {
  let s = 0;
  for (const st of m.bondStates ?? []) {
    if (!p.targets.includes(st.bondId)) continue;
    const later = st.phaseReached.length > 1 ? st.phaseReached.length - 1 : 0;
    const f = st.bondId === p.primary ? 1 : WEIGHTS.partnerFactor;
    s += later * (st.kind === 'core' ? WEIGHTS.corePhase : WEIGHTS.additionalPhase) * f;
    if (st.active) s += Math.max(0, Math.min(st.distinct, (st.nextPhase ?? st.distinct)) - st.required) * WEIGHTS.depthPerMember * f;
  }
  const other = m.milestones.filter((x) => !p.targets.includes(x.bondId)).length;
  return s + other * WEIGHTS.otherPhase;
}

function scoreAll(m: LineupMetrics, p: Prepared): Record<Objective, number> {
  const infeasible = m.feasible ? 0 : -1000 - 100 * m.missing.reduce((s, x) => s + x.missing, 0);
  const layer = (b: string) => (m.perBond[b]?.typical ?? 0) + (m.perBond[b]?.oneShot ?? 0) / 5;
  const stack = p.targets.reduce((s, b, i) => s + layer(b) * (i === 0 ? WEIGHTS.primaryLayer : WEIGHTS.partnerLayer), 0);
  const depth = depthScore(m, p);
  const amiya = p.strategies.some((s) => s.id === 'strat.band_amiya');
  return {
    overall: infeasible + stack + m.stackFloor * WEIGHTS.floor - m.cost * WEIGHTS.cost - m.highTierCount * WEIGHTS.highTier + m.activeCount * WEIGHTS.activeBond + depth,
    fastest_stacking: infeasible + stack + m.stackFloor * 0.25,
    lowest_cost: infeasible - m.cost + stack * 0.01,
    easiest: infeasible - m.highTierCount * 5 - m.maxTier * 2 - m.cost * 0.2 + stack * 0.01,
    power: infeasible + m.power + depth + stack * 0.01,
    full_bond: infeasible + depth * 4 + stack * 0.2 - m.cost * 0.05,
    multi_bond: infeasible + m.activeCount * 3 + m.multiBondOps + (amiya && m.activeCount >= 5 ? 6 : amiya && m.activeCount >= 3 ? 3 : 0) + stack * 0.01,
  };
}

function heuristic(l: Lineup, obj: Objective) {
  const miss = l.metrics.missing.reduce((s, x) => s + x.missing, 0);
  return l.scores[obj] + (l.metrics.feasible ? 0 : 1000 + 100 * (miss === 0 ? 0 : miss) - 60 * miss);
}

function beam(p: Prepared, cands: string[], obj: Objective, width: number, seen: Map<string, Lineup>): Lineup[] {
  const locked = (p.input.locked ?? []).filter((x) => p.ops.has(x)).slice(0, p.board);
  let layer: string[][] = [locked];
  const get = (ids: string[]) => {
    const k = [...ids].sort().join(',');
    let l = seen.get(k); if (!l) { l = evaluate(p, ids); seen.set(k, l); }
    return l;
  };
  for (let depth = locked.length; depth < Math.min(p.board, cands.length + locked.length); depth++) {
    const next = new Map<string, string[]>();
    for (const ids of layer) for (const c of cands) {
      if (ids.includes(c)) continue;
      const n = [...ids, c]; const k = [...n].sort().join(',');
      if (!next.has(k)) next.set(k, n);
    }
    layer = [...next.values()].map((ids) => ({ ids, l: get(ids) }))
      .sort((x, y) => heuristic(y.l, obj) - heuristic(x.l, obj)).slice(0, width).map((x) => x.ids);
    if (!layer.length) break;
  }
  return layer.map(get);
}

const VEC = (m: LineupMetrics) => [m.stackTypical + m.oneShot / 5, -m.cost, -(m.highTierCount * 10 + m.maxTier), m.power, m.activeCount];
function dominates(a: number[], b: number[]) { return a.every((x, i) => x >= b[i]) && a.some((x, i) => x > b[i]); }

export function explain(p: Prepared, l: Lineup, cands: string[], obj: Objective): Lineup {
  const base = l.scores[obj];
  const members: MemberExplain[] = l.opIds.map((id) => {
    const o = p.ops.get(id)!;
    const without = evaluate(p, l.opIds.filter((x) => x !== id));
    let sub: { opId: string; delta: number } | null = null;
    for (const c of cands) {
      if (l.opIds.includes(c)) continue;
      const alt = evaluate(p, l.opIds.map((x) => (x === id ? c : x)));
      const delta = alt.scores[obj] - base;
      if (alt.metrics.feasible && (!sub || delta > sub.delta)) sub = { opId: c, delta };
    }
    const ctx: StackContext = { ...defaultContext(p.d), activeBondIds: new Set(l.metrics.activeBondIds), board: l.opIds, assumptions: p.a, investorMultiplier: l.metrics.activeBondIds.includes('bond.investShip') ? 2 : 1, mostLayersBondId: p.primary };
    const st = operatorStacking(o, p.elite.has(id), ctx);
    return {
      opId: id, roles: operatorRoles(o, p.targets),
      activates: o.bondIds.filter((b) => l.metrics.activeBondIds.includes(b)),
      stack: Object.fromEntries(Object.entries(st.byBond).filter(([b]) => p.targets.includes(b)).map(([b, v]) => [b, +(v.typical + v.oneShot / 5).toFixed(2)])),
      marginal: +(without.metrics.feasible || !l.metrics.feasible ? base - without.scores[obj] : base - without.scores[obj] - 1000).toFixed(2),
      substitute: sub ? { opId: sub.opId, delta: +sub.delta.toFixed(2) } : null,
      irreplaceable: !without.metrics.feasible && !sub,
      breaksActivation: l.metrics.feasible && !without.metrics.feasible,
      notes: st.estimates.filter((e) => p.targets.includes(e.bondId)).flatMap((e) => e.notes).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3),
    };
  });
  const excludedWhy = cands.filter((c) => !l.opIds.includes(c)).map((c) => {
    let best: { out: string | null; delta: number } = { out: null, delta: -Infinity };
    for (const m of l.opIds) {
      const alt = evaluate(p, l.opIds.map((x) => (x === m ? c : x)));
      const delta = alt.scores[obj] - base;
      if (delta > best.delta) best = { out: m, delta };
    }
    const o = p.ops.get(c)!;
    const reason = best.delta > 0 ? '换入后得分更高，但束搜索未选中（可尝试）' :
      isGenericStacker(o) && best.delta > -500 ? `泛用叠层干员，但在此阵容中收益低于现有成员（最好情况 ${best.delta.toFixed(1)}）` :
      !o.bondIds.some((b) => p.targets.includes(b)) && !p.targets.some((t) => operatorStacking(o, false, defaultContext(p.d)).byBond[t]) ? '不属于目标盟约，也不为目标盟约叠层' :
      best.delta < -500 ? '换入会导致目标盟约无法激活' : `替换任一成员都会降低得分（最好情况 ${best.delta.toFixed(1)}）`;
    return { opId: c, bestSwapOut: best.out, delta: +best.delta.toFixed(2), reason };
  }).sort((x, y) => y.delta - x.delta).slice(0, 6);
  return { ...l, members, excludedWhy };
}

export function calculate(d: SeasonData, input: CalcInput): CalcResult {
  const p = prepare(d, input);
  const cands = candidateIds(d, input);
  const width = input.beamWidth ?? 40;
  const seen = new Map<string, Lineup>();
  const finals = new Map<string, Lineup>();
  if (p.targets.length && cands.length) for (const o of OBJECTIVES) for (const l of beam(p, cands, o.id, width, seen)) finals.set(l.key, l);
  const all = [...finals.values()].filter((l) => l.opIds.length > 0);
  const best = {} as Record<Objective, Lineup | null>;
  for (const o of OBJECTIVES) {
    const top = all.slice().sort((x, y) => y.scores[o.id] - x.scores[o.id])[0];
    best[o.id] = top ? explain(p, top, cands, o.id) : null;
  }
  const feas = all.filter((l) => l.metrics.feasible);
  const pool = feas.length ? feas : all;
  const pareto = pool.filter((l) => !pool.some((x) => x !== l && dominates(VEC(x.metrics), VEC(l.metrics))))
    .sort((x, y) => y.scores.overall - x.scores.overall).slice(0, 12);
  const extraSources: CalcResult['extraSources'] = [];
  for (const s of p.strategies) for (const c of s.components) if (c.kind === 'add_layers')
    extraSources.push({ kind: 'strategy', id: s.id, name: s.name, bondIds: c.target?.bondIds ?? [], oneShot: c.amount?.kind === 'fixed' ? c.amount.value : 0, typical: 0, note: c.raw });
  for (const e of p.equipment) for (const c of e.components.base) if (c.kind === 'add_layers')
    extraSources.push({ kind: 'equipment', id: e.id, name: e.name, bondIds: c.target?.bondIds ?? [], oneShot: 0, typical: 0, note: '已按“由主目标盟约成员携带”计入阵容叠层：' + c.raw });
  let infeasibleReason: string | undefined;
  if (!feas.length && all.length) {
    const m = all.sort((x, y) => y.scores.overall - x.scores.overall)[0].metrics.missing;
    infeasibleReason = '在当前可用干员与战场位下无法同时激活全部目标盟约：' + m.map((x) => `${d.bonds.find((b) => b.id === x.bondId)?.name} 还差 ${x.missing} 名`).join('，');
  }
  if (!cands.length) infeasibleReason = '没有可用的候选干员（检查已拥有干员与目标盟约）';
  return { input: { targetBondIds: p.targets, boardSize: p.board, assumptions: p.a }, candidates: cands, best, pareto, evaluated: seen.size, limitations: LIMITATIONS, extraSources, infeasibleReason };
}