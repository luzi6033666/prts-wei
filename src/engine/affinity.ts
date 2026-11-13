/**
 * Strategy → bond affinity. Evidence-based only:
 *  - declared relation (relateBondList / bond named in strategy text)  [data]
 *  - event production/consumption between strategy text and bond members' traits [keyword, shown as evidence]
 *  - trigger families: strategy manipulates a trigger type (获得时 / 休整期结束时 / 精锐 / 装备 / 刷新 / 激活盟约数 / 已激活所有盟约)
 *    and a bond's members carry components of that trigger type [data]
 */
import type { SeasonData, Strategy, Bond, Operator } from '@/lib/schema';
import { producerTags, consumerTags, bondConsumerTags, EVENT_TAGS } from './synergy';

export interface AffinityEvidence { kind: 'declared' | 'event' | 'trigger_family' | 'partner'; text: string; weight: number }
export interface BondAffinity { bondId: string; score: number; evidence: AffinityEvidence[] }

export interface StrategyProfile {
  families: { id: string; label: string }[];
  producer: string[];
  /** partner bond suggested by the family (e.g. 投资人 for 获得时) */
  partnerHints: { bondId: string; why: string }[];
  objectiveHint: 'overall' | 'multi_bond' | 'fastest_stacking' | 'lowest_cost';
  generic: boolean;
}

const FAMILIES: { id: string; label: string; rx: RegExp; trigger?: string; partner?: { bondId: string; why: string }; objective?: StrategyProfile['objectiveHint'] }[] = [
  { id: 'on_gain', label: '“获得时”类特质', rx: /获得时/, trigger: 'on_gain', partner: { bondId: 'bond.investShip', why: '【投资人】使“获得时”类特质触发 2 次' } },
  { id: 'prep_end', label: '“休整期结束时”类特质', rx: /休整期结束时>类特质|<休整期结束时>类/, trigger: 'prep_end' },
  { id: 'elite', label: '精锐干员', rx: /精锐/, partner: { bondId: 'bond.suntShip', why: '【绝技】按场上精锐干员数激活' } },
  { id: 'active_count', label: '激活盟约数量', rx: /激活盟约时|种以上激活盟约/, objective: 'multi_bond' },
  { id: 'all_bonds', label: '单名干员的所有已激活盟约', rx: /已激活的所有盟约|所有已激活盟约/ },
  // 道具“装备时销毁”（寻呼模块、信标）只是借装备栏触发效果，不形成携带装备 → 不归入装备类（见 equipmentText）
  { id: 'equipment', label: '装备', rx: /装备/ },
  { id: 'gain_unit', label: '获得干员/搜牌', rx: /免费获取其中1名|免费获得其中1名|获得他的复制体/ },
  { id: 'refresh', label: '刷新调度中心', rx: /刷新/ },
  { id: 'economy', label: '资金', rx: /资金/, objective: 'lowest_cost' },
  { id: 'redeploy', label: '部署/复活/击倒', rx: /再部署|复活|被击倒|使其击倒/ },
  { id: 'stack_cap', label: '叠层上限', rx: /叠层上限/, objective: 'fastest_stacking' },
];

/** Strategy text with destroy-on-equip items removed: “<寻呼模块>：装备时销毁，…” never becomes carried equipment. */
export function equipmentText(effect: string): string {
  return effect.replace(/<[^>]+>：装备时销毁[^<]*/g, '').replace(/[（(]无法对<装备时销毁>的装备使用[）)]/g, '').replace(/装备时销毁/g, '');
}

/** Strategy hands a special unit with its own equipment slots (暴躁铁皮): the equipment is carried by that unit. */
export function grantedCarrier(s: Strategy): string | null {
  return /可以装备\d+件装备的特殊干员<([^>]+)>/.exec(s.effect)?.[1] ?? null;
}

/** Strategy itself produces equipment items (random equipment / free picks / temporary copies). */
const producesEquipment = (s: Strategy) => /获得\d*件[^，。]*装备|出现\d+件装备|出现1件新的装备|暂时获得该装备|特殊装备/.test(equipmentText(s.effect));

