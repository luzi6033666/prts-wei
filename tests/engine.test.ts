import { describe, it, expect, beforeAll } from 'vitest';
import { loadSeasonForTest } from './helpers';
import type { SeasonData, Operator } from '@/lib/schema';
import { computeActivation } from '@/engine/activation';
import { defaultContext, operatorStacking, estimateSkillCasts } from '@/engine/stacking';
import { DEFAULT_ASSUMPTIONS } from '@/engine/assumptions';
import { calculate, evaluateLineup, isGenericFor, isomorphEquipFor, ISOMORPH_LIMITATION } from '@/engine/lineup';
import { strategyGuide, analyzeAllPairs, archetypeBonds, communityVariants, explicitBondCounts, type CommunityInput, type PlaybookInput } from '@/engine/guides';
import fs from 'node:fs';
import path from 'node:path';
import { analyzePair } from '@/engine/synergy';
import { bondAffinities, profileStrategy } from '@/engine/affinity';
import { buildRelations } from '@/lib/relations';
import { planOperation } from '@/engine/promotion';
import { suggestPlacement } from '@/engine/placement';
import { resolveDiyPicks, normalizeDiy, type DiyCandidate, type DiyData, type CalcData } from '@/engine/diy';
import { bondLevelLayers, devourRows, type StatLookup } from '@/engine/bondEffects';
import { pairValue } from '@/engine/positional';
import { layerTimeline } from '@/engine/timeline';
import type { LineupMetrics } from '@/engine/lineup';

let d: SeasonData;
const op = (name: string): Operator => { const o = d.operators.find((x) => x.name === name); if (!o) throw new Error(name); return o; };
const bond = (name: string) => d.bonds.find((x) => x.name === name)!.id;
const state = (states: ReturnType<typeof computeActivation>, name: string) => states.find((s) => s.name === name)!;

beforeAll(() => { d = loadSeasonForTest(); });

describe('盟约激活条件', () => {
  it('3 名不同成员激活核心盟约，2 名不激活', () => {
    const two = computeActivation({ board: [op('鸿雪'), op('佩佩')], bonds: d.bonds });
    expect(state(two, '萨尔贡').active).toBe(false);
    expect(state(two, '萨尔贡').missing).toBe(1);
    const three = computeActivation({ board: [op('鸿雪'), op('佩佩'), op('森蚺')], bonds: d.bonds });
    expect(state(three, '萨尔贡').active).toBe(true);
  });
  it('同一干员重复上场只计 1 人（按不同干员计数）', () => {
    const s = computeActivation({ board: [op('鸿雪'), op('鸿雪'), op('佩佩')], bonds: d.bonds });
    expect(state(s, '萨尔贡').count).toBe(2);
  });
  it('6 名不同成员达成 6 人阶段', () => {
    const six = ['艾丝黛尔', '泡泡', '莎草', '森蚺', '佩佩', '鸿雪'].map(op);
    const s = state(computeActivation({ board: six, bonds: d.bonds }), '萨尔贡');
    expect(s.phaseReached).toEqual([3, 6]);
    expect(s.nextPhase).toBeNull();
  });
  it('【独行】仅 1 名时生效，2 名时失效', () => {
    expect(state(computeActivation({ board: [op('艾丝黛尔')], bonds: d.bonds }), '独行').active).toBe(true);
    const two = state(computeActivation({ board: [op('艾丝黛尔'), op('地灵')], bonds: d.bonds }), '独行');
    expect(two.active).toBe(false);
    expect(two.note).toMatch(/失效/);
  });
  it('【调和】使场上核心盟约激活人数+1，但默认不计入 6 人阶段', () => {
    const s = computeActivation({ board: [op('鸿雪'), op('佩佩'), op('魔王')], bonds: d.bonds });
    expect(state(s, '调和').active).toBe(true);
    expect(state(s, '萨尔贡').active).toBe(true);
    expect(state(s, '萨尔贡').distinct).toBe(2);
    const five = ['艾丝黛尔', '泡泡', '莎草', '森蚺', '佩佩', '魔王'].map(op);
    expect(state(computeActivation({ board: five, bonds: d.bonds }), '萨尔贡').phaseReached).toEqual([3]);
    expect(state(computeActivation({ board: five, bonds: d.bonds, maniCountsForPhases: true }), '萨尔贡').phaseReached).toEqual([3, 6]);
  });
  it('【绝技】按场上精锐干员数激活', () => {
    const board = [op('鸿雪'), op('佩佩')];
    expect(state(computeActivation({ board, bonds: d.bonds }), '绝技').active).toBe(false);
    expect(state(computeActivation({ board, bonds: d.bonds, elite: new Set(board.map((o) => o.id)) }), '绝技').active).toBe(true);
  });
  it('整备区【远见】成员也计入激活（BOARD_AND_DECK）', () => {
    const visi = d.operators.filter((o) => o.bondIds.includes(bond('远见')) && !o.isSpecial).slice(0, 2);
    expect(state(computeActivation({ board: [visi[0]], bonds: d.bonds }), '远见').active).toBe(false);
    expect(state(computeActivation({ board: [visi[0]], deck: [visi[1]], bonds: d.bonds }), '远见').active).toBe(true);
    // 普通盟约整备区不计
    expect(state(computeActivation({ board: [op('鸿雪'), op('佩佩')], deck: [op('森蚺')], bonds: d.bonds }), '萨尔贡').active).toBe(false);
  });
});

describe('多盟约同时激活', () => {
  it('鸿雪同时计入萨尔贡与精准', () => {
    const s = computeActivation({ board: [op('鸿雪'), op('佩佩'), op('森蚺'), op('迷迭香')], bonds: d.bonds });
    expect(state(s, '萨尔贡').active).toBe(true);
    expect(state(s, '精准').active).toBe(true);
    expect(state(s, '精准').count).toBe(2);
  });
});

