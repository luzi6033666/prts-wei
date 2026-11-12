/**
 * Bidirectional relation index built purely from entity IDs (never from free-text search).
 * Works in both server and client code; input is a SeasonData object.
 */
import type { SeasonData, Bond, Operator, Strategy, Equipment, TraitComponent } from './schema';

export interface Relations {
  bond: Map<string, Bond>;
  op: Map<string, Operator>;
  strat: Map<string, Strategy>;
  equip: Map<string, Equipment>;
  /** bond -> member operators */
  bondMembers: Map<string, string[]>;
  /** bond -> operators whose trait adds layers to it (explicitly named) */
  bondStackers: Map<string, string[]>;
  /** bond -> strategies relating to it */
  bondStrategies: Map<string, string[]>;
  /** bond -> equipment referencing it (theme bond or text) */
  bondEquipment: Map<string, string[]>;
  /** bond -> bonds sharing operators, with shared operator ids */
  bondOverlap: Map<string, Map<string, string[]>>;
  /** operator -> strategies naming the operator */
  opStrategies: Map<string, string[]>;
  /** equipment -> operators that generate / reference it */
  equipOperators: Map<string, string[]>;
  equipStrategies: Map<string, string[]>;
  equipBonds: Map<string, string[]>;
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const a = m.get(k);
  if (a) { if (!a.includes(v)) a.push(v); } else m.set(k, [v]);
}

/** Bond ids a component explicitly targets. */
export function componentBondIds(c: TraitComponent): string[] {
  return c.target?.bondIds ?? c.bondIds ?? [];
}

export function buildRelations(d: SeasonData): Relations {
  const r: Relations = {
    bond: new Map(d.bonds.map((b) => [b.id, b])),
    op: new Map(d.operators.map((o) => [o.id, o])),
    strat: new Map(d.strategies.map((s) => [s.id, s])),
    equip: new Map(d.equipment.map((e) => [e.id, e])),
    bondMembers: new Map(), bondStackers: new Map(), bondStrategies: new Map(), bondEquipment: new Map(),
    bondOverlap: new Map(), opStrategies: new Map(), equipOperators: new Map(), equipStrategies: new Map(), equipBonds: new Map(),
  };
  for (const b of d.bonds) {
    r.bondMembers.set(b.id, [...b.memberIds]);
    for (const e of b.equipmentRefIds) { push(r.bondEquipment, b.id, e); push(r.equipBonds, e, b.id); }
  }
  for (const o of d.operators) {
    for (const c of [...o.trait.components.base, ...o.trait.components.elite]) {
      if (c.kind === 'add_layers' || c.kind === 'convert_temp_layers') for (const b of componentBondIds(c)) push(r.bondStackers, b, o.id);
    }
    for (const e of o.equipmentRefIds) push(r.equipOperators, e, o.id);
    for (let i = 0; i < o.bondIds.length; i++) for (let j = 0; j < o.bondIds.length; j++) {
      if (i === j) continue;
      const m = r.bondOverlap.get(o.bondIds[i]) ?? new Map<string, string[]>();
      r.bondOverlap.set(o.bondIds[i], m);
      push(m, o.bondIds[j], o.id);
    }
  }
  for (const s of d.strategies) {
    for (const b of s.relatedBondIds) push(r.bondStrategies, b, s.id);
    for (const o of s.operatorRefIds) push(r.opStrategies, o, s.id);
    for (const e of s.equipmentRefIds) push(r.equipStrategies, e, s.id);
  }
  for (const e of d.equipment) if (e.themeBondId) { push(r.bondEquipment, e.themeBondId, e.id); push(r.equipBonds, e.id, e.themeBondId); }
  return r;
}

/** URL slug <-> id helpers (ids contain a type prefix with a dot; slugs drop it). */
export const slug = (id: string) => id.slice(id.indexOf('.') + 1);
export const idFrom = (prefix: 'bond' | 'op' | 'strat' | 'equip', s: string) => `${prefix}.${decodeURIComponent(s)}`;
