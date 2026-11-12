import { describe, it, expect, beforeAll } from 'vitest';
import { loadSeasonForTest } from './helpers';
import type { SeasonData, Operator } from '@/lib/schema';
import { computeActivation } from '@/engine/activation';
import { defaultContext, operatorStacking, estimateSkillCasts } from '@/engine/stacking';
import { DEFAULT_ASSUMPTIONS } from '@/engine/assumptions';
import { calculate, evaluateLineup, isGenericFor } from '@/engine/lineup';
import { strategyGuide, analyzeAllPairs } from '@/engine/guides';
import { analyzePair } from '@/engine/synergy';
import { bondAffinities } from '@/engine/affinity';
import { buildRelations } from '@/lib/relations';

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
  it('休整期结束时固定叠层：慕斯 +1 / 精锐 +2（确定触发）', () => {
    const b = operatorStacking(op('慕斯'), false, ctx()).byBond[bond('维多利亚')];
    expect(b).toMatchObject({ floor: 1, typical: 1, ceiling: 1, reliability: 'fixed' });
    expect(operatorStacking(op('慕斯'), true, ctx()).byBond[bond('维多利亚')].typical).toBe(2);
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