describe('盟约叠层计算', () => {
  const ctx = () => defaultContext(d);
  it('休整期结束时固定叠层：慕斯 +3 / 精锐 +6（确定触发；12.02 调整前是 +1 / +2）', () => {
    const b = operatorStacking(op('慕斯'), false, ctx()).byBond[bond('维多利亚')];
    expect(b).toMatchObject({ floor: 3, typical: 3, ceiling: 3, reliability: 'fixed' });
    expect(operatorStacking(op('慕斯'), true, ctx()).byBond[bond('维多利亚')].typical).toBe(6);
  });
  it('获得时一次性叠层：灰喉 +2，投资人激活时触发 2 次', () => {
    expect(operatorStacking(op('灰喉'), false, ctx()).byBond[bond('精准')].oneShot).toBe(2);
    expect(operatorStacking(op('灰喉'), false, { ...ctx(), investorMultiplier: 2 }).byBond[bond('精准')].oneShot).toBe(4);
  });
  it('每回合上限截断：鸿雪技能叠层不超过 16', () => {
    const b = operatorStacking(op('鸿雪'), false, ctx()).byBond[bond('萨尔贡')];
    expect(b.ceiling).toBe(16);
    expect(b.typical).toBeLessThanOrEqual(16);
    expect(b.reliability).toBe('skill');
  });
  it('部署时叠层：保底 1 次部署，每场上限 12（砾 +2）', () => {
    const b = operatorStacking(op('砾'), false, ctx()).byBond[bond('卡西米尔')];
    expect(b.floor).toBe(2);
    expect(b.ceiling).toBe(12);
  });
  it('条件触发：按 上限×比例 估算，保底为 0', () => {
    const b = operatorStacking(op('冻河'), false, ctx()).byBond[bond('乌萨斯')];
    expect(b.floor).toBe(0);
    expect(b.typical).toBe(16 * DEFAULT_ASSUMPTIONS.conditionalCapShare);
    expect(b.reliability).toBe('conditional');
  });
  it('需已激活的盟约未激活时不叠层', () => {
    const c = { ...ctx(), activeBondIds: new Set([bond('精准')]) };
    expect(operatorStacking(op('慕斯'), false, c).byBond[bond('维多利亚')]).toBeUndefined();
  });
  it('临时层数不计入固定层数汇总（烈夏）', () => {
    const s = operatorStacking(op('烈夏'), false, ctx());
    expect(s.estimates.some((e) => e.temporary)).toBe(true);
    expect(s.byBond[bond('乌萨斯')]).toBeUndefined();
  });
  it('技能开启次数估算随战斗时长单调不减', () => {
    const short = estimateSkillCasts(op('鸿雪'), false, { ...DEFAULT_ASSUMPTIONS, battleSeconds: 20 }).casts;
    const long = estimateSkillCasts(op('鸿雪'), false, { ...DEFAULT_ASSUMPTIONS, battleSeconds: 90 }).casts;
    expect(long).toBeGreaterThanOrEqual(short);
  });
});

describe('阵容计算器', () => {
  it('结果不超过战场人数上限', () => {
    const r = calculate(d, { targetBondIds: [bond('萨尔贡')], boardSize: 6, beamWidth: 15 });
    for (const l of Object.values(r.best)) expect(l!.opIds.length).toBeLessThanOrEqual(6);
  });
  it('满足目标盟约激活（可行解）且给出成员解释', () => {
    const r = calculate(d, { targetBondIds: [bond('萨尔贡'), bond('精准')], beamWidth: 15 });
    const b = r.best.overall!;
    expect(b.metrics.feasible).toBe(true);
    expect(b.members!.length).toBe(b.opIds.length);
    expect(r.pareto.length).toBeGreaterThan(0);
  });
  it('满编目标达成 6 人阶段', () => {
    const r = calculate(d, { targetBondIds: [bond('萨尔贡')], beamWidth: 25 });
    expect(r.best.full_bond!.metrics.milestones.some((m) => m.bondId === bond('萨尔贡') && m.phase === 6)).toBe(true);
  });
  it('已拥有干员限制：只使用池内干员；不足时报告不可行', () => {
    const pool = ['鸿雪', '佩佩', '灰喉'].map((n) => op(n).id);
    const r = calculate(d, { targetBondIds: [bond('萨尔贡')], pool, beamWidth: 10 });
    for (const l of Object.values(r.best)) if (l) for (const id of l.opIds) expect(pool).toContain(id);
    expect(r.infeasibleReason).toMatch(/萨尔贡 还差 1 名/);
  });
  it('替换干员后结果变化：移除关键成员使盟约失效', () => {
    const r = calculate(d, { targetBondIds: [bond('萨尔贡')], pool: ['鸿雪', '佩佩', '森蚺', '灰喉', '夏栎'].map((n) => op(n).id), beamWidth: 10 });
    const b = r.best.overall!;
    expect(b.metrics.feasible).toBe(true);
    const key = b.members!.find((m) => d.operators.find((o) => o.id === m.opId)!.bondIds.includes(bond('萨尔贡')))!;
    expect(key.breaksActivation).toBe(true);
  });
  it('锁定干员必定出现在方案中', () => {
    const lock = op('真言').id;
    const r = calculate(d, { targetBondIds: [bond('萨尔贡')], locked: [lock], beamWidth: 10 });
    expect(r.best.overall!.opIds).toContain(lock);
  });
});

describe('策略联动', () => {
  it('御守之力（触发获得时）关联含获得时叠层成员的盟约，并提示投资人', () => {
    const s = d.strategies.find((x) => x.name === '御守之力')!;
    const aff = bondAffinities(d, s);
    expect(aff.find((a) => a.bondId === bond('投资人'))).toBeTruthy();
    expect(aff[0].evidence.some((e) => /获得时/.test(e.text))).toBe(true);
  });
  it('盟约关联策略直接指向其盟约', () => {
    const s = d.strategies.find((x) => x.name === '沙洲梦魇')!;
    expect(bondAffinities(d, s)[0].bondId).toBe(bond('萨尔贡'));
  });
  it('溃心领域（恐惧）与妮芙的恐惧叠层建立事件联动', () => {
    const s = d.strategies.find((x) => x.name === '溃心领域')!;
    const a = bondAffinities(d, s).find((x) => x.bondId === bond('迅捷'));
    expect(a?.evidence.some((e) => e.kind === 'event' && /妮芙/.test(e.text))).toBe(true);
  });
});

