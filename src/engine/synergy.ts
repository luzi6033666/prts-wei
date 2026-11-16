/**
 * P4 bond-combination analysis. A link between two bonds is only claimed when one of:
 *  1. shared operators (same operator belongs to both)            — data relation
 *  2. cross stackers (an operator's parsed trait adds layers to both, or a member of one stacks the other) — data relation
 *  3. event links: one side *produces* a battle/economy event that a trait on the other side *consumes*
 *     (keyword extraction from game text; shown with the evidence snippet; analysis grade D)
 *  4. bond-effect layers: one bond's own effect adds layers to every active bond (【助力】 +2 / 3 人 +4 each prep
 *     phase), so the other bond gets them whenever both are active — bond text, no operator needed
 * Generic boosters (most-layers, all-core…) are excluded from pair synergy and reported separately.
 * Scores are guide ratings, not in-game attributes.
 */
import type { SeasonData, Bond, Operator } from '@/lib/schema';
import { defaultContext, operatorStacking } from './stacking';
import { isGenericStacker } from './roles';
import { allActiveLayerBonus } from './bondEffects';

export interface EventTag { id: string; label: string; producer: RegExp; consumerEvents: string[]; consumerText?: RegExp }

const CONSUMER_PHRASES = /每有一名敌人(进入|陷入)?冻结|敌人(陷入|进入)?冻结使|对寒冷和冻结敌人|对寒冷、冻结敌人|受到晕眩、冻结、恐惧等异常(效果|状态)?影响|敌人陷入恐惧使|进入沉睡或眩晕时|触发元素损伤爆发|处于元素爆发状态|元素损伤恢复速度/g;

export const EVENT_TAGS: EventTag[] = [
  { id: 'element', label: '元素损伤/爆发', producer: /元素损伤|灼燃损伤|凋亡损伤|神经损伤|侵蚀损伤/, consumerEvents: ['element_burst'], consumerText: /元素爆发|元素损伤爆发/ },
  { id: 'freeze', label: '寒冷/冻结', producer: /寒冷|冻结/, consumerEvents: ['enemy_frozen_in_range'], consumerText: /寒冷和冻结敌人|寒冷、冻结敌人|冻结的敌人/ },
  { id: 'fear', label: '恐惧', producer: /恐惧/, consumerEvents: ['enemy_feared_in_range'] },
  { id: 'stun', label: '晕眩/沉睡', producer: /晕眩|眩晕|沉睡/, consumerEvents: ['sleep_or_stun_around'], consumerText: /受到晕眩、冻结、恐惧等异常/ },
  { id: 'sp', label: '技力回复→开启技能', producer: /回复\d+点技力|技力自然回复速度\+|获得\d+点技力|技力消耗-/, consumerEvents: ['skill_start'] },
  { id: 'deploy', label: '再部署/召唤→部署', producer: /召唤整备区|再部署时间-|再部署至/, consumerEvents: ['deploy', 'ally_deploy_in_range'] },
  { id: 'equip', label: '装备产出→携带装备', producer: /获得(一|两|1|2)件|随机装备|维式重锤/, consumerEvents: ['per_equipped_on_board'], consumerText: /携带装备|每携带1件装备/ },
  { id: 'refresh', label: '免费刷新→刷新', producer: /免费刷新|特殊刷新/, consumerEvents: ['per_refresh_this_round', 'first_manual_refresh'] },
  { id: 'gain', label: '获得干员→获得计数', producer: /随机获得一名|特殊招募|获得1个|获得一名/, consumerEvents: ['per_char_gained_this_round'] },
  { id: 'sell', label: '售价提升→售价换层', producer: /售出价格\+|售出价格为/, consumerEvents: ['sell_price'] },
];

export interface TextSource { kind: 'bond' | 'op' | 'equip' | 'strat'; id: string; text: string }

