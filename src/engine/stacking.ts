/**
 * P3 stacking model. Converts parsed trait/strategy/equipment components into per-round layer estimates.
 *
 * Four numbers per component and target bond:
 *  - oneShot:   layers granted once (on gain / on equip)
 *  - floor:     layers per round that are guaranteed by the text (prep-phase fixed amounts, initial deploy)
 *  - typical:   layers per round under the explicit Assumptions
 *  - ceiling:   layers per round allowed by the text cap (null = no cap stated)
 * Plus reliability: 'fixed' | 'skill' | 'conditional' | 'state' and the assumptions it relied on.
 */
import type { Operator, TraitComponent, SeasonData, Bond } from '@/lib/schema';
import { DEFAULT_ASSUMPTIONS, type Assumptions } from './assumptions';

export type Reliability = 'fixed' | 'skill' | 'conditional' | 'state';
export const RELIABILITY_LABEL: Record<Reliability, string> = {
  fixed: '确定触发', skill: '依赖技能循环', conditional: '依赖战斗条件', state: '依赖运营状态',
};

export interface StackEstimate {
  bondId: string;
  oneShot: number;
  floor: number;
  typical: number;
  ceiling: number | null;
  temporary: boolean;
  reliability: Reliability;
  requiresActive: boolean;
  usedAssumptions: (keyof Assumptions)[];
  notes: string[];
  raw: string;
  /** layer-raising events per round (used by 阿米娅-type modifiers) */
  perRoundEvents: number;
  /** layers per single event */
  amount: number;
  /** gained during the battle itself (not in the prep phase / on gain). The 领袖轮 battle grants none of these
   *  (PRTS 帮助页：领袖轮战斗中无法通过战斗内效果叠加层数). */
  inBattle: boolean;
}

/** Context in which an operator's trait is evaluated. */
export interface StackContext {
  /** bonds considered active (for requiresActive and relative targets) */
  activeBondIds: Set<string>;
  /** operator bonds lookup */
  opBonds: (opId: string) => string[];
  /** board operators (ids) — for lineup-dependent scaled effects */
  board: string[];
  /** id of the operator directly in front / behind (if arrangement known) */
  frontOf?: (opId: string) => string | undefined;
  behindOf?: (opId: string) => string | undefined;
  /** bond with the most layers right now (for 夏栎/星源) */
  mostLayersBondId?: string;
  investorMultiplier: number;
  assumptions: Assumptions;
  ops: Map<string, Operator>;
  bonds: Map<string, Bond>;
  /** per-battle stacking cap modifiers from other units (Mon3tr / 凛御银灰 / 薇薇安娜): cap' = floor(cap × mul) + add */
  capMod?: (opId: string) => { mul: number; add: number } | undefined;
}

const baseCache = new WeakMap<SeasonData, { ops: Map<string, Operator>; bonds: Map<string, Bond>; all: Set<string> }>();
function base(d: SeasonData) {
  let b = baseCache.get(d);
  if (!b) { b = { ops: new Map(d.operators.map((o) => [o.id, o])), bonds: new Map(d.bonds.map((x) => [x.id, x])), all: new Set(d.bonds.map((x) => x.id)) }; baseCache.set(d, b); }
  return b;
}

export function defaultContext(d: SeasonData, overrides: Partial<StackContext> = {}): StackContext {
  const { ops, bonds, all } = base(d);
  return {
    activeBondIds: all,
    opBonds: (id) => ops.get(id)?.bondIds ?? [],
    board: [],
    investorMultiplier: 1,
    assumptions: DEFAULT_ASSUMPTIONS,
    ops,
    bonds,
    ...overrides,
  };
}