describe('组合分析与关系索引', () => {
  it('组合分析给出共享干员与理由', () => {
    const p = analyzePair(d, bond('萨尔贡'), bond('精准'));
    expect(p.sharedOpIds).toContain(op('鸿雪').id);
    expect(p.reasons.length).toBeGreaterThan(0);
  });
  it('关系索引双向一致：盟约成员 ⇔ 干员所属盟约', () => {
    const r = buildRelations(d);
    for (const [b, ms] of r.bondMembers) for (const m of ms) expect(r.op.get(m)!.bondIds).toContain(b);
  });
});
describe('v2：特殊特质与约束', () => {
  const ids = (...n: string[]) => n.map((x) => op(x).id);
  it('特质改价：真理/至简购买价格为 1', () => {
    expect(op('真理').states.base.price?.buy).toBe(1);
    expect(op('至简').states.base.price?.buy).toBe(1);
  });
  it('华法琳赋予他人的特质不会被当成自身叠层', () => {
    expect(op('华法琳').trait.components.base.some((c) => c.kind === 'add_layers')).toBe(false);
  });
  it('站位配对一对一：同一干员不会同时作为多名“身前一格”对象', () => {
    const l = evaluateLineup(d, { targetBondIds: [bond('萨尔贡')] }, ids('鸿雪', '帕拉斯', '空弦', '渡桥', '佩佩', '森蚺'));
    const fronts = (l.pairs ?? []).map((p) => p.front);
    expect(new Set(fronts).size).toBe(fronts.length);
    const backs = (l.pairs ?? []).map((p) => p.back);
    expect(new Set(backs).size).toBe(backs.length);
  });
  it('阿米娅为身前干员每次叠层额外 +1', () => {
    const t = { targetBondIds: [bond('萨尔贡')] };
    const without = evaluateLineup(d, t, ids('鸿雪', '佩佩', '森蚺', '灰喉'));
    const withA = evaluateLineup(d, t, ids('鸿雪', '佩佩', '森蚺', '阿米娅'));
    expect(withA.metrics.perBond[bond('萨尔贡')].typical).toBeGreaterThan(without.metrics.perBond[bond('萨尔贡')].typical);
  });
  it('真实成员约束：靠【调和】凑数时判定为不可行', () => {
    const board = ids('鸿雪', '佩佩', '魔王');
    expect(evaluateLineup(d, { targetBondIds: [bond('萨尔贡')] }, board).metrics.feasible).toBe(true);
    expect(evaluateLineup(d, { targetBondIds: [bond('萨尔贡')], requireRealActivation: true }, board).metrics.feasible).toBe(false);
  });
  it('非成员组件数量上限被遵守', () => {
    const r = calculate(d, { targetBondIds: [bond('萨尔贡')], maxGeneric: 1, beamWidth: 12 });
    for (const l of Object.values(r.best)) if (l) expect(l.opIds.filter((x) => isGenericFor(op(d.operators.find((o) => o.id === x)!.name), [bond('萨尔贡')])).length).toBeLessThanOrEqual(1);
  });
  it('森蚺策略自动加入“暴躁铁皮”', () => {
    const r = calculate(d, { targetBondIds: [bond('精准')], strategyIds: ['strat.band_mech'], beamWidth: 8 });
    expect(r.best.overall!.opIds).toContain(d.operators.find((o) => o.name === '“暴躁铁皮”')!.id);
  });
  it('通用策略不再输出虚构的体系路线', () => {
    const s = d.strategies.find((x) => x.name === '坚不可摧')!;
    const g = strategyGuide(d, s, analyzeAllPairs(d), 8);
    expect(g.linkLevel).toBe('generic');
    expect(g.routes.length).toBe(0);
  });
});
describe('运营规划：升级价与晋升奖励', () => {
  const levels = [{ level: 1, upgradePrice: 5 }, { level: 2, upgradePrice: 8 }, { level: 3, upgradePrice: 11 }, { level: 4, upgradePrice: 12 }, { level: 5, upgradePrice: 13 }];
  it('等待回合使升级价每回合 -1，升级后重置', () => {
    // stay L1 for rounds 1-3, then 1→2→3→4 in round 4: price(1)=5-3=2, then 8, 11 (reset after each upgrade)
    const r = planOperation(levels, [1, 2, 3, 4].map((round) => ({ round, shopLevel: round < 4 ? 1 : 4, promotions: 0 })));
    expect(r.rounds[3].upgradeGold).toBe(2 + 8 + 11);
  });
  it('晋升奖励阶级 = 调度中心等级 + 1（最高 6），二重奏每回合额外 1 次', () => {
    const r = planOperation(levels, [{ round: 1, shopLevel: 4, promotions: 1 }, { round: 2, shopLevel: 6, promotions: 2 }], { duet: true });
    expect(r.rounds[0].rewardTier).toBe(5);
    expect(r.rounds[0].rewardPicks).toBe(2);
    expect(r.rounds[1].rewardTier).toBe(6);
    expect(r.rounds[1].rewardPicks).toBe(3);
  });
});
describe('阵容计算器：候选少于战场位', () => {
  // regression: the beam ran one level too deep when a locked / strategy-granted unit was also a candidate,
  // found nothing to add and returned no lineup at all
  const d = loadSeasonForTest();
  const pool = d.operators.filter((o) => !o.isSpecial && o.bondIds.includes('bond.kazimierzShip')).slice(0, 5).map((o) => o.id);
  it('只有 5 名可用干员且锁定其中 1~2 名时仍给出阵容', () => {
    for (const locked of [[pool[0]], [pool[0], pool[1]]]) {
      const r = calculate(d, { targetBondIds: ['bond.kazimierzShip'], pool, locked, beamWidth: 8 });
      expect(r.best.overall?.opIds.slice().sort()).toEqual(pool.slice().sort());
      expect(r.pareto.length).toBeGreaterThan(0);
    }
  });
  it('可用干员很少并选了赠送单位的策略时仍给出阵容', () => {
    const r = calculate(d, { targetBondIds: ['bond.kazimierzShip'], pool: pool.slice(0, 3), strategyIds: ['strat.band_mech'], beamWidth: 8 });
    expect(r.best.overall).not.toBeNull();
    expect(r.best.overall!.metrics.grantedIds.length).toBe(1);
  });
  it('没有任何阵容时一定给出原因', () => {
    const r = calculate(d, { targetBondIds: ['bond.kazimierzShip'], pool: [], beamWidth: 8 });
    expect(r.best.overall).toBeNull();
    expect(r.infeasibleReason).toBeTruthy();
  });
});
describe('站位推荐', () => {
  const field = { width: 5, height: 3, grid: ['AAAAA', 'BCCCB', 'AAAAA'], goals: [[1, 0]], palette: [
    { ch: 'A', kind: 'blocked', deploy: 'none' }, { ch: 'B', kind: 'fence', deploy: 'any' }, { ch: 'C', kind: 'road', deploy: 'any' }] };
  const units = [
    { id: 'a', name: 'A', position: 'MELEE', profession: 'TANK' },
    { id: 'b', name: 'B', position: 'RANGED', profession: 'CASTER' },
    { id: 'c', name: 'C', position: 'MELEE', profession: 'WARRIOR' },
  ];
  it('身前配对沿朝向相邻，且不重叠', () => {
    const r = suggestPlacement(field, units, [{ back: 'b', front: 'a' }]);
    const pa = r.placements.find((p) => p.opId === 'a')!, pb = r.placements.find((p) => p.opId === 'b')!;
    const d = { right: [0, 1], left: [0, -1], up: [-1, 0], down: [1, 0] }[pb.dir];
    expect([pb.r + d[0], pb.c + d[1]]).toEqual([pa.r, pa.c]);
    expect(new Set(r.placements.map((p) => p.r + ',' + p.c)).size).toBe(r.placements.length);
    expect(r.unsatisfied).toHaveLength(0);
  });
  it('只放在可部署格；格子不够时报告未放置', () => {
    const r = suggestPlacement(field, [...units, ...['d', 'e', 'f'].map((id) => ({ id, name: id, position: 'MELEE', profession: 'TANK' }))], []);
    for (const p of r.placements) expect(['B', 'C']).toContain(field.grid[p.r][p.c]);
    expect(r.unplaced.length).toBe(1);
  });
  it('远程按攻击范围覆盖路线格选择朝向', () => {
    const f2 = { width: 5, height: 3, grid: ['BBBBB', 'BCCCB', 'BBBBB'], palette: field.palette };
    const r = suggestPlacement(f2, [{ id: 'x', name: 'x', position: 'RANGED', profession: 'SNIPER', range: [[0, 1], [0, 2], [0, 3]] }], []);
    expect(r.placements[0].roadCovered).toBe(3);
  });
  it('真实地图：场地 1 可放下 8 人并满足配对', () => {
    const m = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'data', 'seasons', 'regulation-s1', 'maps.json'), 'utf8'));
    const f = m[0].fields[0];
    const ops = d.operators.filter((o) => ['鸿雪', '佩佩', '森蚺', '迷迭香', '帕拉斯', '泡泡', '艾丝黛尔', '至简'].includes(o.name));
    const r = suggestPlacement(f, ops.map((o) => ({ id: o.id, name: o.name, position: o.position ?? null, profession: o.profession })), [{ back: op('帕拉斯').id, front: op('鸿雪').id }]);
    expect(r.placements).toHaveLength(8);
    expect(r.unsatisfied).toHaveLength(0);
  });
});
describe('自选干员（DIY）', () => {
  // 合成测试数据（非游戏数据）：只用于验证引擎对自选干员的处理
  const cand = (n: string, tier: number, bondNames: string[], position = 'MELEE', profession = 'WARRIOR'): DiyCandidate => ({
    id: 'diy.test_' + n, charId: 'test_' + n, name: '测试自选' + n, tier, rarity: 6, profession, professionName: null, position,
    bondIds: bondNames.map(bond), price: null, rangeId: null, traitText: null, regularOpId: null, confidence: 'D',
    bondVia: 'faction', altBondIds: null, isSystem: false, states: null,
  });
  const withDiy = (): CalcData => {
    const diy: DiyData = { rules: { limitPerTier: { '5': 2, '6': 2 }, slots: 12 }, candidates: [cand('A', 6, ['萨尔贡']), cand('B', 6, ['萨尔贡']), cand('C', 6, ['精准'], 'RANGED', 'SNIPER'), cand('D', 5, ['萨尔贡'])] };
    return { ...d, diy };
  };
  it('自选干员计入盟约激活，但不产生叠层', () => {
    const dd = withDiy();
    const ids = [op('鸿雪').id, op('佩佩').id];
    expect(evaluateLineup(dd, { targetBondIds: [bond('萨尔贡')] }, ids).metrics.feasible).toBe(false);
    const l = evaluateLineup(dd, { targetBondIds: [bond('萨尔贡')], diyIds: ['diy.test_A'] }, [...ids, 'diy.test_A']);
    expect(l.metrics.feasible).toBe(true);
    expect(l.bondStates.find((s) => s.bondId === bond('萨尔贡'))!.distinct).toBe(3);
    expect(l.metrics.cost).toBe(op('鸿雪').states.base.price!.buy + op('佩佩').states.base.price!.buy + d.season.tierPricing.find((t) => t.tier === 6 && !t.golden)!.buy);
    expect(l.notes.some((n) => /自选干员 测试自选A.*不产生叠层/.test(n))).toBe(true);
    const without = evaluateLineup(dd, { targetBondIds: [bond('萨尔贡')] }, [...ids, op('森蚺').id]);
    const withDiyOnly = evaluateLineup(dd, { targetBondIds: [bond('萨尔贡')], diyIds: ['diy.test_A'] }, [...ids, 'diy.test_A']);
    expect(withDiyOnly.metrics.perBond[bond('萨尔贡')].typical).toBeLessThanOrEqual(without.metrics.perBond[bond('萨尔贡')].typical);
  });
  it('每阶上限：超出部分不计入并给出原因；同一干员只计一次', () => {
    const dd = withDiy();
    const r = resolveDiyPicks(dd.diy, ['diy.test_A', 'diy.test_B', 'diy.test_C', 'diy.test_D', 'diy.nope']);
    expect(r.kept.map((c) => c.id)).toEqual(['diy.test_A', 'diy.test_B', 'diy.test_D']);
    expect(r.dropped.map((x) => x.id)).toEqual(['diy.test_C', 'diy.nope']);
    expect(r.dropped[0].reason).toMatch(/上限 2/);
    const res = calculate(dd, { targetBondIds: [bond('精准')], diyIds: ['diy.test_A', 'diy.test_B', 'diy.test_C'], beamWidth: 8 });
    expect(res.diy!.dropped.map((x) => x.id)).toEqual(['diy.test_C']);
    for (const l of Object.values(res.best)) if (l) expect(l.opIds).not.toContain('diy.test_C');
  });
  it('仅已拥有 + 自选：池内不足时自选干员补足激活，且在方案中', () => {
    const dd = withDiy();
    const pool = ['鸿雪', '佩佩', '灰喉'].map((n) => op(n).id);
    const r = calculate(dd, { targetBondIds: [bond('萨尔贡')], pool, diyIds: ['diy.test_A'], beamWidth: 10 });
    expect(r.infeasibleReason).toBeUndefined();
    expect(r.best.overall!.metrics.feasible).toBe(true);
    expect(r.best.overall!.opIds).toContain('diy.test_A');
    expect(r.candidates).toContain('diy.test_A');
    for (const l of Object.values(r.best)) if (l) for (const id of l.opIds) expect([...pool, 'diy.test_A']).toContain(id);
  });
  it('不选自选时结果与原引擎一致', () => {
    const t = { targetBondIds: [bond('萨尔贡')], beamWidth: 10 };
    expect(calculate(withDiy(), t).best.overall!.key).toBe(calculate(d, t).best.overall!.key);
  });
  it('真实 diy.json：每名候选按Ⅴ/Ⅵ阶各生成一项，价格取槽位数据，无特质组件', () => {
    const p = require('node:path').join(__dirname, '..', 'data', 'seasons', 'regulation-s1', 'diy.json');
    if (!require('node:fs').existsSync(p)) return;
    const diy = normalizeDiy(JSON.parse(require('node:fs').readFileSync(p, 'utf8')), d)!;
    expect(diy.rules.limitPerTier).toEqual({ '5': 2, '6': 2 });
    expect(diy.rules.slots).toBe(12);
    const chen = diy.candidates.filter((c) => c.name === '陈');
    expect(chen.map((c) => c.tier).sort()).toEqual([5, 6]);
    expect(diy.tierStates?.['6'].base.price?.buy).toBe(4);
    expect(diy.tierStates?.['5'].elite.moduleLevel).toBe(1);
    for (const c of diy.candidates) if (c.rangeId) expect(d.season.ranges?.[c.rangeId] ?? diy.ranges?.[c.rangeId]).toBeTruthy();
    for (const c of diy.candidates) for (const b of c.bondIds) expect(d.bonds.some((x) => x.id === b)).toBe(true);
    // 选同一干员的两个阶：只计一次
    const both = resolveDiyPicks(diy, chen.map((c) => c.id));
    expect(both.kept).toHaveLength(1);
    // 炎：2 名常规成员 + 自选陈 → 激活
    const dd: CalcData = { ...d, diy };
    const yan = d.operators.filter((o) => o.bondIds.includes('bond.yanShip') && !o.isSpecial).slice(0, 2).map((o) => o.id);
    const l = evaluateLineup(dd, { targetBondIds: ['bond.yanShip'], diyIds: [chen[1].id] }, [...yan, chen[1].id]);
    expect(l.bondStates.find((x) => x.bondId === 'bond.yanShip')!.distinct).toBe(3);
    expect(l.metrics.perBond['bond.yanShip'].typical).toBe(evaluateLineup(dd, { targetBondIds: ['bond.yanShip'] }, yan).metrics.perBond['bond.yanShip'].typical);
  });
  it('站位：自选干员按 position/profession 放置并注明', () => {
    const field = { width: 5, height: 3, grid: ['BBBBB', 'BCCCB', 'BBBBB'], palette: [{ ch: 'B', kind: 'fence', deploy: 'any' }, { ch: 'C', kind: 'road', deploy: 'any' }] };
    const r = suggestPlacement(field, [{ id: 'diy.x', name: 'X', position: 'MELEE', profession: 'TANK', diy: true }], []);
    expect(field.grid[r.placements[0].r][r.placements[0].c]).toBe('C');
    expect(r.notes.some((n) => /自选干员 X/.test(n))).toBe(true);
  });
});
describe('社区变种：盟约组合取自整理攻略成型阵容', () => {
  const cur = (f: string) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'curated', 'regulation-s1', f), 'utf8'));
  let community: CommunityInput; let playbooks: PlaybookInput;
  beforeAll(() => { community = cur('community.json'); playbooks = cur('guides.json'); });
  const ab = (id: string) => archetypeBonds(d, community.items.find((x) => x.id === id)!, playbooks.items.find((g) => g.archetypeId === id));
  it('原文写明的盟约人数可解析，否定句与层数不计', () => {
    expect(explicitBondCounts(d, '达成3不屈3卡西米尔3乌萨斯2协防2突袭').map((e) => e.bondId)).toEqual([bond('不屈'), bond('卡西米尔'), bond('乌萨斯'), bond('协防干员'), bond('突袭')]);
    expect(explicitBondCounts(d, '不需要凑六莱塔尼亚')).toEqual([]);
    expect(explicitBondCounts(d, '大丑杀砾瞬间叠满999乌萨斯')).toEqual([]);
    expect(explicitBondCounts(d, '凑满6名维多利亚干员')).toEqual([{ bondId: bond('维多利亚'), n: 6 }]);
  });
  it('002 二本森蚺精灵奥：莱塔尼亚不是核心，且列为未计入', () => {
    const x = ab('community.002');
    expect(x.source).toBe('playbook');
    expect(x.bondIds).not.toContain(bond('莱塔尼亚'));
    expect(x.bondIds).toEqual(expect.arrayContaining([bond('精准'), bond('奥术')]));
    expect(x.notModelled.some((n) => n.bondId === bond('莱塔尼亚'))).toBe(true);
  });
  it('003 刷砾机：卡西米尔 + 不屈，乌萨斯标为转职；引擎阵容含砾', () => {
    const x = ab('community.003');
    expect(x.bondIds[0]).toBe(bond('卡西米尔'));
    expect(x.bondIds).toContain(bond('不屈'));
    expect(x.notModelled.find((n) => n.bondId === bond('乌萨斯'))?.reason).toMatch(/转职/);
    const v = communityVariants(d, 'strat.band_mech', { items: community.items.filter((it) => it.id === 'community.003') }, 10, playbooks)[0];
    expect(v.bondIds).toEqual(expect.arrayContaining([bond('卡西米尔'), bond('不屈')]));
    expect(v.theory?.opIds).toContain(op('砾').id);
    expect(v.playbook?.opIds).toContain(op('砾').id);
    expect(v.overlap!.shared.length).toBeGreaterThanOrEqual(3);
  });
});

