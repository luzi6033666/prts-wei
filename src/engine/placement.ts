/**
 * Placement suggestion (站位推荐) on a battlefield field grid (data/seasons/<s>/maps.json).
 *
 * Known rules used (with grade):
 *  - Deployable cells: palette.deploy != 'none' and kind not bench/equip (解包 buildableType, B). wall = ranged only.
 *  - “身前一格” = the adjacent cell in the unit's facing direction (rangeId 1-1, B); facing is chosen at deployment
 *    (PRTS 帮助页: swapping units “不改变部署方向”, C). Right-side multiplayer fields are mirrored (C).
 *  - Enemies walk on road cells; ground units on road cells can block.
 * Heuristics (labelled in UI, not game data): blockers (重装/近卫/先锋/特种 melee) prefer road cells, ranged prefer
 * non-road cells within 2 tiles of a road; chains of “身前” pairs are laid out in a straight line along their facing.
 * Ranged units: attack range from range_table (B) — maximise road cells covered. Not modelled: skill range changes, enemy routing/timing, which field each mode uses (field 1 has one bench → assumed single player).
 */
export type Dir = 'right' | 'left' | 'up' | 'down';
const DV: Record<Dir, [number, number]> = { right: [0, 1], left: [0, -1], up: [-1, 0], down: [1, 0] };
export const DIR_ARROW: Record<Dir, string> = { right: '→', left: '←', up: '↑', down: '↓' };

export interface FieldLite {
  width: number; height: number; grid: string[];
  palette: { ch: string; kind: string; deploy: string; heightType?: string | null }[];
  goals?: number[][]; spawns?: number[][];
}
/** diy: 自选干员（无卫戍特质；只按 position/profession 与可选的攻击范围放置） */
export interface UnitLite { id: string; name: string; position: string | null; profession: string | null; isEgir?: boolean; range?: [number, number][] | null; diy?: boolean }
export interface Placement { opId: string; r: number; c: number; dir: Dir; roadCovered?: number }
export interface PlacementResult { placements: Placement[]; satisfied: { back: string; front: string }[]; unsatisfied: { back: string; front: string; why: string }[]; unplaced: string[]; notes: string[] }

const BLOCKER = new Set(['TANK', 'WARRIOR', 'PIONEER', 'SPECIAL']);