/** Estimated skill activations in one battle (time-based SP model; other SP types approximated, flagged). */
export function estimateSkillCasts(op: Operator, elite: boolean, a: Assumptions): { casts: number; approximated: boolean; note: string } {
  const sk = elite ? op.gameSkill.elite : op.gameSkill.base;
  if (!sk || sk.spCost == null) return { casts: 0, approximated: true, note: '技能数据缺失，按 0 次计' };
  if (sk.skillType === 'PASSIVE' || sk.spCost === 0) return { casts: 0, approximated: false, note: '被动技能，不会“开启技能”' };
  const approximated = sk.spType !== 'INCREASE_WITH_TIME';
  const dur = sk.duration && sk.duration > 0 ? sk.duration : 0;
  const first = Math.max(0, sk.spCost - (sk.initSp ?? 0));
  if (first > a.battleSeconds) return { casts: 0, approximated, note: `首次开启需 ${first} 秒，超过战斗时长假设` };
  const cycle = sk.spCost + dur;
  const casts = 1 + Math.floor((a.battleSeconds - first) / Math.max(cycle, 1));
  return {
    casts, approximated,
    note: `技力 ${sk.initSp ?? 0}/${sk.spCost}${dur ? `，持续 ${dur}s` : ''}，按 ${a.battleSeconds}s 估算约 ${casts} 次${approximated ? '（非自然回复技力，按 1 点/秒近似）' : ''}`,
  };
}

function scaledAmount(by: string, op: Operator, elite: boolean, ctx: StackContext): { value: number; used: (keyof Assumptions)[]; note: string } {
  const a = ctx.assumptions;
  const mult = /2倍|两倍/.test(by) ? 2 : 1;
  if (/调度中心等级/.test(by)) return { value: a.shopLevel * mult, used: ['shopLevel'], note: `调度中心等级 ${a.shopLevel}${mult > 1 ? '×2' : ''}` };
  if (/场上所有干员售出价格/.test(by)) {
    const n = ctx.board.length || 8;
    return { value: n * 1 * mult, used: [], note: `场上 ${n} 名干员 × 售价 1（解包各阶售价均为 1，不计特质改价）${mult > 1 ? '×2' : ''}` };
  }
  if (/售出价格/.test(by)) {
    const sell = (elite ? op.states.elite.price?.sell : op.states.base.price?.sell) ?? 1;
    return { value: sell * mult, used: [], note: `售出价格 ${sell}${mult > 1 ? '×2' : ''}` };
  }
  if (/等阶/.test(by)) return { value: op.tier, used: [], note: `按等阶 ${op.tier}` };
  return { value: 0, used: [], note: `无法量化：${by}` };
}

const CONDITIONAL_EVENTS = new Set(['enemy_killed_in_range', 'enemy_killed_around12', 'self_kill_any', 'self_kill_enemy', 'enemy_frozen_in_range',
  'element_burst', 'enemy_feared_in_range', 'sleep_or_stun_around', 'self_down', 'ally_deploy_in_range', 'deal_damage']);

