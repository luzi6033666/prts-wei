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
import { planPositions, isInteractionUnit } from './positional';
import { withDiy, isDiyId, type CalcData, type DiyCandidate } from './diy';
import { bondLevelLayers } from './bondEffects';

export type Objective = 'overall' | 'fastest_stacking' | 'lowest_cost' | 'easiest' | 'power' | 'multi_bond' | 'full_bond';
export const OBJECTIVES: { id: Objective; label: string; desc: string }[] = [
  { id: 'overall', label: '综合最优', desc: '叠层、成本、成型难度、激活数的加权和（权重见算法说明）' },
  { id: 'fastest_stacking', label: '叠层最快', desc: '目标盟约每回合典型叠层 + 一次性层数折算' },
  { id: 'lowest_cost', label: '成本最低', desc: '购买总资金最少（满足目标盟约激活）' },
  { id: 'easiest', label: '最容易成型', desc: '高阶（≥5 阶）干员最少、最高阶最低' },
  { id: 'power', label: '战斗力最高（代理）', desc: '按阶级总和 + 达成的盟约阶段数 + 激活盟约数估算，不计伤害' },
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
  /** target bonds must be activated by distinct real members (调和 bonus not counted) */
  requireRealActivation?: boolean;
  /** max units that are not target members (generic stackers / interaction units / 调和) */
  maxGeneric?: number;
  /** 自选（DIY）干员 id（'diy.*'，见 diy.ts）；按 diy 规则每阶截断，选中即视为可用 */
  diyIds?: string[];
  /** 变形同构体 转职: the operator carries 变形同构体 + the bond's equipment and counts as a member of bondId (locks it on board) */
  conversions?: Conversion[];
}

export interface Conversion { opId: string; bondId: string }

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
  /** battle = the part of typical gained inside the battle (none of it in the 领袖轮) */
  perBond: Record<string, { typical: number; floor: number; oneShot: number; battle: number }>;
  roundsToTarget: Record<string, number | null>;
  cost: number;
  maxTier: number;
  highTierCount: number;
  power: number;
  multiBondOps: number;
  /** board units receiving the target bonds' effects (members), weighted primary 1 / partner 0.6 */
  beneficiaries: number;
  /** units picked only for stacking/interaction (not target members) */
  genericCount: number;
  /** units handed out by the selected strategy (strategyUnits); bought for 0 and excluded from cost */
  grantedIds: string[];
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
  pairs?: { back: string; front: string; gain: number; why: string[] }[];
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
  /** 自选干员：实际计入的与因规则被丢弃的 */
  diy?: { used: string[]; dropped: { id: string; reason: string }[] };
  /** 变形同构体 conversions applied, with the equipment that has to be carried together with it */
  conversions?: (Conversion & { equipId: string | null })[];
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
  diyKept: DiyCandidate[];
  diyDropped: { id: string; reason: string }[];
  /** strategy-granted units (cost 0) */
  granted: Set<string>;
}

export const LIMITATIONS = [
  '不做伤害或战斗模拟。“战斗力”只按阶级、阶段效果和激活盟约数估算，用来排序。',
  '“身前/身后一格”这类特质按一对一配对算，没考虑地形和高台/地面，同一行有几个人是假设值。',
  '条件触发类叠层（击倒、冻结、恐惧、元素爆发等）按“上限 × 达成比例”估算，比例为可调假设。',
  '技能叠层按自然回复技力估算释放次数，攻击/受击回复技能按近似值算。',
  '这里只算盟约激活与层数，不计算加算/乘算等属性公式。',
  '【调和】激活人数 +1 的范围、【投资人】100 层后触发 3 次等，按效果原文字面算，见方法说明。',
  '盟约效果带来的层数已算进去。【助力】休整期结束时给所有已激活盟约 +2（3 名助力 +4）。【阿戈尔】吞噬按被吞者等阶叠层，只在场上有 6 名阿戈尔时安排“阿戈尔吞阿戈尔”（前 3 名被击倒的会复活）；吞别的干员会让它这场打不了，不安排。【乌萨斯】击倒给的是临时层数，不算。',
];

export const DIY_LIMITATION = '自选干员按阶级、价格和推导出的盟约参与激活和评分。自选干员没有卫戍特质，叠层按 0 算，技能不参与计算。';

