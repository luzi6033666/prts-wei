/**
 * Pure label / formatting helpers. Safe for both server and client components (no fs).
 * Labels marked as "推测" in UI are interpretations of raw unpacked codes, not game text.
 */
import type { Confidence } from './schema';

export const CONF_DESC: Record<Confidence, string> = {
  A: 'A 级：游戏内实测，或官方明确说明',
  B: 'B 级：多个可靠来源一致（解包与 PRTS 吻合，同源于客户端数据）',
  C: 'C 级：单一可靠来源',
  D: 'D 级：玩家经验或推算，没实测过',
};

export const PROF_ORDER = ['PIONEER', 'WARRIOR', 'TANK', 'SNIPER', 'CASTER', 'MEDIC', 'SUPPORT', 'SPECIAL'];
export const PROF_NAME: Record<string, string> = {
  PIONEER: '先锋', WARRIOR: '近卫', TANK: '重装', SNIPER: '狙击', CASTER: '术师', MEDIC: '医疗', SUPPORT: '辅助', SPECIAL: '特种',
};
export const profRank = (p: string | null) => { const i = PROF_ORDER.indexOf(p ?? ''); return i < 0 ? 99 : i; };

export const ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ'];
export const tierLabel = (t: number) => ROMAN[t] ?? String(t);

export const PHASE_LABEL: Record<string, string> = { open: '开放期', revision: '修订期', terminated: '终止期', ended: '已结束', archived: '旧版本存档' };

export const DATE_LABEL: Record<string, string> = {
  balanceUpdate: '更新调整', plannedOpen: '计划开放', actualOpen: '实际开放', seasonEnd: '赛季结束', contentUpdate: '序列内容更新',
  revisionPeriod: '修订期开始', terminationPeriod: '终止期开始',
};
export const DATE_ORDER = ['plannedOpen', 'actualOpen', 'contentUpdate', 'revisionPeriod', 'terminationPeriod', 'seasonEnd'];

/** Trigger ids come from the trait text tags (<获得时> etc.). */
export const TRIGGER_LABEL: Record<string, string> = {
  on_gain: '获得时', prep_end: '休整期结束时', prep_start: '进入休整期时', battle_start: '战斗开始时', battle_end: '战斗结束时',
  in_battle: '战斗中', on_sell: '售出时', on_refresh: '刷新时', passive: '无时机标签',
};

/** Parser event codes -> short Chinese description. Unlisted codes are shown raw. */
export const EVENT_LABEL: Record<string, string> = {
  gain: '获得', prep_end: '休整期结束', prep_start: '休整期开始', deploy: '部署', skill_start: '开启技能', battle_start: '战斗开始',
  sell: '售出', self_down: '自身被击倒', self_kill_enemy: '自身击倒敌人', enemy_killed_in_range: '攻击范围内敌人被击倒',
  enemy_frozen_in_range: '攻击范围内敌人冻结', enemy_feared_in_range: '攻击范围内敌人恐惧', enemy_killed_around12: '周围12格敌人被击倒',
  per_refresh_this_round: '本回合每次刷新', first_manual_refresh: '首次手动刷新', per_3_gold_spent: '每花费3资金',
  per_char_gained_this_round: '本回合每获得一名干员', ally_deploy_in_range: '范围内友方部署',
  // named from the trait texts that use them
  sell_price: '售出价格', shop_level: '调度中心等级', per_alive_ally: '每名存活的我方干员', element_burst: '周围敌人元素损伤爆发',
  self_kill_any: '自身击倒敌人或我方干员', per_bond_char_on_board: '场上每名该盟约干员', per_char_in_row: '同一行每名干员',
  per_equipped_on_board: '场上每名携带装备的干员', deal_damage: '造成伤害', per_distinct_tier_bond_char: '场上每名不同阶的该盟约干员',
  sleep_or_stun_around: '周围单位沉睡或眩晕', per_deck_char: '整备区每名干员',
};

export const KIND_LABEL: Record<string, string> = {
  add_layers: '叠层', convert_temp_layers: '临时层数转化', scale_self_by_layers: '自身随层数成长', scale_by_layers: '随层数成长',
  scale_area_by_layers: '范围随层数成长', stack_cap_modifier: '叠层上限修正', equipment_gain: '获得装备', unit_gain: '获得干员',
  damage_type: '伤害类型变化', economy_price: '经济·价格', economy_refresh: '经济·刷新', economy_gold: '经济·资金',
  sp_support: '技力', summon_from_deck: '从整备区召唤', stat_bonus: '属性加成', debuff: '负面效果', merge_rule: '合成规则',
  grant_trait: '赋予特质', copy_trait: '复制特质', redeploy: '再部署', retrigger_on_gain: '重复触发获得效果', bond_enhance: '盟约强化', stack_amount_modifier: '每次叠层数量加成',
};

export const TARGET_MODE_LABEL: Record<string, string> = {
  explicit: '指定盟约', self_bonds: '自身所属盟约', self_and_front: '自身及身前一格干员的盟约', self_and_behind: '自身及身后一格干员的盟约',
  self_and_summoned: '自身及被召唤干员的盟约', deck_each: '整备区各干员的盟约', most_layers: '层数最多的盟约', all_active_core: '所有已激活核心盟约', all_active_additional: '所有已激活附加盟约',
  all_active: '所有已激活盟约', carrier_bonds: '携带者所属盟约', target_unit_bonds: '目标干员的已激活盟约',
  random_unit_bonds: '随机一个已激活的盟约',
};

export const CAP_SCOPE_LABEL: Record<string, string> = { round: '每回合', battle: '每场战斗', per_unit_round: '每名干员每回合' };