export function profileStrategy(s: Strategy): StrategyProfile {
  const eq = equipmentText(s.effect);
  const fam = FAMILIES.filter((f) => (f.id === 'equipment' ? f.rx.test(eq) : f.rx.test(s.effect)));
  const producer = producerTags(s.effect);
  if (/刷新/.test(s.effect) && !producer.includes('refresh')) producer.push('refresh');
  return {
    families: fam.map((f) => ({ id: f.id, label: f.label })),
    producer,
    partnerHints: fam.flatMap((f) => (f.partner ? [f.partner] : [])),
    objectiveHint: fam.find((f) => f.objective)?.objective ?? 'overall',
    generic: !s.relatedBondIds.length && !producer.length && !fam.some((f) => ['on_gain', 'prep_end', 'all_bonds', 'equipment', 'refresh', 'redeploy', 'elite', 'active_count'].includes(f.id)),
  };
}

function members(d: SeasonData, b: Bond): Operator[] {
  return d.operators.filter((o) => o.bondIds.includes(b.id) && !o.isSpecial);
}

export function bondAffinities(d: SeasonData, s: Strategy): BondAffinity[] {
  const prof = profileStrategy(s);
  const out: BondAffinity[] = [];
  for (const b of d.bonds) {
    const ev: AffinityEvidence[] = [];
    if (s.relatedBondIds.includes(b.id)) ev.push({ kind: 'declared', text: `策略直接关联【${b.name}】（${s.declaredBondIds.includes(b.id) ? '解包 relateBondList' : '策略文本点名'}）`, weight: 10 });
    const ms = members(d, b);
    for (const tag of prof.producer) {
      const cons = ms.filter((o) => consumerTags(o).some((c) => c.tag === tag));
      const bondCons = bondConsumerTags(b).includes(tag);
      if (cons.length || bondCons) {
        const g = EVENT_TAGS.find((x) => x.id === tag)!;
        ev.push({ kind: 'event', text: `策略产生「${g.label}」，${bondCons ? `【${b.name}】效果本身受益` : ''}${cons.length ? `成员 ${cons.map((o) => o.name).join('、')} 的特质以此叠层` : ''}`, weight: 2 * cons.length + (bondCons ? 3 : 0) });
      }
    }
    for (const f of prof.families) {
      const fam = FAMILIES.find((x) => x.id === f.id)!;
      if (fam.trigger) {
        const n = ms.filter((o) => o.trait.components.base.some((c) => c.triggers.includes(fam.trigger as never) && c.kind === 'add_layers')).length;
        if (n) ev.push({ kind: 'trigger_family', text: `【${b.name}】有 ${n} 名成员的叠层特质属于${f.label}`, weight: 1.5 * n });
      }
      if (f.id === 'all_bonds') {
        const n = ms.filter((o) => o.bondIds.length >= 3).length;
        if (n) ev.push({ kind: 'trigger_family', text: `【${b.name}】有 ${n} 名三盟约成员，单次可同时推进 3 个盟约`, weight: 1.5 * n });
      }
      if (f.id === 'equipment' && bondConsumerTags(b).includes('equip')) {
        // the bond only buffs its own members that carry equipment: the carrier must be a member
        const unit = grantedCarrier(s);
        const unitOp = unit ? d.operators.find((o) => o.name === unit) : undefined;
        if (unit && !(unitOp?.bondIds.includes(b.id))) continue;
        if (unit) ev.push({ kind: 'trigger_family', text: `【${b.name}】效果作用于携带装备的成员，${unit}本身属于【${b.name}】`, weight: 5 });
        else if (producesEquipment(s)) ev.push({ kind: 'trigger_family', text: `【${b.name}】效果作用于携带装备的【${b.name}】干员；本策略额外提供装备（前提：把装备交给【${b.name}】成员携带）`, weight: 5 });
        else ev.push({ kind: 'trigger_family', text: `【${b.name}】效果作用于携带装备的【${b.name}】干员；本策略只改变装备的价格/复制，不直接产出装备`, weight: 2 });
      }
      if (f.id === 'elite' && b.id === 'bond.suntShip') ev.push({ kind: 'partner', text: '【绝技】按精锐干员数激活', weight: 4 });
    }
    for (const h of prof.partnerHints) if (h.bondId === b.id && !ev.some((e) => e.kind === 'partner')) ev.push({ kind: 'partner', text: h.why, weight: 4 });
    const score = ev.reduce((x, e) => x + e.weight, 0);
    if (score > 0) out.push({ bondId: b.id, score, evidence: ev });
  }
  return out.sort((x, y) => y.score - x.score);
}