export interface StrategyUnit { strategyId: string; strategyName: string; opId: string; rounds: number[] }
/**
 * Operators the selected strategies hand out (strategies.json grantsUnits, from the game data): 暴躁铁皮 and 优等生 give a
 * unit on round 1, 不融信念 (since 12.02) gives 耶拉 on rounds 4, 7, 10 and 13. The calculator puts them on the board for free.
 */
export function strategyUnits(d: Pick<SeasonData, 'strategies' | 'operators'>, strategyIds: readonly string[]): StrategyUnit[] {
  const known = new Set(d.operators.map((o) => o.id));
  return d.strategies.filter((s) => strategyIds.includes(s.id))
    .flatMap((s) => (s.grantsUnits ?? []).filter((g) => known.has(g.opId)).map((g) => ({ strategyId: s.id, strategyName: s.name, opId: g.opId, rounds: g.rounds })));
}
/** a strategy unit with extra equipment slots (strategy text “可以装备4件装备的特殊干员<…>”, e.g. 暴躁铁皮) */
const extraSlotUnit = (s: Pick<Strategy, 'effect'>) => /可以装备\d+件装备的特殊干员<([^>]+)>/.exec(s.effect)?.[1] ?? null;

export const ISOMORPH_LIMITATION = '转职按变形同构体的天赋原文算：带上它和对应装备，就算作那个盟约的成员。特质写“自身所属盟约”的，也给新盟约叠层（推断，没实测过）。默认需要的装备都买得到，没算装备栏。';

/** Equipment that, carried with 变形同构体, turns the carrier into a member of bondId (cheapest first). */
export function isomorphEquipFor(d: SeasonData, bondId: string): Equipment | undefined {
  return d.equipment.filter((e) => e.isomorphBondId === bondId).sort((a, b) => a.tier - b.tier || (a.price ?? 99) - (b.price ?? 99))[0];
}

export interface IsomorphOption { bondId: string; equipIds: string[]; /** the equipment as the talent names it, e.g. 维式重锤系列 */ label: string }
/** Bonds 变形同构体 can add, one per talent row: “维式重锤”系列装备→【维多利亚】盟约 → { 维多利亚, 维式重锤系列 }. */
export function isomorphOptions(d: Pick<SeasonData, 'equipment'>): IsomorphOption[] {
  const rows = d.equipment.find((e) => e.isomorph)?.isomorph?.rows ?? [];
  return rows.flatMap((r) => {
    if (!r.bondId) return [];
    const m = /“([^”]+)”(系列)?/.exec(r.raw);
    const label = m ? m[1] + (m[2] ?? '') : r.equipIds.map((id) => d.equipment.find((e) => e.id === id)?.name ?? id).join(' / ');
    return [{ bondId: r.bondId, equipIds: r.equipIds, label }];
  });
}
/**
 * Conversions one unit can carry: one 变形同构体 works for every other piece it carries, so slots − 1: 2 slots → 1, 暴躁铁皮
 * 4 → 3 (elite 6 → 5). Two posts by players say so (src-skimg-6470062_1 “只需要一个……同时生效5个转职”, src-skland-6469405 “转职最多5次”).
 */
export function conversionCap(o: Pick<Operator, 'states'>, elite: boolean): number {
  const slots = (elite ? o.states.elite.equipSlots : o.states.base.equipSlots) ?? 2;
  return Math.max(0, slots - 1);
}

function applyConversions(d: SeasonData, input: CalcInput): { d: SeasonData; input: CalcInput } {
  const conv = input.conversions ?? [];
  if (!conv.length) return { d, input };
  const extra = new Map<string, string[]>();
  for (const c of conv) extra.set(c.opId, [...(extra.get(c.opId) ?? []), c.bondId]);
  return {
    d: { ...d, operators: d.operators.map((o) => (extra.has(o.id) ? { ...o, bondIds: [...new Set([...o.bondIds, ...extra.get(o.id)!])] } : o)) },
    input: { ...input, locked: [...new Set([...(input.locked ?? []), ...extra.keys()])] },
  };
}