export function producerTags(text: string | null | undefined): string[] {
  if (!text) return [];
  const t = text.replace(CONSUMER_PHRASES, '');
  return EVENT_TAGS.filter((g) => g.producer.test(t)).map((g) => g.id);
}

export function consumerTags(op: Operator): { tag: string; raw: string }[] {
  const out: { tag: string; raw: string }[] = [];
  for (const c of [...op.trait.components.base]) {
    for (const g of EVENT_TAGS) {
      if (c.event && g.consumerEvents.includes(c.event)) out.push({ tag: g.id, raw: c.raw });
      else if (c.amount?.kind === 'scaled' && g.id === 'sell' && /售出价格/.test(c.amount.by)) out.push({ tag: g.id, raw: c.raw });
    }
  }
  return out;
}

export function bondConsumerTags(b: Bond): string[] {
  const t = b.effect.text ?? b.effect.textGame ?? '';
  return EVENT_TAGS.filter((g) => g.consumerText?.test(t)).map((g) => g.id);
}

export interface EventLink { tag: string; label: string; producer: { kind: string; id: string; name: string }; consumer: { kind: string; id: string; name: string }; evidence: string }

export interface PairAnalysis {
  a: string; b: string;
  sharedOpIds: string[];
  minSlots: number;
  minSlotsMilestone: number | null;
  crossStackers: { opId: string; direction: 'both' | 'a->b' | 'b->a'; typical: number }[];
  links: EventLink[];
  /** 【助力】-type link: `from`'s effect gives `to` this many layers per round (boosted = with the bigger phase) */
  bondEffect: { from: string; to: string; perRound: number; boosted: number | null; boostAt: number | null } | null;
  score: number;
  breakdown: { label: string; value: number; detail: string }[];
  grade: 'S' | 'A' | 'B' | 'C' | 'conditional' | 'not_recommended';
  reasons: string[];
  cautions: string[];
}

function minSlots(ca: number, cb: number, shared: number) {
  return Math.max(ca, cb, ca + cb - shared);
}