describe('策略赠送单位与装备类策略', () => {
  it('暴躁铁皮赠送的单位计 0 资金并标注', () => {
    const r = calculate(d, { targetBondIds: [bond('卡西米尔')], strategyIds: ['strat.band_mech'], beamWidth: 10 });
    const l = r.best.overall!;
    const unit = op('“暴躁铁皮”').id;
    expect(l.opIds).toContain(unit);
    expect(l.metrics.grantedIds).toEqual([unit]);
    const paid = l.opIds.filter((id) => id !== unit).reduce((s, id) => { const o = d.operators.find((x) => x.id === id)!; return s + (o.states.base.price?.buy ?? o.tier); }, 0);
    expect(l.metrics.cost).toBe(paid);
  });
  it('策略赠送单位没有替代建议，也不会被换出', () => {
    const r = calculate(d, { targetBondIds: [bond('卡西米尔')], strategyIds: ['strat.band_mech'], beamWidth: 10 });
    const l = r.best.overall!;
    const unit = op('“暴躁铁皮”').id;
    const m = l.members!.find((x) => x.opId === unit)!;
    expect(m.substitute).toBeNull();
    expect(m.marginal).toBe(0);
    expect((l.excludedWhy ?? []).every((x) => x.bestSwapOut !== unit)).toBe(true);
  });
  it('“装备时销毁”的道具不算装备类（集结指示、协力共进），电气化仍是装备类', () => {
    const fam = (n: string) => profileStrategy(d.strategies.find((x) => x.name === n)!).families.map((f) => f.id);
    expect(fam('集结指示')).not.toContain('equipment');
    expect(fam('集结指示')).toContain('gain_unit');
    expect(fam('协力共进')).not.toContain('equipment');
    expect(fam('电气化！')).toContain('equipment');
  });
  it('暴躁铁皮不因“携带装备”首选维多利亚（赠送单位不是维多利亚成员）', () => {
    const s = d.strategies.find((x) => x.name === '暴躁铁皮')!;
    expect(bondAffinities(d, s).find((a) => a.bondId === bond('维多利亚'))).toBeUndefined();
    const jes = d.strategies.find((x) => x.name === '集结指示')!;
    expect(bondAffinities(d, jes).find((a) => a.bondId === bond('维多利亚'))?.evidence.some((e) => /携带装备/.test(e.text)) ?? false).toBe(false);
  });
});