function prepare(d0: CalcData, input0: CalcInput): Prepared {
  const w = withDiy(d0, input0.diyIds);
  const { kept, dropped } = w;
  const conv = applyConversions(w.d, input0);
  const d = conv.d;
  let input = conv.input;
  const granted = [...new Set(strategyUnits(d, input.strategyIds ?? []).map((u) => u.opId))];
  if (granted.length) input = { ...input, locked: [...new Set([...(input.locked ?? []), ...granted])] };
  return {
    d, ops: new Map(d.operators.map((o) => [o.id, o])), targets: input.targetBondIds, primary: input.targetBondIds[0],
    board: input.boardSize ?? d.season.constants.maxBoard ?? 8, elite: new Set(input.eliteIds ?? []),
    a: { ...DEFAULT_ASSUMPTIONS, ...(input.assumptions ?? {}) }, input,
    strategies: d.strategies.filter((s) => input.strategyIds?.includes(s.id)),
    equipment: d.equipment.filter((e) => input.equipmentIds?.includes(e.id)),
    diyKept: kept, diyDropped: dropped, granted: new Set(granted),
  };
}

/** Evaluate a fixed lineup under the given input (no search). */
export function evaluateLineup(d: CalcData, input: CalcInput, opIds: string[]): Lineup {
  return evaluate(prepare(d, input), opIds);
}

export function candidateIds(d0: CalcData, input: CalcInput): string[] {
  const { d, kept } = withDiy(d0, input.diyIds);
  return candidatesIn(d, input, kept.map((c) => c.id));
}

function candidatesIn(d: SeasonData, input: CalcInput, diyIds: string[]): string[] {
  const allowed = new Set(input.pool ?? d.operators.filter((o) => !o.isSpecial).map((o) => o.id));
  for (const x of diyIds) allowed.add(x);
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
    if (member || stacks || rel || isGenericStacker(o) || isInteractionUnit(o) || (input.locked ?? []).includes(o.id)) out.push(o.id);
  }
  return out;
}

/** Unit that does not belong to any target bond but is picked for stacking / interaction value only. */
export function isGenericFor(o: Operator, targets: string[]) {
  if (o.bondIds.some((b) => targets.includes(b))) return false;
  return isGenericStacker(o) || isInteractionUnit(o) || o.bondIds.includes('bond.maniShip');
}

