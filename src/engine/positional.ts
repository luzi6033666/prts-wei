/**
 * Positional / interaction traits. Resolves who stands in front of whom (a one-to-one "back → front" pairing)
 * and the trait interactions that depend on it, instead of assuming every unit gets its best neighbour.
 *
 * Pairing = greedy maximum-weight matching over candidate (back, front) pairs; each unit has at most one
 * unit directly in front and one directly behind. Geometry (rows, ranged/melee tiles) is NOT modelled
 * — the pairing is "achievable in principle" and is labelled as an assumption in the UI.
 *
 * Interactions modelled (all from parsed trait text; amounts read from the text):
 *  - self_and_front / self_and_behind stacking targets (帕拉斯/空弦/渡桥/旅骨, 青枳/佩佩)
 *  - 阿米娅: front unit's every layer increase +N (not limited by cap)        [stack_amount_modifier]
 *  - 华法琳: front unit gains “开启技能时 自身已激活盟约+N（每回合至多M）”     [grant_trait]
 *  - 铃兰: front unit's “获得时” effects re-trigger each prep phase            [retrigger_on_gain]
 *  - 塞雷娅: copies front unit's “休整期结束时” trait                          [copy_trait]
 *  - 凛御银灰: front 谢拉格/灵巧 unit's per-battle cap +X%; since 12.02 also her own  [stack_cap_modifier]
 *  - Mon3tr: units in the 8 surrounding tiles cap +X% (assumed: all others)    [stack_cap_modifier]
 *  - 薇薇安娜: other units sharing a bond: cap +N                              [stack_cap_modifier]
 *  - 【阿戈尔】 devour (bond text): an active 阿戈尔 unit devours whoever stands in front of it at battle start and
 *    gains layers equal to that unit's tier. The eaten unit takes 5000 physical damage. Only one case is a pure gain:
 *    an 阿戈尔 eating another 阿戈尔 while the 6-人 revive covers it (“前3名…首次被击倒时立刻复活”). Eating anything else
 *    takes a unit out of the fight for the whole battle — a combat trade this site cannot weigh (no battle
 *    simulation) — so such a pair is never arranged; the notes say so instead.
 * Not modelled (shown as notes): 铃兰×投资人 multiplication (unknown → not multiplied), 投资人 ≥100 层 ×3.
 */
import type { Operator, TraitComponent } from '@/lib/schema';
import { estimateComponent, estimateSkillCasts, operatorStacking, type StackContext } from './stacking';
import { EGIR, EGIR_BOND, egirDistinct, isEgir, isEgirOrMani } from './bondEffects';

export type Weights = (bondId: string) => number;

export interface ExtraLayer { bondId: string; typical: number; floor: number; oneShot: number; opId: string; why: string; inBattle: boolean }
/** 【阿戈尔】 devour context for a lineup: is the bond active, and does the 6-人 revive cover eaten 阿戈尔 units. */
export interface DevourCtx { active: boolean; revive: boolean }
export interface Positional {
  pairs: { back: string; front: string; gain: number; why: string[] }[];
  frontOf: Map<string, string>;
  behindOf: Map<string, string>;
  capMod: Map<string, { mul: number; add: number }>;
  extra: ExtraLayer[];
  notes: string[];
}

const comps = (o: Operator, elite: boolean) => (elite ? o.trait.components.elite : o.trait.components.base);
const num = (raw: string, rx: RegExp, d = 0) => { const m = rx.exec(raw); return m ? Number(m[1]) : d; };

export function specialKinds(o: Operator) {
  const k = new Set(o.trait.components.base.map((c) => c.kind));
  const raw = o.trait.base ?? '';
  return {
    front: o.trait.components.base.some((c) => c.target?.mode === 'self_and_front'),
    behind: o.trait.components.base.some((c) => c.target?.mode === 'self_and_behind'),
    amiya: k.has('stack_amount_modifier'),
    warfarin: k.has('grant_trait'),
    lily: k.has('retrigger_on_gain'),
    saria: k.has('copy_trait'),
    silverash: k.has('stack_cap_modifier') && /身前一格/.test(raw),
    monster: k.has('stack_cap_modifier') && /周围八格/.test(raw),
    viviana: k.has('stack_cap_modifier') && /相同盟约/.test(raw),
  };
}
export const needsFront = (o: Operator) => { const s = specialKinds(o); return s.front || s.amiya || s.warfarin || s.lily || s.saria || s.silverash; };
export const isInteractionUnit = (o: Operator) => { const s = specialKinds(o); return Object.values(s).some(Boolean); };

