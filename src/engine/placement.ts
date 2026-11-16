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
 *  - 【阿戈尔】: at battle start each 阿戈尔 unit devours the unit in the cell it faces (盟约效果原文, B). The devours the
 *    lineup calculation chose arrive here as ordinary “身前” pairs (positional.ts) and are laid out like any chain;
 *    every other unit — 阿戈尔 included — is kept out of an 阿戈尔's front cell, and an unpaired 阿戈尔 is turned away from
 *    occupied cells, because an unplanned devour was not counted. The devour ORDER between 阿戈尔 units is not modelled.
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
  // chains: back -> front -> front's front …  A unit stands in one line only, so it keeps at most one front and
  // one back; pairs that would need a second one (or name a unit that is not in the lineup) are reported, not dropped
  // silently. (Before: two backs sharing a front placed that front twice.)
  const why = new Map<string, string>();
  const key = (p: { back: string; front: string }) => p.back + '>' + p.front;
  const frontOf = new Map<string, string>(), backOf = new Map<string, string>();
  for (const p of pairs) {
    if (!byId.has(p.back) || !byId.has(p.front) || p.back === p.front) { why.set(key(p), '阵容中没有这名干员'); continue; }
    if (frontOf.has(p.back) || backOf.has(p.front)) { why.set(key(p), '同一名干员只能有一个身前 / 身后对象'); continue; }
    frontOf.set(p.back, p.front); backOf.set(p.front, p.back);
  }
  const chains: string[][] = [];
  const inChain = new Set<string>();
  const walk = (start: string) => {
    const ch = [start]; inChain.add(start);
    for (let x = start; frontOf.has(x) && !inChain.has(frontOf.get(x)!);) { x = frontOf.get(x)!; ch.push(x); inChain.add(x); }
    return ch;
  };
  for (const back of frontOf.keys()) if (!backOf.has(back)) chains.push(walk(back));
  for (const back of frontOf.keys()) if (!inChain.has(back)) chains.push(walk(back)); // closed loops: cut open at one member
  const used = new Set<string>();
  const placements: Placement[] = [];
  chains.sort((a, b) => b.length - a.length);
  for (const ch of chains) {
    let best: { cells: [number, number][]; dir: Dir; s: number } | null = null;
    for (const dir of Object.keys(DV) as Dir[]) {
      const [dr, dc] = DV[dir];
      for (let r = 0; r < field.height; r++) for (let c = 0; c < field.width; c++) {
        const cells: [number, number][] = ch.map((_, i) => [r + dr * i, c + dc * i]);
        if (cells.some(([rr, cc], i) => used.has(rr + ',' + cc) || !deployable(rr, cc, isRanged(byId.get(ch[i])!)))) continue;
        const s = cells.reduce((acc, [rr, cc], i) => acc + cellScore(byId.get(ch[i])!, rr, cc, dir), 0);
        if (!best || s > best.s) best = { cells, dir, s };
      }
    }
    if (!best) { for (let i = 0; i + 1 < ch.length; i++) why.set(ch[i] + '>' + ch[i + 1], '没有足够长的连续可部署格'); continue; }
    best.cells.forEach(([r, c], i) => { used.add(r + ',' + c); placements.push({ opId: ch[i], r, c, dir: best!.dir, roadCovered: covered(byId.get(ch[i])!, r, c, best!.dir) ?? undefined }); });
  }
  // remaining units: best free cell, blockers first
  const rest = units.filter((u) => !placements.some((p) => p.opId === u.id))
    .sort((a, b) => Number(BLOCKER.has(b.profession ?? '') && !isRanged(b)) - Number(BLOCKER.has(a.profession ?? '') && !isRanged(a)));
  const unplaced: string[] = [];
  const goal = field.goals?.[0];
  // 【阿戈尔】 devours whoever stands in the cell it faces: keep track of those cells and of who stands where
  const frontKey = (p: { r: number; c: number; dir: Dir }) => (p.r + DV[p.dir][0]) + ',' + (p.c + DV[p.dir][1]);
  const occupant = new Map<string, string>();
  const egirFront = new Set<string>();
  for (const p of placements) { occupant.set(p.r + ',' + p.c, p.opId); if (byId.get(p.opId)?.isEgir) egirFront.add(frontKey(p)); }
  // units placed from here on have no planned front: anyone in an 阿戈尔's front cell would be an uncounted devour
  const devoursUnplanned = (u: UnitLite, r: number, c: number, dir: Dir) => !!u.isEgir && occupant.has(frontKey({ r, c, dir }));
  let egirConflicts = 0;
  for (const u of rest) {
    let best: { r: number; c: number; s: number } | null = null;
    for (let r = 0; r < field.height; r++) for (let c = 0; c < field.width; c++) {
      if (used.has(r + ',' + c) || !deployable(r, c, isRanged(u))) continue;
      const s = cellScore(u, r, c) - (goal ? (Math.abs(goal[0] - r) + Math.abs(goal[1] - c)) * 0.01 : 0)
        - (egirFront.has(r + ',' + c) ? 10 : 0);
      if (!best || s > best.s) best = { r, c, s };
    }
    if (!best) { unplaced.push(u.id); continue; }
    used.add(best.r + ',' + best.c);
    if (egirFront.has(best.r + ',' + best.c)) egirConflicts++;
    // facing: maximise road cells in attack range; without range data face the nearest road cell
    let dir: Dir = 'right', bd = Infinity;
    const bdir = bestDir(u, best.r, best.c);
    if (bdir.n != null) dir = bdir.dir;
    else for (const d of Object.keys(DV) as Dir[]) for (let k = 1; k <= 3; k++) { const [dr, dc] = DV[d]; if (road.has(best.r + dr * k + ',' + (best.c + dc * k)) && k < bd) { bd = k; dir = d; } }
    if (devoursUnplanned(u, best.r, best.c, dir)) {
      const safe = (Object.keys(DV) as Dir[]).filter((d) => !devoursUnplanned(u, best!.r, best!.c, d))
        .sort((a, b) => (covered(u, best!.r, best!.c, b) ?? 0) - (covered(u, best!.r, best!.c, a) ?? 0));
      if (safe.length) dir = safe[0]; else egirConflicts++;
    }
    const pl: Placement = { opId: u.id, r: best.r, c: best.c, dir, roadCovered: covered(u, best.r, best.c, dir) ?? undefined };
    placements.push(pl);
    occupant.set(best.r + ',' + best.c, u.id);
    if (u.isEgir) egirFront.add(frontKey(pl));
  }
  // pairs are judged on the final board, not on intent: front must stand in the cell back is facing
  const at = new Map(placements.map((p) => [p.opId, p]));
  const holds = (p: { back: string; front: string }) => { const b = at.get(p.back), f = at.get(p.front); return !!b && !!f && frontKey(b) === f.r + ',' + f.c; };
  const unsatisfied: PlacementResult['unsatisfied'] = pairs.filter((p) => !holds(p)).map((p) => ({ back: p.back, front: p.front, why: why.get(key(p)) ?? '未能排成一列' }));
  const diyNotes = units.filter((u) => u.diy).map((u) => `自选干员 ${u.name}：按${u.position === 'RANGED' ? '远程' : u.position === 'MELEE' ? '近战' : '未知站位类型（按近战）'}${u.profession && BLOCKER.has(u.profession) && u.position !== 'RANGED' ? '阻挡型' : ''}放置${u.range?.length ? '，朝向按其攻击范围' : '，无攻击范围数据'}`);
  const satisfied = pairs.filter(holds).map((p) => ({ back: p.back, front: p.front }));
  const egirNotes = units.some((u) => u.isEgir) ? ['【阿戈尔】干员开战时吞噬身前一格的干员（盟约效果原文）：阵容计算安排的吞噬按“身前”配对排成一列；其余干员都不放在阿戈尔（以及阿戈尔激活时的调和干员）身前，未安排吞噬的阿戈尔朝向空格。阿戈尔之间的吞噬先后未模拟。' + (egirConflicts ? `仍有 ${egirConflicts} 处无法避开，请手动调整。` : '')] : [];
  return {
    placements, satisfied, unsatisfied, unplaced,
    notes: [
      '“身前一格”按朝向判定；朝向在部署时选择（PRTS 帮助页）。本方案让“身前”配对沿朝向排成一列。',
      '阻挡型近战优先放在敌人路线（road）格；远程按其攻击范围（range_table）覆盖的路线格数选择位置与朝向；技能改变范围的情况未计入。',
      '单人模式使用哪个场地未确认；默认场地 1（只有 1 段整备区，推断为单人场地）。多人模式右侧玩家左右镜像。',
      ...egirNotes,
      ...diyNotes,
    ],
  };
}