/** Number of events per round for a per-event component. */
function eventsPerRound(c: TraitComponent, op: Operator, elite: boolean, ctx: StackContext): { n: number; rel: Reliability; used: (keyof Assumptions)[]; note: string; floorN: number } {
  const a = ctx.assumptions;
  const bondCount = (bondName: RegExp) => ctx.board.filter((id) => ctx.opBonds(id).some((b) => bondName.test(ctx.bonds.get(b)?.name ?? ''))).length;
  switch (c.event) {
    case 'deploy':
      return { n: 1 + a.redeploysPerBattle, floorN: 1, rel: 'fixed', used: ['redeploysPerBattle'], note: '作战开始时自动部署 1 次' + (a.redeploysPerBattle ? ` + 再部署 ${a.redeploysPerBattle} 次` : '') };
    case 'skill_start': {
      const s = estimateSkillCasts(op, elite, a);
      return { n: s.casts, floorN: 0, rel: 'skill', used: ['battleSeconds'], note: s.note };
    }
    case 'per_char_gained_this_round': return { n: a.charsGainedPerRound, floorN: 0, rel: 'state', used: ['charsGainedPerRound'], note: `每回合获得 ${a.charsGainedPerRound} 名干员` };
    case 'per_refresh_this_round': return { n: a.refreshesPerRound, floorN: 0, rel: 'state', used: ['refreshesPerRound'], note: `每回合刷新 ${a.refreshesPerRound} 次` };
    case 'first_manual_refresh': return { n: a.refreshesPerRound > 0 ? 1 : 0, floorN: 0, rel: 'state', used: ['refreshesPerRound'], note: '每回合首次主动刷新' };
    case 'per_3_gold_spent': return { n: Math.floor(a.goldSpentPerRound / 3), floorN: 0, rel: 'state', used: ['goldSpentPerRound'], note: `每回合消耗 ${a.goldSpentPerRound} 资金` };
    case 'per_equipped_on_board': return { n: a.equippedOnBoard, floorN: 0, rel: 'state', used: ['equippedOnBoard'], note: `场上 ${a.equippedOnBoard} 名携带装备` };
    case 'per_deck_char': return { n: a.deckSize, floorN: 0, rel: 'state', used: ['deckSize'], note: `整备区 ${a.deckSize} 名` };
    case 'per_char_in_row': return { n: a.rowSize, floorN: 1, rel: 'state', used: ['rowSize'], note: `同一行 ${a.rowSize} 名` };
    case 'per_alive_ally': return { n: a.aliveAtBattleEnd, floorN: 0, rel: 'conditional', used: ['aliveAtBattleEnd'], note: `战斗结束存活 ${a.aliveAtBattleEnd} 名` };
    case 'per_distinct_tier_bond_char': {
      const m = /【([^】]+)】/.exec(c.raw); const name = m?.[1];
      const tiers = new Set(ctx.board.filter((id) => ctx.opBonds(id).some((b) => ctx.bonds.get(b)?.name === name)).map((id) => ctx.ops.get(id)?.tier));
      const n = ctx.board.length ? tiers.size : 3;
      return { n, floorN: n, rel: 'state', used: ctx.board.length ? [] : ['rowSize'], note: ctx.board.length ? `阵容中不同阶的【${name}】干员 ${n} 名` : '未给定阵容，按 3 名估算' };
    }
    case 'per_bond_char_on_board': {
      const m = /【([^】]+)】/.exec(c.raw); const name = m?.[1] ?? '';
      const n = ctx.board.length ? bondCount(new RegExp(`^${name}$`)) : 3;
      return { n, floorN: n, rel: 'state', used: [], note: `场上【${name}】干员 ${n} 名${ctx.board.length ? '' : '（未给定阵容，按 3 名）'}` };
    }
    default:
      if (c.event && CONDITIONAL_EVENTS.has(c.event)) {
        return { n: NaN, floorN: 0, rel: 'conditional', used: ['conditionalCapShare', 'uncappedEventsPerBattle'], note: '依赖战斗中击倒/状态等事件' };
      }
      return { n: 1, floorN: 1, rel: 'fixed', used: [], note: '' };
  }
}

/** Resolve the bond ids a component writes to, in context. */
export function resolveTargets(c: TraitComponent, ownerId: string | null, ctx: StackContext): string[] {
  const t = c.target;
  if (!t) return [];
  const own = ownerId ? ctx.opBonds(ownerId) : [];
  const front = ownerId && ctx.frontOf ? ctx.frontOf(ownerId) : undefined;
  const behind = ownerId && ctx.behindOf ? ctx.behindOf(ownerId) : undefined;
  switch (t.mode) {
    case 'explicit': return t.bondIds;
    case 'self_bonds': case 'carrier_bonds': return own;
    case 'self_and_front': return [...new Set([...own, ...(front ? ctx.opBonds(front) : [])])];
    case 'self_and_behind': return [...new Set([...own, ...(behind ? ctx.opBonds(behind) : [])])];
    case 'self_and_summoned': return own;
    case 'all_active_core': return [...ctx.activeBondIds].filter((b) => ctx.bonds.get(b)?.kind === 'core');
    case 'all_active_additional': return [...ctx.activeBondIds].filter((b) => ctx.bonds.get(b)?.kind === 'additional');
    case 'all_active': return [...ctx.activeBondIds];
    case 'most_layers': return ctx.mostLayersBondId ? [ctx.mostLayersBondId] : [];
    case 'deck_each': case 'target_unit_bonds': case 'random_unit_bonds': return [];
  }
}

