/**
 * Bond activation for a given board (+ deck). Rules come from bond data:
 *  - activation.count distinct members on board (activeCondition BOARD)
 *  - BOARD_AND_DECK: deck members also count (远见/投资人 — text: “整备区的…干员也可用于激活盟约”)
 *  - BOARD_ALL_CHESS (绝技): counts elite operators on board, any bond
 *  - 独行 (soloShip): active only while exactly activation.count members are on board (text: 2名及以上时失效)
 *  - 调和 (maniShip): when active, every core bond with ≥1 member on board gets +1 count  [ASSUMPTION: “场上核心盟约”
 *    interpreted as core bonds present on board; by default the +1 does NOT count toward later phases such as
 *    “在场6名不同…” (maniCountsForPhases=false) because the text only mentions activation count]
 * Milestones: phaseCounts beyond the first (e.g. 6 for core bonds) evaluated on distinct member count.
 */
import type { Bond, Operator } from '@/lib/schema';

export interface BondState {
  bondId: string;
  name: string;
  kind: Bond['kind'];
  count: number;
  required: number;
  active: boolean;
  phaseReached: number[];
  nextPhase: number | null;
  missing: number;
  /** distinct real members counted (before 调和 bonus) */
  distinct: number;
  note?: string;
}

export interface ActivationInput {
  board: Operator[];
  deck?: Operator[];
  /** operator ids considered elite (精锐) */
  elite?: Set<string>;
  bonds: Bond[];
  /** whether 调和's +1 also counts toward later phases (“在场6名不同…”). Unknown in game; default false (conservative). */
  maniCountsForPhases?: boolean;
}

export const SOLO_BOND = 'bond.soloShip';
export const MANI_BOND = 'bond.maniShip';
export const SUNT_BOND = 'bond.suntShip';

export function computeActivation({ board, deck = [], elite = new Set(), bonds, maniCountsForPhases = false }: ActivationInput): BondState[] {
  const distinct = (ops: Operator[]) => [...new Map(ops.map((o) => [o.id, o])).values()];
  const b = distinct(board), dk = distinct(deck);
  const states: BondState[] = bonds.map((bond) => {
    let count: number;
    if (bond.activation.condition === 'BOARD_ALL_CHESS') count = b.filter((o) => elite.has(o.id)).length;
    else {
      count = b.filter((o) => o.bondIds.includes(bond.id)).length;
      if (bond.activation.condition === 'BOARD_AND_DECK') count += dk.filter((o) => o.bondIds.includes(bond.id) && !b.some((x) => x.id === o.id)).length;
    }
    const required = bond.activation.count;
    let active = count >= required;
    let note: string | undefined;
    if (bond.id === SOLO_BOND && count > required) { active = false; note = '在场 2 名及以上【独行】干员时失效'; }
    return { bondId: bond.id, name: bond.name, kind: bond.kind, count, required, active, phaseReached: [], nextPhase: null, missing: Math.max(0, required - count), note, distinct: count };
  });
  const mani = states.find((s) => s.bondId === MANI_BOND);
  if (mani?.active) {
    for (const s of states) if (s.kind === 'core' && s.count > 0) {
      s.count += 1; s.active = s.count >= s.required; s.missing = Math.max(0, s.required - s.count);
      s.note = (s.note ? s.note + '；' : '') + '【调和】让激活人数 +1（按“只对场上已有成员的核心盟约生效”理解，是推断）';
    }
  }
  for (const s of states) {
    const bond = bonds.find((x) => x.id === s.bondId)!;
    const phases = bond.activation.phaseCounts.length ? bond.activation.phaseCounts : [bond.activation.count];
    const phaseCount = (p: number, i: number) => (i === 0 ? s.count : maniCountsForPhases ? s.count : s.distinct) >= p;
    s.phaseReached = phases.filter((p, i) => phaseCount(p, i) && (s.bondId !== SOLO_BOND || s.active));
    s.nextPhase = phases.find((p, i) => !phaseCount(p, i)) ?? null;
  }
  return states;
}