/** activeCondition semantics are inferred (they agree with the effect texts but are not documented). */
export const CONDITION_LABEL: Record<string, string> = {
  BOARD: '仅计算战场上的不同成员干员',
  BOARD_AND_DECK: '战场与整备区的成员干员都计入',
  BOARD_ALL_CHESS: '战场上所有符合条件的棋子都计入（该盟约无固定成员名单）',
};

export const MODE_TYPE_LABEL: Record<string, string> = { LOCAL: '本地', MULTI: '联合模拟', SINGLE: '个人模拟' };
export const SKILL_TYPE_LABEL: Record<string, string> = { ACTIVE: '主动', PASSIVE: '被动', NONE: '无' };
export const BAND_TYPE_LABEL: Record<string, string> = { GENERAL: '通用分队', BONDRELEVANT: '盟约关联' };

export function availText(availType: string | null, count: number): { text: string; guess: boolean } {
  if (!availType) return { text: '未收录', guess: false };
  if (availType === 'ROUND_RESET') return { text: '每回合可用 ' + count + ' 次', guess: false };
  if (availType === 'DEFAULT') return { text: '游戏数据没写次数限制', guess: false };
  if (availType === 'ALL_LIMIT') return { text: '共 ' + count + ' 次（推测为整局总次数）', guess: true };
  if (availType === 'COOLDOWN') return { text: '冷却 ' + count + '（冷却规则细节未知）', guess: true };
  return { text: availType + ' · ' + count, guess: true };
}

/** Skill codes from the unpacked character table; unlisted codes are shown raw. */
export const SP_TYPE_LABEL: Record<string, string> = { INCREASE_WITH_TIME: '自动回复', INCREASE_WHEN_ATTACK: '攻击回复', INCREASE_WHEN_TAKEN_DAMAGE: '受击回复' };
export const SKILL_TRIGGER_LABEL: Record<string, string> = { MANUAL: '手动开启', AUTO: '自动开启', PASSIVE: '被动' };

/**
 * Locate a bond parameter's formula in the PRTS formula text, e.g. "(35+1×层数)%" for base 0.35 / perStack 0.01.
 * Only numbers that match the unpacked base/perStack (as-is or ×100) are accepted; the clause is returned verbatim.
 */
export function paramFormula(text: string | null | undefined, base: unknown, perStack: unknown): { before: string; formula: string; after: string; baseShown: string; perShown: string; unit: string; scale: number } | null {
  if (!text || typeof base !== 'number' || typeof perStack !== 'number') return null;
  const eq = (shown: number, v: number) => Math.abs(shown - v) < 1e-9 || Math.abs(shown - v * 100) < 1e-6;
  const re = /[(（]\s*(\d+(?:\.\d+)?)\s*[+＋]\s*(\d+(?:\.\d+)?)\s*[×x*]\s*层数\s*[)）]\s*(%|秒)?/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (!eq(a, base) || !eq(b, perStack)) continue;
    const head = text.slice(0, m.index);
    const lastCut = (s: string) => Math.max(...['，', '。', '；', '\n', '>'].map((d) => s.lastIndexOf(d)));
    let cut = lastCut(head);
    // a very short clause ("持续(…)秒") gets the preceding clause for context
    if (cut > 0 && head.length - cut - 1 < 6 && head[cut] === '，') cut = lastCut(head.slice(0, cut));
    const scale = Math.abs(a - base) < 1e-9 && Math.abs(b - perStack) < 1e-9 ? 1 : 100;
    const tail = text.slice(m.index + m[0].length);
    const end = tail.search(/[，。；\n]/);
    return { before: head.slice(cut + 1), formula: m[0], after: end < 0 ? tail : tail.slice(0, end), baseShown: m[1], perShown: m[2], unit: m[3] ?? '', scale };
  }
  return null;
}

/** "2026-11-08T16:00:00+08:00" -> "2026-11-08 16:00 (UTC+08:00)" without timezone conversion. */
export function fmtDate(v: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2})(?::\d{2})?([+-]\d{2}:\d{2}|Z)?)?/.exec(v);
  if (!m) return v;
  return m[1] + (m[2] ? ' ' + m[2] : '') + (m[3] ? ' (UTC' + (m[3] === 'Z' ? '' : m[3]) + ')' : '');
}

export function fmtVal(v: number | string | null | undefined): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6);
  return v;
}

/** Fixed colour per core bond (keyed by id slug). Additional bonds share a neutral tone. */
export const CORE_BOND_COLORS: Record<string, string> = {
  yanShip: '#e0584f', sargonShip: '#d8a92b', victoriaShip: '#4f86d9', kjeragShip: '#8fd0e8', egirShip: '#22b3a2',
  siracusaShip: '#b07aa8', kazimierzShip: '#d98b3a', ursusShip: '#9aa7b4', iberiaShip: '#6aa86a', lethaniaShip: '#9a74e0',
  lateranoShip: '#e88fb8',
};
export const ADDITIONAL_BOND_COLOR = '#7d8790';
export function bondColor(id: string, kind: string): string {
  const s = id.slice(id.indexOf('.') + 1);
  return kind === 'core' ? CORE_BOND_COLORS[s] ?? '#c9b458' : ADDITIONAL_BOND_COLOR;
}

export const href = {
  season: (s: string) => '/' + s + '/',
  bond: (s: string, id: string) => '/' + s + '/bonds/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/',
  op: (s: string, id: string) => '/' + s + '/operators/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/',
  strat: (s: string, id: string) => '/' + s + '/strategies/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/',
  equip: (s: string, id: string) => '/' + s + '/equipment/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/',
  event: (s: string, id: string) => '/' + s + '/events/#' + encodeURIComponent(id),
};