export function estimateComponent(c: TraitComponent, op: Operator | null, elite: boolean, ctx: StackContext): StackEstimate[] {
  if (c.kind !== 'add_layers' && c.kind !== 'convert_temp_layers') return [];
  const targets = resolveTargets(c, op?.id ?? null, ctx);
  const a = ctx.assumptions;
  const notes: string[] = [];
  const used = new Set<keyof Assumptions>();
  let amount = 0;
  if (c.amount?.kind === 'fixed') amount = c.amount.value;
  else if (c.amount?.kind === 'scaled' && op) {
    const s = scaledAmount(c.amount.by, op, elite, ctx);
    amount = s.value; s.used.forEach((u) => used.add(u)); notes.push(s.note);
  }
  const trig = c.triggers;
  let oneShot = 0, floor = 0, typical = 0, ceiling: number | null = null;
  let rel: Reliability = 'fixed';
  if (trig.includes('on_gain') || trig.includes('on_equip')) {
    oneShot = amount * (trig.includes('on_gain') ? ctx.investorMultiplier : 1);
    if (trig.includes('on_gain') && ctx.investorMultiplier > 1) notes.push(`【投资人】让“获得时”触发 ${ctx.investorMultiplier} 次`);
    if (/每次触发后升级/.test(c.raw)) notes.push('特质注明“每次触发后升级”，层数随触发递增，这里按首次算');
  } else if (trig.includes('prep_end') || trig.includes('prep_start') || trig.includes('battle_start') || trig.includes('battle_end') || trig.includes('on_refresh') || trig.includes('in_battle')) {
    const perTrigger = trig.filter((t) => ['prep_end', 'prep_start'].includes(t)).length || 1; // 寒檀: both prep start & end
    if (c.perEvent) {
      const ev = eventsPerRound(c, op ?? ({} as Operator), elite, ctx);
      ev.used.forEach((u) => used.add(u));
      if (ev.note) notes.push(ev.note);
      rel = ev.rel;
      let capV = c.cap?.value ?? null;
      const mod = op && trig.includes('in_battle') ? ctx.capMod?.(op.id) : undefined;
      if (capV != null && mod && (mod.mul !== 1 || mod.add !== 0)) {
        const nv = Math.floor(capV * mod.mul) + mod.add;
        notes.push(`叠层上限被友方修正：${capV} → ${nv}（合成方式为假设）`);
        capV = nv;
      }
      if (Number.isNaN(ev.n)) {
        typical = capV != null ? capV * a.conditionalCapShare : amount * a.uncappedEventsPerBattle;
        floor = 0;
        ceiling = capV;
      } else {
        const raw = amount * ev.n;
        typical = capV != null ? Math.min(raw, capV) : raw;
        floor = capV != null ? Math.min(amount * ev.floorN, capV) : amount * ev.floorN;
        ceiling = capV;
        if (rel === 'fixed' && capV == null) ceiling = typical;
      }
      if (capV != null) notes.push(`文本上限：${c.cap?.scope === 'battle' ? '每场战斗' : '每回合'}至多 ${capV} 层`);
    } else {
      floor = typical = amount * perTrigger;
      ceiling = typical;
      rel = trig.includes('battle_end') ? 'conditional' : 'fixed';
      if (perTrigger > 1) notes.push('休整期开始与结束各触发一次');
    }
  } else if (trig.includes('passive') || trig.includes('active_use')) {
    oneShot = amount;
    notes.push('策略/装备的主动或一次性效果，按单次计入');
  }
  if (c.temporary) notes.push('临时层数：只在当场战斗有效（要靠特质转成固定层数，见乌萨斯相关干员）');
  if (c.worksInDeck) notes.push('在整备区也生效，不占战场位置');
  if (c.kind === 'convert_temp_layers') notes.push('将临时层数转化为固定层数，不新增层数总量');
  const perRoundEvents = typical > 0 ? (amount > 0 ? typical / amount : 0) : 0;
  const inBattle = (['in_battle', 'battle_start', 'battle_end'] as const).some((t) => trig.includes(t));
  return targets.map((bondId) => ({
    bondId, oneShot, floor, typical, ceiling, temporary: !!c.temporary,
    reliability: rel, requiresActive: !!c.requiresActive, usedAssumptions: [...used], notes, raw: c.raw, perRoundEvents, amount, inBattle,
  })).filter((e) => !e.requiresActive || ctx.activeBondIds.has(e.bondId) || ctx.activeBondIds.size === 0);
}