export function suggestPlacement(field: FieldLite, units: UnitLite[], pairs: { back: string; front: string }[]): PlacementResult {
  const pal = new Map(field.palette.map((p) => [p.ch, p]));
  const cell = (r: number, c: number) => (r >= 0 && c >= 0 && r < field.height && c < field.width ? pal.get(field.grid[r][c]) : undefined);
  const deployable = (r: number, c: number, ranged: boolean) => {
    const p = cell(r, c);
    if (!p || p.deploy === 'none' || p.kind === 'bench' || p.kind === 'equip') return false;
    if (p.deploy === 'ranged' && !ranged) return false;
    if (p.deploy === 'melee' && ranged) return false;
    return true;
  };
  const road = new Set<string>();
  for (let r = 0; r < field.height; r++) for (let c = 0; c < field.width; c++) if (cell(r, c)?.kind === 'road') road.add(r + ',' + c);
  const nearRoad = (r: number, c: number) => { for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (road.has(r + dr + ',' + (c + dc))) return true; return false; };
  const byId = new Map(units.map((u) => [u.id, u]));
  const isRanged = (u: UnitLite) => u.position === 'RANGED';
  /** road cells inside the unit's attack range when facing dir (range rows point up, cols forward). */
  const covered = (u: UnitLite, r: number, c: number, dir: Dir) => {
    if (!u.range?.length) return null;
    let n = 0;
    for (const [row, col] of u.range) {
      const [dr, dc] = dir === 'right' ? [-row, col] : dir === 'left' ? [row, -col] : dir === 'up' ? [-col, -row] : [col, row];
      if (road.has(r + dr + ',' + (c + dc))) n++;
    }
    return n;
  };
  const bestDir = (u: UnitLite, r: number, c: number): { dir: Dir; n: number | null } => {
    let best: { dir: Dir; n: number | null } = { dir: 'right', n: null };
    for (const d of Object.keys(DV) as Dir[]) { const n = covered(u, r, c, d); if (n != null && (best.n == null || n > best.n)) best = { dir: d, n }; }
    return best;
  };
  const cellScore = (u: UnitLite, r: number, c: number, dir?: Dir) => {
    const onRoad = road.has(r + ',' + c);
    const cov = dir ? covered(u, r, c, dir) : bestDir(u, r, c).n;
    if (cov != null && isRanged(u)) return (onRoad ? 0 : 1) + Math.min(cov, 6) * 0.5;
    if (!isRanged(u) && BLOCKER.has(u.profession ?? '')) return onRoad ? 3 : 0.5;
    if (isRanged(u)) return onRoad ? 0 : nearRoad(r, c) ? 2 : 1;
    return onRoad ? 1.5 : 1;
  };
  // chains: back -> front -> front's front …
  const frontOf = new Map(pairs.map((p) => [p.back, p.front]));
  const hasBehind = new Set(pairs.map((p) => p.front));
  const chains: string[][] = [];
  for (const p of pairs) if (!hasBehind.has(p.back)) {
    const ch = [p.back]; let x = p.back; const seen = new Set([x]);
    while (frontOf.has(x) && !seen.has(frontOf.get(x)!)) { x = frontOf.get(x)!; ch.push(x); seen.add(x); }
    chains.push(ch);
  }
  const used = new Set<string>();
  const placements: Placement[] = [];
  const unsatisfied: PlacementResult['unsatisfied'] = [];
  chains.sort((a, b) => b.length - a.length);
  for (const ch of chains) {
    let best: { cells: [number, number][]; dir: Dir; s: number } | null = null;
    for (const dir of Object.keys(DV) as Dir[]) {
      const [dr, dc] = DV[dir];
      for (let r = 0; r < field.height; r++) for (let c = 0; c < field.width; c++) {
        const cells: [number, number][] = ch.map((_, i) => [r + dr * i, c + dc * i]);
        if (cells.some(([rr, cc], i) => used.has(rr + ',' + cc) || !deployable(rr, cc, isRanged(byId.get(ch[i])!)))) continue;
        let s = cells.reduce((acc, [rr, cc], i) => acc + cellScore(byId.get(ch[i])!, rr, cc, dir), 0);
        // a non-阿戈尔 unit standing in front of an 阿戈尔 unit gets devoured (5000 物理伤害)
        for (let i = 0; i + 1 < ch.length; i++) if (byId.get(ch[i])?.isEgir && !byId.get(ch[i + 1])?.isEgir) s -= 1;
        if (!best || s > best.s) best = { cells, dir, s };
      }
    }
    if (!best) { for (let i = 0; i + 1 < ch.length; i++) unsatisfied.push({ back: ch[i], front: ch[i + 1], why: '没有足够长的连续可部署格' }); continue; }
    best.cells.forEach(([r, c], i) => { used.add(r + ',' + c); placements.push({ opId: ch[i], r, c, dir: best!.dir, roadCovered: covered(byId.get(ch[i])!, r, c, best!.dir) ?? undefined }); });
  }
  // remaining units: best free cell, blockers first
  const rest = units.filter((u) => !placements.some((p) => p.opId === u.id))
    .sort((a, b) => Number(BLOCKER.has(b.profession ?? '') && !isRanged(b)) - Number(BLOCKER.has(a.profession ?? '') && !isRanged(a)));
  const unplaced: string[] = [];
  const goal = field.goals?.[0];
  for (const u of rest) {
    let best: { r: number; c: number; s: number } | null = null;
    for (let r = 0; r < field.height; r++) for (let c = 0; c < field.width; c++) {
      if (used.has(r + ',' + c) || !deployable(r, c, isRanged(u))) continue;
      const s = cellScore(u, r, c) - (goal ? (Math.abs(goal[0] - r) + Math.abs(goal[1] - c)) * 0.01 : 0);
      if (!best || s > best.s) best = { r, c, s };
    }
    if (!best) { unplaced.push(u.id); continue; }
    used.add(best.r + ',' + best.c);
    // facing: maximise road cells in attack range; without range data face the nearest road cell
    let dir: Dir = 'right', bd = Infinity;
    const bdir = bestDir(u, best.r, best.c);
    if (bdir.n != null) dir = bdir.dir;
    else for (const d of Object.keys(DV) as Dir[]) for (let k = 1; k <= 3; k++) { const [dr, dc] = DV[d]; if (road.has(best.r + dr * k + ',' + (best.c + dc * k)) && k < bd) { bd = k; dir = d; } }
    placements.push({ opId: u.id, r: best.r, c: best.c, dir, roadCovered: covered(u, best.r, best.c, dir) ?? undefined });
  }
  const diyNotes = units.filter((u) => u.diy).map((u) => `自选干员 ${u.name}：按${u.position === 'RANGED' ? '远程' : u.position === 'MELEE' ? '近战' : '未知站位类型（按近战）'}${u.profession && BLOCKER.has(u.profession) && u.position !== 'RANGED' ? '阻挡型' : ''}放置${u.range?.length ? '，朝向按其攻击范围' : '，无攻击范围数据'}`);
  const satisfied = pairs.filter((p) => !unsatisfied.some((u) => u.back === p.back && u.front === p.front) && placements.some((x) => x.opId === p.back) && placements.some((x) => x.opId === p.front));
  return {
    placements, satisfied, unsatisfied, unplaced,
    notes: [
      '“身前一格”按朝向判定；朝向在部署时选择（PRTS 帮助页）。本方案让“身前”配对沿朝向排成一列。',
      '阻挡型近战优先放在敌人路线（road）格；远程按其攻击范围（range_table，B）覆盖的路线格数选择位置与朝向；技能改变范围的情况未计入。',
      '单人模式使用哪个场地未确认；默认场地 1（只有 1 段整备区，推断为单人场地）。多人模式右侧玩家左右镜像。',
      ...diyNotes,
    ],
  };
}