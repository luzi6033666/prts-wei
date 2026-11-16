/**
 * Layers produced by a bond's own effect text (not by operator traits). Three bonds do this in 规程 S1:
 *  - 【助力】 “休整期结束时，使当前所有已激活的盟约层数+2 / <在场3名不同【助力】干员>改为层数+4” (盟约效果原文):
 *    a fixed prep-phase gain for every active bond that has layers — modelled here.
 *  - 【阿戈尔】 devour: “战斗开始时…吞噬身前一格干员…并叠加等于被吞噬者等阶的盟约层数” (盟约效果原文). It depends on who
 *    stands in front of whom, so it is modelled as a positional pair in positional.ts using the helpers below.
 *  - 【乌萨斯】 kills give temporary layers only (battle-scoped) — not counted, like every temporary layer.
 * Bonds without layers (activation.noStack: 协防干员 / 调和 / 独行 / 绝技) receive nothing.
 */
import type { Bond, Operator } from '@/lib/schema';
import type { BondState } from './activation';

export const EGIR_BOND = 'bond.egirShip';

/** “所有已激活的盟约层数+N”, with the “<在场K名不同【X】干员>改为层数+M” upgrade, parsed from the bond text. */
export function allActiveLayerBonus(b: Bond): { base: number; boosted: number | null; boostAt: number | null } | null {
  const t = b.effect.text ?? b.effect.textGame ?? '';
  const m = /所有已激活的?盟约层数\+(\d+)/.exec(t);
  if (!m) return null;
  const up = /<在场(\d+)名不同【[^】]+】干员>改为层数\+(\d+)/.exec(t);
  return { base: Number(m[1]), boosted: up ? Number(up[2]) : null, boostAt: up ? Number(up[1]) : null };
}

export interface BondLayer { bondId: string; typical: number; floor: number; oneShot: number; inBattle: boolean; from: string; why: string }

/** Prep-phase layers that active bonds give to every active bond (助力). Fixed by text → floor = typical. */
export function bondLevelLayers(states: BondState[], bonds: Bond[]): BondLayer[] {
  const byId = new Map(bonds.map((b) => [b.id, b]));
  const active = states.filter((s) => s.active);
  const out: BondLayer[] = [];
  for (const src of active) {
    const b = byId.get(src.bondId);
    const bonus = b && allActiveLayerBonus(b);
    if (!b || !bonus) continue;
    const amount = bonus.boosted != null && bonus.boostAt != null && src.distinct >= bonus.boostAt ? bonus.boosted : bonus.base;
    for (const s of active) {
      if (byId.get(s.bondId)?.activation.noStack) continue;
      out.push({ bondId: s.bondId, typical: amount, floor: amount, oneShot: 0, inBattle: false, from: b.id, why: `【${b.name}】休整期结束时，所有已激活盟约层数 +${amount}` });
    }
  }
  return out;
}

/** Devour rule pieces (盟约效果原文 + 机制研究 mech.deploy.egir_devour). */
export const EGIR = {
  /** 6 distinct 阿戈尔 on the board: “前3名【阿戈尔】干员首次被击倒时立刻复活” */
  revivePhase: 6,
  reviveQuota: 3,
  damage: 5000,
};

export const isEgir = (o: Operator) => o.bondIds.includes(EGIR_BOND);

/** Distinct 阿戈尔 units on the board (by name: “6名不同【阿戈尔】干员”). */
export function egirDistinct(board: Operator[]) {
  return new Set(board.filter(isEgir).map((o) => o.name)).size;
}