export interface OperatorStacking {
  opId: string;
  elite: boolean;
  estimates: StackEstimate[];
  /** per bond totals */
  byBond: Record<string, { oneShot: number; floor: number; typical: number; ceiling: number | null; reliability: Reliability; battle: number }>;
  relativeTargets: boolean;
  worksInDeck: boolean;
}

export function operatorStacking(op: Operator, elite: boolean, ctx: StackContext): OperatorStacking {
  const comps = elite ? op.trait.components.elite : op.trait.components.base;
  const estimates = comps.flatMap((c) => estimateComponent(c, op, elite, ctx));
  const byBond: OperatorStacking['byBond'] = {};
  const order: Reliability[] = ['fixed', 'state', 'skill', 'conditional'];
  for (const e of estimates) {
    if (e.temporary) continue;
    const b = (byBond[e.bondId] ??= { oneShot: 0, floor: 0, typical: 0, ceiling: 0, reliability: 'fixed', battle: 0 });
    b.oneShot += e.oneShot; b.floor += e.floor; b.typical += e.typical;
    if (e.inBattle) b.battle += e.typical;
    b.ceiling = b.ceiling == null || e.ceiling == null ? null : b.ceiling + e.ceiling;
    if (order.indexOf(e.reliability) > order.indexOf(b.reliability)) b.reliability = e.reliability;
  }
  return {
    opId: op.id, elite, estimates, byBond,
    relativeTargets: comps.some((c) => c.target && c.target.mode !== 'explicit'),
    worksInDeck: comps.some((c) => !!c.worksInDeck),
  };
}

/** Bond-level stacking table (P3 deliverable): every operator that can push layers into a bond, ranked. */
export interface StackerRow {
  opId: string;
  name: string;
  tier: number;
  isMember: boolean;
  explicit: boolean;
  base: OperatorStacking['byBond'][string] | null;
  elite: OperatorStacking['byBond'][string] | null;
  otherBondIds: string[];
  buyPrice: number | null;
  worksInDeck: boolean;
  raw: string[];
}

export function stackersForBond(d: SeasonData, bondId: string, ctxOverrides: Partial<StackContext> = {}): StackerRow[] {
  const rows: StackerRow[] = [];
  const ctx = defaultContext(d, ctxOverrides);
  for (const op of d.operators) {
    // evaluate with the operator itself counted as owner; relative targets use the operator's own bonds
    const b = operatorStacking(op, false, ctx);
    const e = operatorStacking(op, true, ctx);
    const hb = b.byBond[bondId] ?? null, he = e.byBond[bondId] ?? null;
    if (!hb && !he) continue;
    const explicit = [...op.trait.components.base, ...op.trait.components.elite].some((c) => c.target?.mode === 'explicit' && c.target.bondIds.includes(bondId));
    rows.push({
      opId: op.id, name: op.name, tier: op.tier, isMember: op.bondIds.includes(bondId), explicit,
      base: hb, elite: he,
      otherBondIds: [...new Set(Object.keys({ ...b.byBond, ...e.byBond }).filter((x) => x !== bondId))],
      buyPrice: op.states.base.price?.buy ?? null, worksInDeck: b.worksInDeck,
      raw: [...new Set([...b.estimates, ...e.estimates].filter((x) => x.bondId === bondId).map((x) => x.raw))],
    });
  }
  return rows.sort((x, y) => (y.base?.typical ?? 0) + (y.base?.oneShot ?? 0) / 4 - ((x.base?.typical ?? 0) + (x.base?.oneShot ?? 0) / 4));
}