export function evaluate(p: Prepared, opIds: string[]): Lineup {
  const board = opIds.map((id) => p.ops.get(id)!);
  const bondStates = computeActivation({ board, bonds: p.d.bonds, elite: p.elite, maniCountsForPhases: p.input.maniCountsForPhases });
  const active = new Set(bondStates.filter((s) => s.active).map((s) => s.bondId));
  const t = p.targets;
  const investor = active.has('bond.investShip') ? 2 : 1;
  const w = (b: string) => (b === p.primary ? 1 : t.includes(b) ? WEIGHTS.partnerLayer : active.has(b) ? 0.1 : 0);
  const baseCtx: StackContext = { ...defaultContext(p.d), activeBondIds: active, board: opIds, assumptions: p.a, investorMultiplier: investor, mostLayersBondId: p.primary };
  const pos = planPositions(board, p.elite, baseCtx, w);
  const ctx: StackContext = { ...baseCtx, frontOf: (id) => pos.frontOf.get(id), behindOf: (id) => pos.behindOf.get(id), capMod: (id) => pos.capMod.get(id) };
  const perBond: LineupMetrics['perBond'] = Object.fromEntries(t.map((b) => [b, { typical: 0, floor: 0, oneShot: 0, battle: 0 }]));
  let ceiling: number | null = 0;
  for (const o of board) {
    const s = operatorStacking(o, p.elite.has(o.id), ctx);
    for (const [b, v] of Object.entries(s.byBond)) {
      if (!perBond[b]) continue;
      perBond[b].typical += v.typical; perBond[b].floor += v.floor; perBond[b].oneShot += v.oneShot; perBond[b].battle += v.battle;
      ceiling = ceiling == null || v.ceiling == null ? null : ceiling + v.ceiling;
    }
  }
  // positional extras (incl. 【阿戈尔】 devour gains and the eaten unit's lost layers) and bond-level layers (【助力】)
  const bondLayers = bondLevelLayers(bondStates, p.d.bonds);
  for (const x of [...pos.extra, ...bondLayers]) if (perBond[x.bondId]) {
    const v = perBond[x.bondId];
    v.typical += x.typical; v.floor += x.floor; v.oneShot += x.oneShot; if (x.inBattle) v.battle += x.typical;
  }
  for (const v of Object.values(perBond)) { v.typical = Math.max(0, v.typical); v.floor = Math.max(0, v.floor); v.battle = Math.max(0, Math.min(v.battle, v.typical)); }
  // equipment carried by a member of the primary target (assumption)
  for (const e of p.equipment) for (const c of e.components.base) {
    const carrier = board.find((o) => p.primary && o.bondIds.includes(p.primary)) ?? board[0];
    if (!carrier) break;
    for (const est of estimateComponent(c, carrier, false, ctx)) if (perBond[est.bondId] && !est.temporary) {
      perBond[est.bondId].typical += est.typical; perBond[est.bondId].oneShot += est.oneShot; perBond[est.bondId].floor += est.floor;
      if (est.inBattle) perBond[est.bondId].battle += est.typical;
    }
  }
  const sum = (k: 'typical' | 'floor' | 'oneShot') => Object.values(perBond).reduce((s, v) => s + v[k], 0);
  const real = !!p.input.requireRealActivation;
  const missing = bondStates.filter((s) => t.includes(s.bondId) && (!s.active || (real && s.distinct < s.required)))
    .map((s) => ({ bondId: s.bondId, missing: Math.max(1, s.required - (real ? s.distinct : s.count)) }));
  const milestones = bondStates.flatMap((s) => s.phaseReached.slice(1).map((ph) => ({ bondId: s.bondId, phase: ph })));
  const roundsToTarget: LineupMetrics['roundsToTarget'] = {};
  for (const b of t) {
    const goal = p.input.targetLayers?.[b];
    if (goal == null) continue;
    const rate = perBond[b].typical;
    const left = Math.max(0, goal - perBond[b].oneShot);
    roundsToTarget[b] = left === 0 ? 0 : rate > 0 ? Math.ceil(left / rate) : null;
  }
  const price = (o: Operator) => (p.granted.has(o.id) ? 0 : (o.states.base.price?.buy ?? o.tier) * (p.elite.has(o.id) ? (o.states.elite.upgradeFrom ?? 3) : 1));
  const beneficiaries = board.reduce((s, o) => s + Math.max(0, ...t.map((b, i) => (o.bondIds.includes(b) && active.has(b) ? (i === 0 ? 1 : WEIGHTS.partnerLayer) : 0)), o.bondIds.includes('bond.maniShip') && active.has('bond.maniShip') && p.primary && active.has(p.primary) ? 0.5 : 0), 0);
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
    beneficiaries,
    genericCount: board.filter((o) => isGenericFor(o, t)).length,
    grantedIds: opIds.filter((id) => p.granted.has(id)),
    bondStates,
  };
  const conflicts: string[] = [];
  const solo = bondStates.find((s) => s.bondId === 'bond.soloShip');
  if (solo && solo.count > 1) conflicts.push('多名【独行】干员同时在场，【独行】失效');
  const notes: string[] = [...pos.notes];
  for (const o of board) if (isDiyId(o.id)) notes.push(`自选干员 ${o.name}：按 ${o.tier} 阶、盟约 ${o.bondIds.map((b) => p.d.bonds.find((x) => x.id === b)?.name ?? b).join('/') || '无'} 计入激活（自选盟约归属可信度 ${o.confidence}）；无卫戍特质，不产生叠层`);
  for (const pr of pos.pairs) notes.push(`站位：${p.ops.get(pr.front)!.name} 站在 ${p.ops.get(pr.back)!.name} 身前，${pr.why[0] ?? ''}`);
  if (investor > 1) notes.push('【投资人】已激活：“获得时”特质按触发 2 次算（≥100 层的 3 次未计入）。');
  for (const u of strategyUnits(p.d, p.input.strategyIds ?? [])) {
    const o = p.ops.get(u.opId);
    if (!o || (u.rounds.length === 1 && u.rounds[0] <= 1)) continue;
    const up = o.states.elite.upgradeFrom ?? 3;
    notes.push(`策略「${u.strategyName}」在第 ${u.rounds.join('、')} 回合各给 1 名${o.name}，第 ${u.rounds[0]} 回合前不在场上。` +
      (u.rounds.length >= up ? `第 ${u.rounds[up - 1]} 回合凑齐 ${up} 名，可晋升精锐；这里${p.elite.has(o.id) ? '已按精锐算' : '没勾精锐，按普通算'}。` : ''));
  }
  for (const why of new Set(bondLayers.filter((x) => t.includes(x.bondId)).map((x) => x.why))) notes.push(why + '（已计入每回合叠层）');
  const mani = bondStates.find((s) => s.bondId === 'bond.maniShip');
  if (mani?.active) for (const s of bondStates) if (t.includes(s.bondId) && s.distinct < s.required && s.active) notes.push(`【${s.name}】仅 ${s.distinct} 名成员，靠【调和】+1 激活`);
  for (const s of p.strategies) for (const r of s.bondEffectReplacements ?? []) if (r.bondId && t.includes(r.bondId)) {
    notes.push(r.bondId === 'bond.egirShip'
      ? `策略「${s.name}」把【阿戈尔】6 人效果换成“前 3 名被击倒的阿戈尔改由整备区最右侧一名可部署的阿戈尔替补到原位”。整备区要留阿戈尔；玩家实测替补会继承原位吃到的攻击力与阻挡，激活与层数计算不受影响。`
      : `策略「${s.name}」会替换【${p.d.bonds.find((b) => b.id === r.bondId)?.name}】的效果；激活与层数计算不受影响`);
  }
  return { key: [...opIds].sort().join(','), opIds, metrics, bondStates, scores: scoreAll(metrics, p), conflicts, notes, pairs: pos.pairs };
}