describe('盟约自身效果带来的层数（助力 / 阿戈尔吞噬）', () => {
  const egir = () => bond('阿戈尔');
  const isEgirId = (id: string) => d.operators.find((o) => o.id === id)!.bondIds.includes(egir());

  it('【助力】激活时每个已激活且有层数的盟约 +2，3 名不同助力 +4；未激活不加', () => {
    const sargon = ['鸿雪', '佩佩', '森蚺'].map(op);
    const two = bondLevelLayers(computeActivation({ board: [...sargon, op('夏栎'), op('星源')], bonds: d.bonds }), d.bonds);
    const s2 = two.find((x) => x.bondId === bond('萨尔贡'))!;
    expect([s2.typical, s2.floor, s2.inBattle]).toEqual([2, 2, false]);
    const three = bondLevelLayers(computeActivation({ board: [...sargon, op('夏栎'), op('星源'), op('淬羽赫默')], bonds: d.bonds }), d.bonds);
    expect(three.find((x) => x.bondId === bond('萨尔贡'))!.typical).toBe(4);
    expect(bondLevelLayers(computeActivation({ board: sargon, bonds: d.bonds }), d.bonds)).toHaveLength(0);
    for (const x of three) expect(d.bonds.find((b) => b.id === x.bondId)!.activation.noStack).toBeFalsy();
  });

  it('阵容计算计入【助力】并写明', () => {
    const board = ['鸿雪', '佩佩', '森蚺', '夏栎', '星源'].map((n) => op(n).id);
    const l = evaluateLineup(d, { targetBondIds: [bond('萨尔贡')] }, board);
    expect(l.notes.some((n) => n.startsWith('【助力】休整期结束时') && n.includes('已计入'))).toBe(true);
    expect(l.metrics.perBond[bond('萨尔贡')].floor).toBeGreaterThanOrEqual(2);
  });

  it('吞噬：只安排有复活保护的“阿戈尔吞阿戈尔”，收益 = 被吞者等阶；吞其他干员不安排', () => {
    const ctx = defaultContext(d);
    const w = (b: string) => (b === egir() ? 1 : 0);
    const eater = op('斯卡蒂'), food = op('鸿雪'), mate = op('克莱门莎');
    const eat = pairValue(eater, mate, new Set(), ctx, w, { active: true, revive: true });
    expect(eat.extra.find((x) => x.bondId === egir())?.typical).toBe(mate.tier);
    expect(eat.gain).toBeGreaterThan(0);
    expect(eat.why.some((x) => x.includes('复活'))).toBe(true);
    // eaten unit would sit the battle out: never arranged
    expect(pairValue(eater, food, new Set(), ctx, w, { active: true, revive: true }).gain).toBe(-Infinity);
    expect(pairValue(eater, mate, new Set(), ctx, w, { active: true, revive: false }).gain).toBe(-Infinity);
    // standalone views (no devour context) never add devour layers
    expect(pairValue(eater, food, new Set(), ctx, w).extra.some((x) => x.bondId === egir())).toBe(false);
  });

  it('阵容计算：不足 6 名阿戈尔时不安排吞噬，也不再当作冲突', () => {
    const board = ['斯卡蒂', '深巡', '乌尔比安', '鸿雪', '佩佩'].map((n) => op(n).id);
    const l = evaluateLineup(d, { targetBondIds: [egir()] }, board);
    expect((l.pairs ?? []).filter((p) => isEgirId(p.back))).toHaveLength(0);
    expect(l.conflicts.some((c) => c.includes('吞噬'))).toBe(false);
    expect(l.notes.some((n) => /没有?安排吞噬/.test(n))).toBe(true);
  });

  it('6 名不同阿戈尔：安排“阿戈尔吞阿戈尔”，至多 3 次，并计入层数', () => {
    const all = ['斯卡蒂', '深巡', '乌尔比安', '歌蕾蒂娅', '克莱门莎', '水月', '幽灵鲨', '归溟幽灵鲨'].map((n) => op(n).id);
    const l = evaluateLineup(d, { targetBondIds: [egir()] }, all);
    const dv = (l.pairs ?? []).filter((p) => isEgirId(p.back));
    expect(dv.length).toBeGreaterThan(0);
    expect(dv.length).toBeLessThanOrEqual(3);
    for (const p of dv) expect(isEgirId(p.front)).toBe(true);
    expect(l.notes.some((n) => n.includes('阿戈尔吞阿戈尔'))).toBe(true);
  });

  it('吞噬明细：计划吞噬、可选对象与用掉的复活次数', () => {
    const eater = op('斯卡蒂');
    const eaten = op('克莱门莎');
    const nonAegir = op('鸿雪');
    const board = [eater, eaten, nonAegir];
    const pairs = [{ back: eater.id, front: eaten.id }];
    const elite = new Set([eaten.id]);
    const fakeStat: StatLookup = (o, isElite) => {
      if (o.id === eaten.id) return { atk: isElite ? 600 : 450, blockCnt: 2 };
      if (o.id === nonAegir.id) return { atk: isElite ? 700 : 520, blockCnt: 1 };
      return null;
    };
    const res = devourRows(board, pairs, elite, fakeStat);
    expect(res.planned).toEqual([
      {
        eaterId: eater.id,
        eatenId: eaten.id,
        layers: eaten.tier,
        atk: 600,
        block: 2,
        usesRevive: true,
      },
    ]);
    expect(res.options).toEqual([
      {
        eaterId: '',
        eatenId: nonAegir.id,
        layers: nonAegir.tier,
        atk: 520,
        block: 1,
        usesRevive: false,
      },
    ]);
    expect(res.revivesUsed).toBe(1);
  });

  it('吞噬链：三干员连锁吞噬汇总至链头，层数与属性累加', () => {
    const a = op('斯卡蒂');
    const b = op('歌蕾蒂娅');
    const c = op('克莱门莎');
    const board = [a, b, c];
    const pairs = [
      { back: a.id, front: b.id },
      { back: b.id, front: c.id },
    ];
    const fakeStat: StatLookup = (o) => {
      if (o.id === b.id) return { atk: 500, blockCnt: 2 };
      if (o.id === c.id) return { atk: 300, blockCnt: 1 };
      return null;
    };
    const res = devourRows(board, pairs, new Set(), fakeStat);
    expect(res.chains).toEqual([
      {
        headId: a.id,
        eatenIds: [b.id, c.id],
        layers: b.tier + c.tier,
        atk: 800,
        block: 3,
      },
    ]);
  });

  it('调和干员作为吞噬方身前为可复活阿戈尔时产生吞噬额外层数', () => {
    const mani = d.operators.find((o) => o.bondIds.includes('bond.maniShip'))!;
    expect(mani).toBeDefined();
    const egirOp = op('斯卡蒂');
    const ctx = defaultContext(d);
    const w = (b: string) => (b === egir() ? 1 : 0);
    const res = pairValue(mani, egirOp, new Set(), ctx, w, { active: true, revive: true });
    expect(res.gain).toBeGreaterThan(0);
    const extra = res.extra.find((x) => x.bondId === egir());
    expect(extra).toBeDefined();
    expect(extra?.typical).toBe(egirOp.tier);
  });

  it('干员基础属性覆盖本赛季全部非特殊干员', () => {
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'derived', 'regulation-s1', 'op-base-stats.json'), 'utf8'));
    const ops = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'seasons', 'regulation-s1', 'operators.json'), 'utf8')) as Operator[];
    const nonSpecial = ops.filter((o) => !o.isSpecial);
    expect(nonSpecial.length).toBeGreaterThan(0);
    for (const o of nonSpecial) {
      expect(raw[o.charId], `Missing stat entry for ${o.name} (${o.charId})`).toBeDefined();
      expect(raw[o.charId].base?.atk).toBeTypeOf('number');
      expect(raw[o.charId].base?.blockCnt).toBeTypeOf('number');
      expect(raw[o.charId].elite?.atk).toBeTypeOf('number');
      expect(raw[o.charId].elite?.blockCnt).toBeTypeOf('number');
    }
  });

  it('回合推演：最后一回合（领袖轮）只计休整期叠层', () => {
    const m = { perBond: { x: { typical: 10, floor: 0, oneShot: 5, battle: 6 } } } as unknown as LineupMetrics;
    expect(layerTimeline(m, [], ['x'], 1, 3).rows.map((r) => r.layers.x)).toEqual([15, 25, 29]);
    expect(layerTimeline(m, [], ['x'], 2, 3).rows.map((r) => r.layers.x)).toEqual([0, 15, 19]);
  });

  it('组合评分：核心盟约 × 助力 计入“盟约效果叠层”，不再判为无联动', () => {
    const p = analyzePair(d, bond('伊比利亚'), bond('助力'));
    expect(p.bondEffect?.perRound).toBe(2);
    expect(p.reasons.some((r) => r.startsWith('盟约效果叠层'))).toBe(true);
    expect(p.cautions.some((c) => c.includes('没有干员重合'))).toBe(false);
    for (const x of analyzeAllPairs(d).filter((x) => x.b === bond('助力'))) expect(x.grade).not.toBe('not_recommended');
    expect(analyzePair(d, bond('伊比利亚'), bond('独行')).bondEffect).toBeNull();
  });

  it('组合分级：S 约占前 10%，同分组不会整组挤进 S', () => {
    const all = analyzeAllPairs(d);
    const n = all.filter((x) => x.score > 0).length;
    expect(all.filter((x) => x.grade === 'S').length).toBeLessThanOrEqual(Math.ceil(n * 0.15));
  });

  it('站位：安排的吞噬对象在阿戈尔身前，其余干员（含阿戈尔）不在阿戈尔身前', () => {
    const field = { width: 5, height: 3, grid: ['BBBBB', 'BCCCB', 'BBBBB'], palette: [{ ch: 'B', kind: 'fence', deploy: 'any' }, { ch: 'C', kind: 'road', deploy: 'any' }] };
    const units = [
      { id: 'e1', name: 'E1', position: 'MELEE', profession: 'WARRIOR', isEgir: true },
      { id: 'e2', name: 'E2', position: 'MELEE', profession: 'WARRIOR', isEgir: true },
      { id: 'f', name: 'F', position: 'RANGED', profession: 'CASTER' },
      { id: 'x', name: 'X', position: 'MELEE', profession: 'TANK' },
      { id: 'y', name: 'Y', position: 'MELEE', profession: 'TANK', isEgir: true },
    ];
    const r = suggestPlacement(field, units, [{ back: 'e1', front: 'f' }]);
    const at = new Map(r.placements.map((p) => [p.opId, p]));
    const DV = { right: [0, 1], left: [0, -1], up: [-1, 0], down: [1, 0] } as const;
    const frontCell = (id: string) => { const p = at.get(id)!; const [dr, dc] = DV[p.dir]; return (p.r + dr) + ',' + (p.c + dc); };
    expect(frontCell('e1')).toBe(at.get('f')!.r + ',' + at.get('f')!.c);
    const occ = new Map(r.placements.map((p) => [p.r + ',' + p.c, p.opId]));
    for (const id of ['e2', 'y']) expect(occ.get(frontCell(id)), id + ' 身前不应有人').toBeUndefined();
  });
});