function weighted(est: { bondId: string; typical: number; oneShot: number; temporary: boolean }[], w: Weights, oneShotFactor = 0) {
  return est.filter((e) => !e.temporary).reduce((x, e) => x + w(e.bondId) * (e.typical + e.oneShot * oneShotFactor), 0);
}

/** value + extra layers produced when `front` stands directly in front of `back`. */
export function pairValue(back: Operator, front: Operator, elite: Set<string>, ctx: StackContext, w: Weights, dv?: DevourCtx): { gain: number; extra: ExtraLayer[]; why: string[] } {
  const eb = elite.has(back.id), ef = elite.has(front.id);
  const sb = specialKinds(back), sf = specialKinds(front);
  const extra: ExtraLayer[] = [];
  const why: string[] = [];
  let gain = 0;
  const withPos = (frontOf?: string, behindOf?: string): StackContext => ({ ...ctx, frontOf: (id) => (id === back.id ? frontOf : undefined), behindOf: (id) => (id === front.id ? behindOf : undefined) });
  if (sb.front) {
    const a = comps(back, eb).flatMap((c) => (c.target?.mode === 'self_and_front' ? estimateComponent(c, back, eb, withPos(front.id)) : []));
    const own = new Set(back.bondIds);
    const v = weighted(a.filter((e) => !own.has(e.bondId)), w);
    if (v > 0) { gain += v; why.push(`${back.name} 的“自身及身前一格”叠层覆盖 ${front.name} 的盟约`); }
  }
  if (sf.behind) {
    const a = comps(front, ef).flatMap((c) => (c.target?.mode === 'self_and_behind' ? estimateComponent(c, front, ef, withPos(undefined, back.id)) : []));
    const own = new Set(front.bondIds);
    const v = weighted(a.filter((e) => !own.has(e.bondId)), w);
    if (v > 0) { gain += v; why.push(`${front.name} 的“自身及身后一格”叠层覆盖 ${back.name} 的盟约`); }
  }
  const frontStack = () => operatorStacking(front, ef, ctx).estimates.filter((e) => !e.temporary);
  if (sb.amiya) {
    const add = num(back.trait[eb ? 'elite' : 'base'] ?? '', /额外\+(\d+)/, 1);
    for (const e of frontStack()) {
      const t = e.perRoundEvents * add;
      if (t > 0) extra.push({ bondId: e.bondId, typical: t, floor: e.floor > 0 ? (e.floor / Math.max(e.amount, 1)) * add : 0, oneShot: e.oneShot > 0 ? add : 0, opId: back.id, inBattle: e.inBattle, why: `${back.name}：${front.name} 每次叠层额外 +${add}` });
    }
  }
  if (sb.warfarin) {
    const raw = back.trait[eb ? 'elite' : 'base'] ?? '';
    const add = num(raw, /层数\+(\d+)/, 1), cap = num(raw, /至多叠加(\d+)层/, 7);
    const casts = estimateSkillCasts(front, ef, ctx.assumptions).casts;
    const t = Math.min(casts * add, cap);
    if (t > 0) for (const b of front.bondIds) if (ctx.activeBondIds.has(b)) extra.push({ bondId: b, typical: t, floor: 0, oneShot: 0, opId: back.id, inBattle: true, why: `${back.name} 赋予 ${front.name}“开启技能时叠层”（约 ${casts} 次技能，上限 ${cap}）` });
  }
  if (sb.lily) {
    const a = comps(front, ef).filter((c) => c.triggers.includes('on_gain')).flatMap((c) => estimateComponent(c, front, ef, ctx));
    for (const e of a) if (e.oneShot > 0) extra.push({ bondId: e.bondId, typical: e.oneShot / Math.max(ctx.investorMultiplier, 1), floor: e.oneShot / Math.max(ctx.investorMultiplier, 1), oneShot: 0, opId: back.id, inBattle: false, why: `${back.name} 每回合重新触发 ${front.name} 的“获得时”（与【投资人】是否叠乘未知，按不叠乘算）` });
  }
  if (sb.saria) {
    const prep = comps(front, ef).filter((c) => c.triggers.includes('prep_end') && (c.kind === 'add_layers'));
    for (const c of prep) for (const e of estimateComponent(c, back, eb, ctx)) extra.push({ bondId: e.bondId, typical: e.typical, floor: e.floor, oneShot: 0, opId: back.id, inBattle: false, why: `${back.name} 复制 ${front.name} 的“休整期结束时”特质` });
  }
  if (sb.silverash && front.bondIds.some((b) => /kjerag|skillful/.test(b))) {
    const pct = num(back.trait[eb ? 'elite' : 'base'] ?? '', /\+(\d+)%/, 75) / 100;
    for (const e of frontStack()) {
      if (e.ceiling == null || e.reliability === 'fixed') continue;
      const more = Math.floor(e.ceiling * pct);
      const t = e.reliability === 'conditional' ? more * ctx.assumptions.conditionalCapShare : e.typical >= e.ceiling * 0.99 ? more : 0;
      if (t > 0) extra.push({ bondId: e.bondId, typical: t, floor: 0, oneShot: 0, opId: back.id, inBattle: true, why: `${back.name} 使 ${front.name} 每场叠层上限 +${pct * 100}%` });
    }
  }
  if (dv?.active && isEgirOrMani(back)) {
    // whoever stands here is devoured; unless it is a revived 阿戈尔 it is out of the fight → never arrange it
    if (!(isEgirOrMani(front) && dv.revive)) return { gain: -Infinity, extra: [], why: [] };
    const tier = front.tier;
    extra.push({ bondId: EGIR_BOND, typical: tier, floor: tier, oneShot: 0, opId: back.id, inBattle: true, why: `${back.name} 开战吞噬身前的 ${front.name}：【阿戈尔】+${tier} 层（按被吞者等阶）` });
    why.push(`${front.name} 也是阿戈尔：场上有 6 名不同阿戈尔时，前 ${EGIR.reviveQuota} 名被击倒会立刻复活，被吞不亏。`);
  }
  gain += weighted(extra.map((x) => ({ ...x, temporary: false })), w);
  return { gain, extra, why: [...new Set([...why, ...extra.map((x) => x.why)])] };
}

