/**
 * Round timeline for a lineup: cumulative layers per target bond and the round each layer milestone is reached.
 * Model (stated in UI): from `formRound` on, the lineup produces its typical per-round layers; one-shot layers land at
 * formRound. Earlier partial lineups are ignored (conservative). Milestones come from bond text (每N层 / 达到N层).
 * The last round is the 领袖轮: “领袖轮战斗中无法通过战斗内效果叠加层数” (PRTS 帮助页, C), so that round only gets the
 * prep-phase part (typical − battle). 联防阶段 is a phase inside every round, not a round of its own: the 作战阶段 before
 * it still stacks, so it does not remove a round here.
 */
import type { Bond } from '@/lib/schema';
import type { LineupMetrics } from './lineup';

export interface TimelineRow { round: number; layers: Record<string, number> }
export interface MilestoneHit { bondId: string; label: string; threshold: number; round: number | null }

export function layerTimeline(m: LineupMetrics, bonds: Bond[], targets: string[], formRound: number, totalRounds: number, bossRound: number | null = totalRounds) {
  const rows: TimelineRow[] = [];
  const acc: Record<string, number> = {};
  for (let r = 1; r <= totalRounds; r++) {
    const layers: Record<string, number> = {};
    for (const b of targets) {
      const v = m.perBond[b];
      if (r < formRound || !v) { layers[b] = 0; continue; }
      if (r === formRound) acc[b] = v.oneShot;
      acc[b] += r === bossRound ? Math.max(0, v.typical - (v.battle ?? 0)) : v.typical;
      layers[b] = Math.round(acc[b]);
    }
    rows.push({ round: r, layers });
  }
  const hits: MilestoneHit[] = [];
  for (const b of targets) {
    const bond = bonds.find((x) => x.id === b);
    for (const ms of bond?.effect.milestones ?? []) {
      if (ms.type === 'people') continue;
      const thresholds = ms.type === 'reach_layers' ? [ms.value] : [ms.value, ms.value * 2, ms.value * 4].filter((x) => x <= 400);
      for (const th of thresholds) hits.push({ bondId: b, label: ms.type === 'reach_layers' ? ms.label : `累计 ${th} 层（${ms.label}）`, threshold: th, round: rows.find((x) => x.layers[b] >= th)?.round ?? null });
    }
  }
  return { rows, hits };
}

/** Shop (调度中心) upgrade cost table for a mode: base price, -1 per round waited (min 0), per PRTS help page. */
export function shopTable(shopLevels: Record<string, { shopLevel: number; initialUpgradePrice: number; charChessCount: number; itemCount: number }> | null | undefined) {
  if (!shopLevels) return [];
  return Object.values(shopLevels).sort((a, b) => a.shopLevel - b.shopLevel).map((x) => ({ level: x.shopLevel, upgradePrice: x.initialUpgradePrice, slots: x.charChessCount, items: x.itemCount }));
}
