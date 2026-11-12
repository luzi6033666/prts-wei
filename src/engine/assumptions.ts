/**
 * Modelling assumptions. Every number here is NOT game data: it is an explicit, user-adjustable
 * assumption used where game tables do not define runtime behaviour (battle length, kill counts...).
 * UI must surface these values next to any result that depends on them.
 */
export interface Assumptions {
  /** seconds of combat per battle phase */
  battleSeconds: number;
  /** fraction of a per-event cap that is actually reached for condition-based events (kills, freeze, fear...) */
  conditionalCapShare: number;
  /** event count per battle when a per-event component has no cap */
  uncappedEventsPerBattle: number;
  /** redeploys per battle beyond the initial deployment */
  redeploysPerBattle: number;
  /** operators gained (bought/received) per round */
  charsGainedPerRound: number;
  /** manual shop refreshes per round */
  refreshesPerRound: number;
  /** gold spent per round */
  goldSpentPerRound: number;
  /** operators sitting in the deck (bench) */
  deckSize: number;
  /** operators carrying equipment on board */
  equippedOnBoard: number;
  /** allies alive at battle end */
  aliveAtBattleEnd: number;
  /** operators in the same row as the trait owner */
  rowSize: number;
  /** shop (调度中心) level used for shop-level scaled effects */
  shopLevel: number;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  battleSeconds: 60,
  conditionalCapShare: 0.5,
  uncappedEventsPerBattle: 3,
  redeploysPerBattle: 0,
  charsGainedPerRound: 2,
  refreshesPerRound: 2,
  goldSpentPerRound: 10,
  deckSize: 4,
  equippedOnBoard: 4,
  aliveAtBattleEnd: 6,
  rowSize: 3,
  shopLevel: 4,
};

export const ASSUMPTION_LABELS: Record<keyof Assumptions, string> = {
  battleSeconds: '每场战斗时长（秒）',
  conditionalCapShare: '条件触发类达到上限的比例',
  uncappedEventsPerBattle: '无上限事件每场触发次数',
  redeploysPerBattle: '每场额外再部署次数',
  charsGainedPerRound: '每回合获得干员数',
  refreshesPerRound: '每回合主动刷新次数',
  goldSpentPerRound: '每回合消耗资金',
  deckSize: '整备区干员数',
  equippedOnBoard: '场上携带装备的干员数',
  aliveAtBattleEnd: '战斗结束时存活干员数',
  rowSize: '同一行干员数',
  shopLevel: '调度中心等级',
};