export function analyzePair(d: SeasonData, aId: string, bId: string, cache = new Map<string, ReturnType<typeof operatorStacking>>()): PairAnalysis {
  const bonds = new Map(d.bonds.map((x) => [x.id, x]));
  const A = bonds.get(aId)!, B = bonds.get(bId)!;
  const ops = d.operators.filter((o) => !o.isSpecial);
  const ctx = defaultContext(d);
  const st = (o: Operator) => { let s = cache.get(o.id); if (!s) { s = operatorStacking(o, false, ctx); cache.set(o.id, s); } return s; };
  const shared = ops.filter((o) => o.bondIds.includes(aId) && o.bondIds.includes(bId));
  const ca = A.activation.count, cb = B.activation.count;
  const mA = A.activation.phaseCounts.length > 1 ? A.activation.phaseCounts[A.activation.phaseCounts.length - 1] : null;
  const cross: PairAnalysis['crossStackers'] = [];
  for (const o of ops) {
    if (isGenericStacker(o)) continue;
    const s = st(o);
    const ta = s.byBond[aId], tb = s.byBond[bId];
    const explicitBoth = o.trait.components.base.some((c) => c.target?.mode === 'explicit' && c.target.bondIds.includes(aId) && c.target.bondIds.includes(bId));
    if (ta && tb && (explicitBoth || shared.includes(o))) cross.push({ opId: o.id, direction: 'both', typical: ta.typical + tb.typical + (ta.oneShot + tb.oneShot) / 4 });
    else if (tb && o.bondIds.includes(aId) && !o.bondIds.includes(bId)) cross.push({ opId: o.id, direction: 'a->b', typical: tb.typical + tb.oneShot / 4 });
    else if (ta && o.bondIds.includes(bId) && !o.bondIds.includes(aId)) cross.push({ opId: o.id, direction: 'b->a', typical: ta.typical + ta.oneShot / 4 });
  }
  // event links between the two sides
  const side = (bond: Bond) => ({
    texts: [{ kind: 'bond', id: bond.id, name: bond.name, text: bond.effect.text ?? bond.effect.textGame ?? '' },
      ...ops.filter((o) => o.bondIds.includes(bond.id)).map((o) => ({ kind: 'op', id: o.id, name: o.name, text: o.trait.base ?? '' }))],
    consumers: [...ops.filter((o) => o.bondIds.includes(bond.id)).flatMap((o) => consumerTags(o).map((c) => ({ ...c, kind: 'op', id: o.id, name: o.name }))),
      ...bondConsumerTags(bond).map((tag) => ({ tag, raw: bond.effect.text ?? '', kind: 'bond', id: bond.id, name: bond.name }))],
  });
  const sa = side(A), sb = side(B);
  const links: EventLink[] = [];
  const seen = new Set<string>();
  for (const [P, C] of [[sa, sb], [sb, sa]] as const) {
    for (const p of P.texts) for (const tag of producerTags(p.text)) for (const c of C.consumers.filter((x) => x.tag === tag)) {
      if (p.id === c.id) continue;
      const k = `${tag}|${p.id}|${c.id}`; if (seen.has(k)) continue; seen.add(k);
      const g = EVENT_TAGS.find((x) => x.id === tag)!;
      links.push({ tag, label: g.label, producer: { kind: p.kind, id: p.id, name: p.name }, consumer: { kind: c.kind, id: c.id, name: c.name }, evidence: c.raw });
    }
  }
  const giver = [[A, B], [B, A]].map(([x, y]) => ({ x, y, bonus: allActiveLayerBonus(x) })).find((g) => g.bonus && !g.y.activation.noStack);
  const bondEffect: PairAnalysis['bondEffect'] = giver ? { from: giver.x.id, to: giver.y.id, perRound: giver.bonus!.base, boosted: giver.bonus!.boosted, boostAt: giver.bonus!.boostAt } : null;
  const slots = minSlots(ca, cb, shared.length);
  const slotsM = mA ? minSlots(mA, cb, shared.length) : null;
  const crossBoth = cross.filter((c) => c.direction === 'both');
  const stackSum = cross.sort((x, y) => y.typical - x.typical).slice(0, 4).reduce((s, c) => s + c.typical, 0);
  const linkOps = new Set(links.map((l) => l.consumer.id)).size;
  const breakdown = [
    { label: '干员重合', value: Math.min(shared.length, 4) * 2.5, detail: `${shared.length} 名干员同时属于两个盟约` },
    { label: '交叉叠层', value: Math.min(crossBoth.length, 3) * 2 + Math.min(cross.length - crossBoth.length, 4) * 0.75, detail: `${crossBoth.length} 名同时叠两边，${cross.length - crossBoth.length} 名单向叠层` },
    { label: '事件联动', value: Math.min(linkOps, 3) * 2, detail: `${links.length} 条产生→消费关系，涉及 ${linkOps} 个消费方` },
    { label: '叠层效率', value: Math.min(stackSum / 8, 3), detail: `前 4 名交叉叠层者典型每回合约 ${stackSum.toFixed(1)} 层（含一次性折算）` },
    // same scale as 叠层效率 (layers per round / 8): the bond text gives these layers without any extra operator
    ...(bondEffect ? [{ label: '盟约效果叠层', value: Math.min(bondEffect.perRound / 8, 3), detail: `【${bonds.get(bondEffect.from)!.name}】每回合给【${bonds.get(bondEffect.to)!.name}】+${bondEffect.perRound} 层${bondEffect.boosted ? `（${bondEffect.boostAt} 名时 +${bondEffect.boosted}）` : ''}` }] : []),
    { label: '成型难度', value: slots <= 4 ? 2 : slots <= 5 ? 1.5 : slots <= 6 ? 1 : 0, detail: `同时激活至少需 ${slots} 个战场位${slotsM ? `；${A.name}满 ${mA} 人时需 ${slotsM} 位` : ''}` },
  ];
  const cautions: string[] = [];
  if (bId === 'bond.soloShip' || aId === 'bond.soloShip') cautions.push('【独行】要求场上仅 1 名独行干员，会限制其它成员的上场');
  if (slotsM && slotsM > 8) cautions.push(`${A.name} 满编（${mA} 人）与 ${B.name} 无法在 8 个战场位内同时成立`);
  if (!shared.length && !cross.length && !links.length && !bondEffect) cautions.push('两盟约之间没有干员重合、叠层或事件联动，仅为“各自独立生效”的泛用搭配');
  const score = breakdown.reduce((s, x) => s + x.value, 0);
  const reasons: string[] = [];
  if (shared.length) reasons.push(`共享干员：${shared.map((o) => o.name).join('、')}`);
  if (crossBoth.length) reasons.push(`双向叠层：${crossBoth.map((c) => d.operators.find((o) => o.id === c.opId)!.name).join('、')}`);
  if (bondEffect) reasons.push(`盟约效果叠层：【${bonds.get(bondEffect.from)!.name}】休整期结束时所有已激活盟约 +${bondEffect.perRound} 层${bondEffect.boosted ? `（${bondEffect.boostAt} 名不同成员时 +${bondEffect.boosted}）` : ''}，【${bonds.get(bondEffect.to)!.name}】每回合都能拿到`);
  for (const l of links.slice(0, 3)) reasons.push(`事件联动（${l.label}）：${l.producer.name} → ${l.consumer.name}`);
  return { a: aId, b: bId, sharedOpIds: shared.map((o) => o.id), minSlots: slots, minSlotsMilestone: slotsM, crossStackers: cross, links, bondEffect, score, breakdown, grade: 'C', reasons, cautions };
}

