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
export const MANI_BOND = 'bond.maniShip';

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

export const EGIR_VIDEO_REFS = [
  { bvid: 'BV1dLWy6VEwb', t: '04:15', note: '吞噬队列的开头吞掉后面所有干员' },
  { bvid: 'BV1BeWm6ZEX9', t: '07:56', note: '被吃伤害从头到尾 5000、10000、15000' },
  { bvid: 'BV1dLWy6VEwb', t: '03:29', note: '吞噬伤害是物理流失，无视防御、减伤、闪避' },
  { bvid: 'BV1BeWm6ZEX9', t: '06:50', note: '开战按最左一列从上到下部署，阿戈尔优先吃先部署的' },
  { bvid: 'BV1PvWy6hEut', t: '03:07', note: '环形站位：左吃右、上吃下，2×2 成环左上角吃所有人（来自模拟器作者）。' },
] as const;

export function biliUrl(bvid: string, t: string): string {
  const parts = t.split(':').map((x) => parseInt(x, 10));
  const seconds = parts.length === 2 ? parts[0] * 60 + parts[1] : parseInt(t, 10) || 0;
  return `https://www.bilibili.com/video/${bvid}?t=${seconds}`;
}

export const isEgir = (o: Operator) => o.bondIds.includes(EGIR_BOND);
export const isEgirOrMani = (o: Operator) => isEgir(o) || o.bondIds.includes(MANI_BOND);

export function isDevourer(o: Operator, egirActive: boolean): boolean {
  return egirActive && (isEgir(o) || o.bondIds.includes('bond.maniShip'));
}

/** Distinct 阿戈尔 units on the board (by name: “6名不同【阿戈尔】干员”). */
export function egirDistinct(board: Operator[]) {
  return new Set(board.filter(isEgir).map((o) => o.name)).size;
}

export interface OpStat { atk: number; blockCnt: number }
export type StatLookup = (op: Operator, elite: boolean) => OpStat | null
export interface DevourRow { eaterId: string; eatenId: string; layers: number; atk: number | null; block: number | null; usesRevive: boolean }

export function devourRows(
  board: Operator[],
  pairs: { back: string; front: string }[],
  elite: Set<string>,
  stat: StatLookup
): {
  planned: DevourRow[];
  options: DevourRow[];
  revivesUsed: number;
  chains: { headId: string; eatenIds: string[]; layers: number; atk: number | null; block: number | null }[];
} {
  const byId = new Map(board.map((o) => [o.id, o]));
  const planned: DevourRow[] = [];

  for (const p of pairs) {
    const back = byId.get(p.back);
    const front = byId.get(p.front);
    if (!back || !front || !isEgirOrMani(back)) continue;
    const s = stat ? stat(front, elite.has(front.id)) : null;
    planned.push({
      eaterId: p.back,
      eatenId: p.front,
      layers: front.tier,
      atk: s != null ? s.atk : null,
      block: s != null ? s.blockCnt : null,
      usesRevive: isEgirOrMani(front),
    });
  }

  const plannedFronts = new Set(planned.map((r) => r.eatenId));
  const options: DevourRow[] = [];

  for (const o of board) {
    if (isEgirOrMani(o) || plannedFronts.has(o.id)) continue;
    const s = stat ? stat(o, elite.has(o.id)) : null;
    options.push({
      eaterId: '',
      eatenId: o.id,
      layers: o.tier,
      atk: s != null ? s.atk : null,
      block: s != null ? s.blockCnt : null,
      usesRevive: false,
    });
  }

  const revivesUsed = planned.filter((r) => r.usesRevive).length;

  const allEaten = new Set(planned.map((r) => r.eatenId));
  const headIds: string[] = [];
  for (const r of planned) {
    if (!allEaten.has(r.eaterId) && !headIds.includes(r.eaterId)) {
      headIds.push(r.eaterId);
    }
  }

  const eaterToRow = new Map<string, DevourRow>();
  for (const r of planned) {
    eaterToRow.set(r.eaterId, r);
  }

  const chains: { headId: string; eatenIds: string[]; layers: number; atk: number | null; block: number | null }[] = [];
  for (const headId of headIds) {
    const eatenIds: string[] = [];
    let layers = 0;
    let atkSum: number | null = 0;
    let blockSum: number | null = 0;
    let curr = headId;
    const visited = new Set<string>([headId]);

    while (eaterToRow.has(curr)) {
      const row = eaterToRow.get(curr)!;
      if (visited.has(row.eatenId)) break;
      visited.add(row.eatenId);
      eatenIds.push(row.eatenId);
      layers += row.layers;
      if (atkSum != null) {
        if (row.atk != null) atkSum += row.atk;
        else atkSum = null;
      }
      if (blockSum != null) {
        if (row.block != null) blockSum += row.block;
        else blockSum = null;
      }
      curr = row.eatenId;
    }

    chains.push({
      headId,
      eatenIds,
      layers,
      atk: atkSum,
      block: blockSum,
    });
  }

  return { planned, options, revivesUsed, chains };
}