/** Weights are part of the documented algorithm (methodology page). */
export const WEIGHTS = {
  primaryLayer: 1.0, partnerLayer: 0.6, floor: 0.5, cost: 0.3, highTier: 1.5, activeBond: 1.0, beneficiary: 8, generic: 3,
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
    overall: infeasible + stack + m.stackFloor * WEIGHTS.floor - m.cost * WEIGHTS.cost - m.highTierCount * WEIGHTS.highTier + m.activeCount * WEIGHTS.activeBond + depth + m.beneficiaries * WEIGHTS.beneficiary - m.genericCount * WEIGHTS.generic,
    fastest_stacking: infeasible + stack + m.stackFloor * 0.25,
    lowest_cost: infeasible - m.cost + stack * 0.01,
    easiest: infeasible - m.highTierCount * 5 - m.maxTier * 2 - m.cost * 0.2 + stack * 0.01,
    power: infeasible + m.power + depth + m.beneficiaries * WEIGHTS.beneficiary + stack * 0.01,
    full_bond: infeasible + depth * 4 + stack * 0.2 - m.cost * 0.05,
    multi_bond: infeasible + m.activeCount * 3 + m.multiBondOps + (amiya && m.activeCount >= 5 ? 6 : amiya && m.activeCount >= 3 ? 3 : 0) + stack * 0.01,
  };
}

/** 1-swap hill climbing after beam search (respects locked units and maxGeneric). */
function improve(p: Prepared, start: Lineup, cands: string[], obj: Objective, seen: Map<string, Lineup>): Lineup {
  const locked = new Set(p.input.locked ?? []);
  const maxG = p.input.maxGeneric;
  let cur = start;
  for (let pass = 0; pass < 4; pass++) {
    let bestAlt: Lineup | null = null;
    for (const m of cur.opIds) {
      if (locked.has(m)) continue;
      for (const c of cands) {
        if (cur.opIds.includes(c)) continue;
        const ids = cur.opIds.map((x) => (x === m ? c : x));
        if (maxG != null && ids.filter((x) => isGenericFor(p.ops.get(x)!, p.targets)).length > maxG) continue;
        const k = [...ids].sort().join(',');
        let alt = seen.get(k); if (!alt) { alt = evaluate(p, ids); seen.set(k, alt); }
        if (alt.scores[obj] > (bestAlt ?? cur).scores[obj] + 1e-9) bestAlt = alt;
      }
    }
    if (!bestAlt) break;
    cur = bestAlt;
  }
  return cur;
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
  // `cands` already contains the locked units, so the reachable size is the union, not the sum. Before this
  // was fixed, a pool smaller than the board plus any locked unit (or a strategy-granted one) ran one level
  // too deep, found nothing to add, and threw away every lineup it had built: the calculator showed no result.
  const reachable = new Set([...locked, ...cands]).size;
  for (let depth = locked.length; depth < Math.min(p.board, reachable); depth++) {
    const next = new Map<string, string[]>();
    const maxG = p.input.maxGeneric;
    for (const ids of layer) for (const c of cands) {
      if (ids.includes(c)) continue;
      const n = [...ids, c]; const k = [...n].sort().join(',');
      if (maxG != null && n.filter((x) => isGenericFor(p.ops.get(x)!, p.targets)).length > maxG) continue;
      if (!next.has(k)) next.set(k, n);
    }
    if (!next.size) break; // nothing left to add (e.g. maxGeneric blocks every remaining candidate): keep what we have
    layer = [...next.values()].map((ids) => ({ ids, l: get(ids) }))
      .sort((x, y) => heuristic(y.l, obj) - heuristic(x.l, obj)).slice(0, width).map((x) => x.ids);
  }
  return layer.filter((ids) => ids.length > 0).map(get);
}