/** Analyse every (core, other) pair and assign grades by score percentile. */
export function analyzeAllPairs(d: SeasonData): PairAnalysis[] {
  const cache = new Map();
  const core = d.bonds.filter((b) => b.kind === 'core');
  const res: PairAnalysis[] = [];
  for (const a of core) for (const b of d.bonds) {
    if (a.id === b.id) continue;
    if (b.kind === 'core' && b.id < a.id) continue; // core×core once
    res.push(analyzePair(d, a.id, b.id, cache));
  }
  const scored = res.filter((p) => p.score > 0).map((p) => p.score).sort((x, y) => y - x);
  // score threshold for the top fraction f. A tie group straddling the cut goes to the side that holds most of it:
  // a plain “score ≥ value at the cut index” put a whole 13-way tie into S (33 S instead of ~20) and flipped all of it
  // whenever one pair's score moved by a fraction.
  const q = (f: number) => {
    if (!scored.length) return 0;
    const k = Math.min(scored.length - 1, Math.floor(scored.length * f));
    const v = scored[k], first = scored.indexOf(v), last = scored.lastIndexOf(v);
    return k - first + 1 >= last - k || first === 0 ? v : scored[first - 1];
  };
  const [qS, qA, qB] = [q(0.1), q(0.3), q(0.6)];
  for (const p of res) {
    const hasData = p.sharedOpIds.length || p.crossStackers.length || p.links.length || p.bondEffect;
    if (!hasData) p.grade = 'not_recommended';
    else if (p.minSlotsMilestone && p.minSlotsMilestone > 8 && p.score >= qA) p.grade = 'conditional';
    else p.grade = p.score >= qS ? 'S' : p.score >= qA ? 'A' : p.score >= qB ? 'B' : 'C';
  }
  return res.sort((x, y) => y.score - x.score);
}

export const GRADE_LABEL: Record<PairAnalysis['grade'], string> = {
  S: 'S 级', A: 'A 级', B: 'B 级', C: 'C 级', conditional: '特定条件成立', not_recommended: '不推荐（无联动）',
};
