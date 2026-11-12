/**
 * View helpers for leaders (bosses), special/bounty enemies and battlefield maps (data from scripts/build/build_enemies.py).
 */
import type { Boss, Enemy, GameMap, Mode } from './schema';

export const DAMAGE_LABEL: Record<string, string> = { PHYSIC: '物理', MAGIC: '法术', HEAL: '治疗', NO_DAMAGE: '无伤害', ELEMENT: '元素' };
export const ENEMY_LEVEL_LABEL: Record<string, string> = { NORMAL: '普通', ELITE: '精英', BOSS: '领袖' };
export const STAT_LABEL: Record<string, string> = {
  maxHp: '生命值', atk: '攻击力', def: '防御力', magicResistance: '法术抗性', moveSpeed: '移动速度', attackSpeed: '攻击速度',
  baseAttackTime: '攻击间隔', massLevel: '重量等级', blockCnt: '阻挡数', hpRecoveryPerSec: '每秒生命回复', epDamageResistance: '元素抗性', epResistance: '元素损伤抗性', blockVolume: '占用阻挡数',
};
export const APPLY_WAY_LABEL: Record<string, string> = { MELEE: '近战', RANGED: '远程', NONE: '不攻击', ALL: '近战/远程' };
export const MOTION_LABEL: Record<string, string> = { WALK: '地面', FLY: '空中' };

export const enemySlug = (e: { enemyId: string }) => e.enemyId;
export const bossSlug = (b: { bossId: string }) => b.bossId;
export const mapSlug = (m: { stageId: string }) => m.stageId.replace(/^act3autochess_/, '');
export const enemyHref = (season: string, slug: string) => '/' + season + '/enemies/' + encodeURIComponent(slug) + '/';
export const mapHref = (season: string, m: { stageId: string }) => '/' + season + '/maps/' + encodeURIComponent(mapSlug(m)) + '/';

/** "险境模拟、绝境模拟、规程等级5–20" — consecutive 规程等级 collapsed into a range, order follows modes.json. */
export function modesText(ids: string[], modes: Mode[]): string {
  const set = new Set(ids);
  const parts: string[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length) parts.push(run.length === 1 ? '规程等级' + run[0] : '规程等级' + run[0] + '–' + run[run.length - 1]);
    run = [];
  };
  for (const m of modes) {
    if (!set.has(m.id)) { if (/^mode\.mode_single_\d+$/.test(m.id)) flush(); continue; }
    const n = /^mode\.mode_single_(\d+)$/.exec(m.id);
    if (n) { run.push(Number(n[1])); continue; }
    flush();
    parts.push(m.name);
  }
  flush();
  return parts.join('、');
}

/** Normal leaders first, each followed by its 隐秘核心 variant. */
export function leaderRows(bosses: Boss[]): { base: Boss; hidden: Boss | null }[] {
  const by = new Map(bosses.map((b) => [b.id, b]));
  return bosses.filter((b) => !b.isHidingBoss).map((b) => ({ base: b, hidden: b.hiddenCoreId ? by.get(b.hiddenCoreId) ?? null : null }));
}

export function enemyIndex(d: { enemies?: Enemy[]; bosses?: Boss[] }) {
  return { enemy: new Map((d.enemies ?? []).map((e) => [e.enemyId, e])), boss: new Map((d.bosses ?? []).map((b) => [b.bossId, b])) };
}

export function mapModeShare(m: GameMap, modeId: string): number | null {
  return m.weightShare[modeId] ?? null;
}

export function fmtInt(n: number): string {
  return n.toLocaleString('en-US');
}