const VEC = (m: LineupMetrics) => [m.stackTypical + m.oneShot / 5, -m.cost, -(m.highTierCount * 10 + m.maxTier), m.power, m.activeCount];
function dominates(a: number[], b: number[]) { return a.every((x, i) => x >= b[i]) && a.some((x, i) => x > b[i]); }

export function explain(p: Prepared, l: Lineup, cands: string[], obj: Objective): Lineup {
  const base = l.scores[obj];
  const members: MemberExplain[] = l.opIds.map((id) => {
    const o = p.ops.get(id)!;
    // strategy-granted units are always on the board: no substitute / swap marginal for them
    const granted = p.granted.has(id);
    const without = evaluate(p, l.opIds.filter((x) => x !== id));
    let sub: { opId: string; delta: number } | null = null;
    for (const c of granted ? [] : cands) {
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
      marginal: granted ? 0 : +(without.metrics.feasible || !l.metrics.feasible ? base - without.scores[obj] : base - without.scores[obj] - 1000).toFixed(2),
      substitute: sub ? { opId: sub.opId, delta: +sub.delta.toFixed(2) } : null,
      irreplaceable: !granted && !without.metrics.feasible && !sub,
      breaksActivation: l.metrics.feasible && !without.metrics.feasible,
      notes: st.estimates.filter((e) => p.targets.includes(e.bondId)).flatMap((e) => e.notes).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3),
    };
  });
  const excludedWhy = cands.filter((c) => !l.opIds.includes(c)).map((c) => {
    let best: { out: string | null; delta: number } = { out: null, delta: -Infinity };
    for (const m of l.opIds) {
      if (p.granted.has(m)) continue;
      const ids = l.opIds.map((x) => (x === m ? c : x));
      if (p.input.maxGeneric != null && ids.filter((x) => isGenericFor(p.ops.get(x)!, p.targets)).length > p.input.maxGeneric) continue;
      const alt = evaluate(p, ids);
      const delta = alt.scores[obj] - base;
      if (delta > best.delta) best = { out: m, delta };
    }
    const o = p.ops.get(c)!;
    const reason = best.out == null ? `非目标盟约成员，超出非成员上限（≤ ${p.input.maxGeneric} 名）` : best.delta > 0 ? '换入后得分更高' :
      best.delta >= -0.05 ? `与现有成员等价，可互换（最佳替换对象：${p.ops.get(best.out)?.name ?? best.out}）` :
      isGenericStacker(o) && best.delta > -500 ? `泛用叠层干员，但在此阵容中收益低于现有成员（最好情况 ${best.delta.toFixed(1)}）。` :
      !o.bondIds.some((b) => p.targets.includes(b)) && !p.targets.some((t) => operatorStacking(o, false, defaultContext(p.d)).byBond[t]) ? '不属于目标盟约，也不为目标盟约叠层' :
      best.delta < -500 ? '换入会导致目标盟约无法激活' : `替换任一成员都会降低得分（最好情况 ${best.delta.toFixed(1)}）`;
    return { opId: c, bestSwapOut: best.out, delta: +best.delta.toFixed(2), reason };
  }).sort((x, y) => y.delta - x.delta).slice(0, 6);
  return { ...l, members, excludedWhy };
}