describe('变形同构体转职', () => {
  const d = loadSeasonForTest('regulation-s1');
  const bondId = (n: string) => d.bonds.find((b) => b.name === n)!.id;

  it('parses every row of the 变形同构体 talent (equipment -> bond)', () => {
    const iso = d.equipment.find((e) => e.isomorph)!;
    expect(iso.name).toBe('变形同构体');
    expect(iso.isomorph!.rows).toHaveLength(18);
    expect(iso.isomorph!.rows.every((r) => r.bondId && r.equipIds.length > 0)).toBe(true);
    expect(isomorphEquipFor(d, bondId('炎'))?.name).toBe('炎国短刀');
    expect(d.equipment.filter((e) => e.isomorphBondId === bondId('维多利亚')).map((e) => e.name)).toContain('战栗维式重锤');
  });

  it('a converted unit stays on board and counts as a member of the bond', () => {
    const yan = bondId('炎');
    const op = d.operators.find((o) => o.name === '帕拉斯')!;
    expect(op.bondIds).not.toContain(yan);
    const r = calculate(d, { targetBondIds: [yan], beamWidth: 8, conversions: [{ opId: op.id, bondId: yan }] });
    const l = r.best.overall!;
    expect(l.opIds).toContain(op.id);
    expect(r.conversions).toEqual([{ opId: op.id, bondId: yan, equipId: isomorphEquipFor(d, yan)!.id }]);
    expect(r.limitations).toContain(ISOMORPH_LIMITATION);
    const real = l.opIds.filter((id) => d.operators.find((o) => o.id === id)!.bondIds.includes(yan)).length;
    expect(l.bondStates.find((s) => s.bondId === yan)!.count).toBeGreaterThanOrEqual(real + 1);
  });

  it('ended seasons get no conversion table (the talent text is from the current client)', () => {
    const a = loadSeasonForTest('alliance-1');
    expect(a.equipment.some((e) => e.isomorph || e.isomorphBondId)).toBe(false);
  });
});
