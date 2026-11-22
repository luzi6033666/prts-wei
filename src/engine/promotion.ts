/**
 * Operation planning rules that ARE known (not shop odds, which are server-side):
 *  - Upgrade price: each shop level has an initial upgrade price (解包 shopLevelDataDict, B); it drops by 1 per round
 *    (min 0) and resets after an upgrade (PRTS 帮助页, C).
 *  - Promotion reward: 3 identical initial operators → elite + a temporary shop of 3 operators at tier
 *    min(shopLevel + 1, 6), free, pick 1 (PRTS 帮助页, C). 星极 needs only 2 copies (trait, B).
 *  - 二重奏 (复奏分队): the first promotion each round grants one extra promotion reward (strategy text, B).
 * The planner turns a shop-level path + promotions-per-round into upgrade gold per round and free high-tier picks.
 * It does NOT know gold income or shop odds; those stay user inputs / community experience.
 */
export interface ShopLevelRow { level: number; upgradePrice: number }

export interface PlanRound { round: number; shopLevel: number; promotions: number }
export interface PlanResultRound {
  round: number; shopLevel: number; upgradedTo: number | null; upgradeGold: number;
  promotions: number; rewardTier: number | null; rewardPicks: number;
}
export interface PlanResult { rounds: PlanResultRound[]; totalUpgradeGold: number; picksByTier: Record<number, number>; notes: string[] }

export function planOperation(levels: ShopLevelRow[], path: PlanRound[], opts: { duet?: boolean } = {}): PlanResult {
  const price = (lv: number) => levels.find((x) => x.level === lv)?.upgradePrice ?? 99;
  let cur = 1, waited = 0;
  const rounds: PlanResultRound[] = [];
  const picksByTier: Record<number, number> = {};
  const notes: string[] = [];
  for (const p of path) {
    let gold = 0; let upgradedTo: number | null = null;
    // rounds waited since the last upgrade reduce the price of the next one by 1 each (min 0)
    while (cur < p.shopLevel) {
      const cost = Math.max(0, price(cur) - waited);
      gold += cost; cur += 1; waited = 0; upgradedTo = cur;
    }
    const tier = p.promotions > 0 ? Math.min(cur + 1, 6) : null;
    const picks = p.promotions + (opts.duet && p.promotions > 0 ? 1 : 0);
    if (tier) picksByTier[tier] = (picksByTier[tier] ?? 0) + picks;
    rounds.push({ round: p.round, shopLevel: cur, upgradedTo, upgradeGold: gold, promotions: p.promotions, rewardTier: tier, rewardPicks: picks });
    waited += 1;
  }
  if (opts.duet) notes.push('二重奏：每回合首次晋升额外获得 1 次晋升奖励（策略原文）');
  notes.push('晋升奖励：刷出 3 名“调度中心等级 + 1 阶”（最高 6 阶）干员免费 3 选 1（来自 PRTS，单一来源）。');
  notes.push('同一回合内先升级再晋升时，按升级后的等级计算奖励阶级；本表假设晋升发生在当回合升级之后');
  return { rounds, totalUpgradeGold: rounds.reduce((s, r) => s + r.upgradeGold, 0), picksByTier, notes };
}

/** Preset paths (assumptions, labelled in UI). */
export const PLAN_PRESETS: { id: string; label: string; source: string; duet: boolean; path: (n: number) => PlanRound[] }[] = [
  {
    id: 'duet_l1', label: '复奏一本流：一本停 3 回合后直升四本', duet: true,
    source: '社区参考：BV1qEWt6TELq「1本待3回合然后跳4本碰5本」，BV1eDWM6CEGF（玩家经验）。',
    path: (n) => Array.from({ length: n }, (_, i) => ({ round: i + 1, shopLevel: i < 3 ? 1 : i < 6 ? 4 : i < 9 ? 5 : 6, promotions: 1 })),
  },
  {
    id: 'steady', label: '常规升本：约每 2 回合升 1 级', duet: false,
    source: '这里的假设（非社区数据）',
    path: (n) => Array.from({ length: n }, (_, i) => ({ round: i + 1, shopLevel: Math.min(6, 1 + Math.floor(i / 2)), promotions: i >= 2 ? 1 : 0 })),
  },
  {
    id: 'l2_hold', label: '二本运营：二本停到中期再升本', duet: false,
    source: '社区：二本森蚺精灵奥（BV1poWu6bENz 等，玩家经验）；回合数为本站假设',
    path: (n) => Array.from({ length: n }, (_, i) => ({ round: i + 1, shopLevel: i < 1 ? 1 : i < 6 ? 2 : Math.min(6, 2 + (i - 5)), promotions: i >= 1 ? 1 : 0 })),
  },
];