export function calculate(d0: CalcData, input: CalcInput): CalcResult {
  const p = prepare(d0, input);
  const d = p.d;
  const cands = candidatesIn(d, p.input, p.diyKept.map((c) => c.id));
  const width = input.beamWidth ?? 40;
  const seen = new Map<string, Lineup>();
  const finals = new Map<string, Lineup>();
  if (p.targets.length && cands.length) for (const o of OBJECTIVES) for (const l of beam(p, cands, o.id, width, seen)) finals.set(l.key, l);
  const all = [...finals.values()].filter((l) => l.opIds.length > 0);
  const best = {} as Record<Objective, Lineup | null>;
  for (const o of OBJECTIVES) {
    let top = all.slice().sort((x, y) => y.scores[o.id] - x.scores[o.id])[0];
    if (top) { top = improve(p, top, cands, o.id, seen); if (!finals.has(top.key)) { finals.set(top.key, top); all.push(top); } }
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
    infeasibleReason = '当前干员与战场位下无法同时激活全部目标盟约：' + m.map((x) => `${d.bonds.find((b) => b.id === x.bondId)?.name} 还差 ${x.missing} 名`).join('，');
  }
  if (!cands.length) infeasibleReason = '没有可用的候选干员（检查已拥有干员与目标盟约）';
  const conversions = (input.conversions ?? []).map((c) => ({ ...c, equipId: isomorphEquipFor(d, c.bondId)?.id ?? null }));
  const limitations = [...LIMITATIONS, ...(p.diyKept.length ? [DIY_LIMITATION] : []), ...(conversions.length ? [ISOMORPH_LIMITATION] : [])];
  return { input: { targetBondIds: p.targets, boardSize: p.board, assumptions: p.a }, candidates: cands, best, pareto, evaluated: seen.size, limitations, extraSources, infeasibleReason,
    diy: input.diyIds?.length ? { used: p.diyKept.map((c) => c.id), dropped: p.diyDropped } : undefined, conversions: conversions.length ? conversions : undefined };
}

/** Rank of a result for one objective: feasible lineups first, then the objective's score. */
function rankOf(r: CalcResult, obj: Objective): [number, number] {
  const l = r.best[obj];
  return l ? [l.metrics.feasible ? 1 : 0, l.scores[obj]] : [-1, -Infinity];
}
const better = (a: [number, number], b: [number, number]) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1] + 1e-6);

/**
 * Greedy use of up to `max` 变形同构体: each step tries converting every unit of the current best lineup into each target bond
 * it does not belong to (and that has a conversion equipment), keeps the single best improvement, and stops when nothing improves.
 * One conversion per unit (变形同构体 + the bond equipment take two equipment slots); strategy units with four slots
 * (extraSlotUnit, e.g. “暴躁铁皮”: “卫戍协议中可以穿戴4件装备，精锐状态…可以额外穿戴2件装备”, its talent) may take two,
 * three when elite (input.eliteIds). That is below conversionCap on purpose: five matching pieces on one unit is not a plan to suggest.
 */
export function suggestConversions(d0: CalcData, input: CalcInput, max: number, obj: Objective = 'overall', trialWidth = 10): CalcResult {
  const conv: Conversion[] = [...(input.conversions ?? [])];
  // trials use a narrow beam (each step evaluates up to board size x targets candidates); the final answer uses the full width
  const trial = { ...input, beamWidth: Math.min(trialWidth, input.beamWidth ?? 40) };
  let res = calculate(d0, { ...trial, conversions: conv });
  const opById = new Map(d0.operators.map((o) => [o.id, o]));
  const fourSlots = new Set(d0.strategies.filter((s) => input.strategyIds?.includes(s.id)).map(extraSlotUnit).filter(Boolean));
  while (conv.length < max) {
    const cur = res.best[obj];
    if (!cur) break;
    let bestR: CalcResult | null = null, bestC: Conversion | null = null, bestRank = rankOf(res, obj);
    for (const opId of cur.opIds) {
      const o = opById.get(opId);
      const cap = fourSlots.has(o?.name ?? '') ? ((input.eliteIds ?? []).includes(opId) ? 3 : 2) : 1;
      if (!o || conv.filter((c) => c.opId === opId).length >= cap) continue;
      for (const b of input.targetBondIds) {
        if (o.bondIds.includes(b) || !isomorphEquipFor(d0, b)) continue;
        const c = { opId, bondId: b };
        const r = calculate(d0, { ...trial, conversions: [...conv, c] });
        const rk = rankOf(r, obj);
        if (better(rk, bestRank)) { bestR = r; bestC = c; bestRank = rk; }
      }
    }
    if (!bestC || !bestR) break;
    conv.push(bestC);
    res = bestR;
  }
  if (conv.length === (input.conversions ?? []).length) return calculate(d0, input);
  // the narrow-beam trials can mislead: keep the conversions only if they also win at the full beam width
  const base = calculate(d0, input), withConv = calculate(d0, { ...input, conversions: conv });
  return better(rankOf(withConv, obj), rankOf(base, obj)) ? withConv : base;
}