export function planPositions(board: Operator[], elite: Set<string>, ctx: StackContext, w: Weights): Positional {
  const notes: string[] = [];
  const capMod = new Map<string, { mul: number; add: number }>();
  const bump = (id: string, mul: number, add: number) => { const c = capMod.get(id) ?? { mul: 1, add: 0 }; capMod.set(id, { mul: c.mul + mul, add: c.add + add }); };
  for (const o of board) {
    const s = specialKinds(o); const e = elite.has(o.id); const raw = o.trait[e ? 'elite' : 'base'] ?? '';
    if (s.monster) {
      const pct = num(raw, /\+(\d+)%/, 30) / 100;
      for (const x of board) if (x.id !== o.id) bump(x.id, pct, 0);
      notes.push(`${o.name}：周围八格干员每场叠层上限 +${pct * 100}%（假设全员都在周围八格）`);
    }
    if (s.silverash && /自身及身前/.test(raw) && o.bondIds.some((b) => /kjerag|skillful/.test(b))) {
      // 12.02: “自身及身前一格【谢拉格】【灵巧】干员…叠层上限+X%” — her own part; the front unit is handled in pairValue
      bump(o.id, num(raw, /\+(\d+)%/, 75) / 100, 0);
    }
    if (s.viviana) {
      const add = num(raw, /上限\+(\d+)/, 7);
      for (const x of board) if (x.id !== o.id && x.bondIds.some((b) => o.bondIds.includes(b))) bump(x.id, 0, add);
      notes.push(`${o.name}：同盟约干员本回合叠层上限 +${add}`);
    }
  }
  const ctx2: StackContext = { ...ctx, capMod: (id) => capMod.get(id) };
  const dv: DevourCtx = { active: ctx.activeBondIds.has(EGIR_BOND), revive: ctx.activeBondIds.has(EGIR_BOND) && egirDistinct(board) >= EGIR.revivePhase };
  const devours = (o: Operator) => dv.active && isEgirOrMani(o);
  const cand: { back: Operator; front: Operator; v: ReturnType<typeof pairValue> }[] = [];
  for (const back of board) for (const front of board) {
    if (back.id === front.id) continue;
    if (!needsFront(back) && !specialKinds(front).behind && !devours(back)) continue;
    const v = pairValue(back, front, elite, ctx2, w, dv);
    if (v.gain > 0) cand.push({ back, front, v });
  }
  cand.sort((a, b) => b.v.gain - a.v.gain);
  const frontOf = new Map<string, string>(), behindOf = new Map<string, string>();
  const pairs: Positional['pairs'] = [];
  const extra: ExtraLayer[] = [];
  let revived = 0;
  for (const c of cand) {
    if (frontOf.has(c.back.id) || behindOf.has(c.front.id)) continue;
    // no cycles: “身前” pairs are laid out as straight lines (placement.ts), a loop can never be satisfied
    let x: string | undefined = c.front.id, loop = false;
    while (x) { if (x === c.back.id) { loop = true; break; } x = frontOf.get(x); }
    if (loop) continue;
    // an eaten 阿戈尔 is only safe while the revive quota lasts; past it the pair was valued wrongly → skip
    const eatsEgir = devours(c.back) && isEgirOrMani(c.front) && dv.revive;
    if (eatsEgir && revived >= EGIR.reviveQuota) continue;
    if (eatsEgir) revived++;
    frontOf.set(c.back.id, c.front.id); behindOf.set(c.front.id, c.back.id);
    pairs.push({ back: c.back.id, front: c.front.id, gain: +c.v.gain.toFixed(2), why: c.v.why });
    extra.push(...c.v.extra);
  }
  if (pairs.length) notes.push('站位只排了谁站在谁身前，没考虑地形格子和高台/地面');
  if (dv.active) {
    const eaten = pairs.filter((x) => devours(board.find((o) => o.id === x.back)!));
    notes.push(eaten.length
      ? `【阿戈尔】安排了 ${eaten.length} 次“阿戈尔吞阿戈尔”，吞噬方按被吞者等阶叠层。场上有 6 名不同阿戈尔时，前 ${EGIR.reviveQuota} 名被击倒的会立刻复活，所以被吞的一方不亏。吞来的攻击力和阻挡数没算进来，阿戈尔之间谁先吞、怎么连锁也没模拟。被吞也算“被击倒”：这 ${eaten.length} 次吞噬会用掉 ${eaten.length} 次复活（每场共 ${EGIR.reviveQuota} 次），之后再被击倒的阿戈尔${eaten.length >= EGIR.reviveQuota ? '不会再复活' : `只剩 ${EGIR.reviveQuota - eaten.length} 次复活`}。链头吞掉整条链，攻击力和阻挡都归链头（模板与玩家实测一致）。链上第 k 个被吞者受 k×5000 点物理流失伤害。阿戈尔激活时，【调和】干员也会吞身前的干员。`
      : `【阿戈尔】这套阵容没安排吞噬（只在满 6 阿戈尔且能复活时才安排）。站位别把干员放阿戈尔身前，除非想换层数。【调和】干员身前也不要站人。`);
    notes.push(`吞非阿戈尔干员（或没复活保护的阿戈尔）也能按阶叠层，但被吞者开战受 ${EGIR.damage} 物理伤害，这场基本打不了，所以不作安排。`);
  }
  if (board.some((o) => specialKinds(o).lily) && ctx.investorMultiplier > 1) notes.push('【投资人】×铃兰 是否叠乘未知，按不叠乘计');
  return { pairs, frontOf, behindOf, capMod, extra, notes };
}

export type { TraitComponent };
/** Best partners for an interaction unit (standalone view, all bonds active, weight 1 for the partner's own bonds). */
export function bestPartners(op: Operator, all: Operator[], ctx: StackContext, n = 5) {
  const s = specialKinds(op);
  const out: { opId: string; role: 'front' | 'behind'; gain: number; why: string }[] = [];
  for (const other of all) {
    if (other.id === op.id || other.isSpecial) continue;
    const w: Weights = (b) => (other.bondIds.includes(b) ? 1 : 0);
    if (needsFront(op)) { const v = pairValue(op, other, new Set(), ctx, w); if (v.gain > 0) out.push({ opId: other.id, role: 'front', gain: +v.gain.toFixed(2), why: v.why[0] ?? '' }); }
    if (s.behind) { const v = pairValue(other, op, new Set(), ctx, w); if (v.gain > 0) out.push({ opId: other.id, role: 'behind', gain: +v.gain.toFixed(2), why: v.why[0] ?? '' }); }
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, n);
}