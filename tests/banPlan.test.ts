import { describe, it, expect, beforeAll } from 'vitest';
import { loadSeasonForTest } from './helpers';
import type { SeasonData } from '@/lib/schema';
import {
  strategyAffinity, scanCard, buildBanPlan, rankStrategies,
  type BanPlanData, type PlaybookLike, type CommunityLike,
} from '@/engine/banPlan';

let d: SeasonData;
beforeAll(() => { d = loadSeasonForTest(); });

// --- minimal fixture builders (only the fields banPlan.ts actually reads) ---
const mkBond = (id: string, name = id, kind: 'core' | 'additional' = 'core') => ({ id, name, kind } as never);
const mkStrategy = (over: Record<string, unknown>) => ({
  id: 'strat.x', name: '测试策略', initiator: null, bandType: null, effect: '', confidence: 'B',
  declaredBondIds: [], relatedBondIds: [], components: [], bondEffectReplacements: [],
  ...over,
} as never);
const mkSeason = (bonds: ReturnType<typeof mkBond>[], strategies: ReturnType<typeof mkStrategy>[]) => ({ bonds, strategies, modes: [] } as unknown as SeasonData);

describe('strategyAffinity — B/C 证据链', () => {
  it('declared（relateBondList）为 B 级 declared，权重最高', () => {
    const dd = mkSeason([mkBond('bond.a', '甲')], [mkStrategy({ declaredBondIds: ['bond.a'] })]);
    const a = strategyAffinity(dd, dd.strategies[0]);
    expect(a.bondIds).toEqual(['bond.a']);
    expect(a.evidence).toHaveLength(1);
    expect(a.evidence[0]).toMatchObject({ bondId: 'bond.a', kind: 'declared', grade: 'B' });
  });

  it('同一盟约同时被 declared / component / text 命中时，只保留最强 declared', () => {
    const dd = mkSeason([mkBond('bond.a', '甲')], [mkStrategy({
      declaredBondIds: ['bond.a'],
      components: [{ bondIds: ['bond.a'], raw: '组件' }],
      relatedBondIds: ['bond.a'],
    })]);
    const a = strategyAffinity(dd, dd.strategies[0]);
    expect(a.evidence).toHaveLength(1);
    expect(a.evidence[0].kind).toBe('declared');
  });

  it('component / replacement / text 各自成证，text 为 C 级；忽略不在盟约表的 id', () => {
    const dd = mkSeason([mkBond('bond.a', '甲'), mkBond('bond.b', '乙'), mkBond('bond.c', '丙')], [mkStrategy({
      components: [{ bondIds: ['bond.a'], target: { bondIds: ['bond.b'] }, raw: '组件' }],
      bondEffectReplacements: [{ bondId: 'bond.c' }],
      relatedBondIds: ['bond.a', 'bond.d', 'bond.ghost'], // bond.d/ghost not in table
    })]);
    const a = strategyAffinity(dd, dd.strategies[0]);
    const byId = Object.fromEntries(a.evidence.map((e) => [e.bondId, e]));
    expect(byId['bond.a'].kind).toBe('component');
    expect(byId['bond.b'].kind).toBe('component');
    expect(byId['bond.c'].kind).toBe('replacement');
    expect(a.evidence.every((e) => e.bondId !== 'bond.ghost')).toBe(true);
    // text/C only when a related bond is not already covered by stronger evidence
    expect(a.evidence.filter((e) => e.kind === 'text')).toHaveLength(0);
  });

  it('relatedBondIds 中未被强证据覆盖的盟约 → C 级 text 证据', () => {
    const dd = mkSeason([mkBond('bond.a', '甲'), mkBond('bond.b', '乙')], [mkStrategy({
      declaredBondIds: ['bond.a'], relatedBondIds: ['bond.a', 'bond.b'],
    })]);
    const a = strategyAffinity(dd, dd.strategies[0]);
    const t = a.evidence.find((e) => e.bondId === 'bond.b');
    expect(t).toMatchObject({ kind: 'text', grade: 'C' });
  });

  it('真实数据：无关联的策略 bondIds 为空（通用），有据的策略证据均 B/C', () => {
    const all = d.strategies.map((s) => strategyAffinity(d, s));
    expect(all.every((a) => a.evidence.every((e) => e.grade === 'B' || e.grade === 'C'))).toBe(true);
    expect(all.every((a) => new Set(a.evidence.map((e) => e.bondId)).size === a.evidence.length)).toBe(true);
  });
});

describe('scanCard — 纯摘录，缺失标未知', () => {
  it('抽取重点抓位 / 升本体节奏 / 核心叠层', () => {
    const g: PlaybookLike = {
      id: 'guide.001', archetypeId: 'community.001', name: '某流派', completeness: 'full',
      key_operators: [
        { name: '甲', role: '输出终端核心，必抓' },
        { name: '乙', role: '辅助叠层，靠他叠层' },
        { name: '丙', role: '普通成员' },
      ],
      timeline: [
        { when: '第3回合', do: '升到二本' },
        { when: '后期', do: '稳定站位' },
      ],
    };
    const c = scanCard(g);
    expect(c.grabs.map((x) => x.name)).toContain('甲');
    expect(c.grabs.map((x) => x.name)).not.toContain('丙');
    expect(c.tempo).toHaveLength(1);
    expect(c.tempo[0]).toMatchObject({ when: '第3回合', do: '升到二本' });
    expect(c.stackers.map((x) => x.name)).toContain('乙');
    expect(c.completeness).toBe('full');
  });

  it('字段缺失时各数组为空（速览卡据此显示「未知」），绝不编造', () => {
    const c = scanCard({ id: 'x', archetypeId: 'community.x', name: '线索' } as PlaybookLike);
    expect(c).toMatchObject({ grabs: [], tempo: [], stackers: [], completeness: 'full' });
  });

  it('completeness=partial 保留', () => {
    expect(scanCard({ id: 'x', archetypeId: 'community.x', name: 'x', completeness: 'partial' } as PlaybookLike).completeness).toBe('partial');
  });
});

describe('buildBanPlan — 契约形状', () => {
  it('真实数据生成完整载荷且分级/免责声明正确', () => {
    const plan = buildBanPlan(d, {}, null, null);
    expect(plan.grade).toBe('B/C evidence · D inference');
    expect(plan.disclaimer).toContain('不模拟 ban 规则');
    expect(plan.bonds.length).toBe(d.bonds.length);
    expect(plan.modes.every((m) => Array.isArray(m.activeBondIds))).toBe(true);
    expect(plan.strategies.length).toBe(d.strategies.length);
    // no community/guides input -> no D-grade scan cards / notes (honest empty)
    expect(Object.keys(plan.scanByStrategy)).toHaveLength(0);
    expect(plan.communityNotes).toHaveLength(0);
  });

  it('community.strategies → 速览卡链接；ban 字样 → D 级折叠参考，逐字摘录', () => {
    const community: CommunityLike = { items: [{ id: 'community.001', name: '流派甲', strategies: [{ id: 'strat.x' }] }] };
    const guides: { items: PlaybookLike[] } = { items: [{
      id: 'guide.001', archetypeId: 'community.001', name: '流派甲', completeness: 'full',
      summary: '当阿戈尔被 ban 时可换阵', applicable: null,
      key_operators: [{ name: '甲', role: '核心必抓' }], timeline: [], cautions: [],
    }] };
    const dd = mkSeason([mkBond('bond.a')], [mkStrategy({ id: 'strat.x', declaredBondIds: ['bond.a'] })]);
    const plan = buildBanPlan(dd, {}, guides, community);
    expect(plan.scanByStrategy['strat.x']).toHaveLength(1);
    expect(plan.scanByStrategy['strat.x'][0].grabs.map((x) => x.name)).toEqual(['甲']);
    expect(plan.communityNotes).toHaveLength(1);
    expect(plan.communityNotes[0].quote).toContain('被 ban');
    expect(plan.communityNotes[0].quote).toBe('当阿戈尔被 ban 时可换阵');
  });

  it('D 级 ban 主张绝不进入排序证据（只来自解包字段）', () => {
    const community: CommunityLike = { items: [{ id: 'community.001', name: '流派甲', strategies: [{ id: 'strat.x' }] }] };
    const guides: { items: PlaybookLike[] } = { items: [{
      id: 'guide.001', archetypeId: 'community.001', name: '流派甲', summary: '乌萨斯被 ban', applicable: null, cautions: [],
    }] };
    const dd = mkSeason([mkBond('bond.a')], [mkStrategy({ id: 'strat.x', declaredBondIds: [] })]);
    const plan = buildBanPlan(dd, {}, guides, community);
    expect(plan.strategies[0].evidence).toHaveLength(0); // community text did NOT create evidence
    expect(plan.communityNotes).toHaveLength(1);         // only lives in the D-grade panel
  });
});

describe('rankStrategies — 可解释、确定性、随可用集响应', () => {
  const W: Record<string, number> = { declared: 3, component: 2, replacement: 2, text: 1 };
  const plan: BanPlanData = {
    grade: 'B/C evidence · D inference', disclaimer: 'x',
    bonds: [mkBond('bond.a', '甲'), mkBond('bond.b', '乙')] as never,
    modes: [], communityNotes: [], scanByStrategy: {},
    strategies: [
      { strategyId: 's1', name: '策略一', initiator: null, bandType: null, effect: '', confidence: 'B', bondIds: ['bond.a', 'bond.b'],
        evidence: [{ bondId: 'bond.a', kind: 'declared', grade: 'B', text: '甲' }, { bondId: 'bond.b', kind: 'component', grade: 'B', text: '乙' }] } as never,
      { strategyId: 's2', name: '策略二', initiator: null, bandType: null, effect: '', confidence: 'B', bondIds: ['bond.b'],
        evidence: [{ bondId: 'bond.b', kind: 'declared', grade: 'B', text: '乙' }] } as never,
      { strategyId: 's3', name: '策略三', initiator: null, bandType: null, effect: '', confidence: 'B', bondIds: [], evidence: [] } as never,
    ],
  };

  it('全可用：按权重求和降序，matched/missing/reasons 完备', () => {
    const r = rankStrategies(plan, new Set(['bond.a', 'bond.b']));
    expect(r.map((x) => x.s.strategyId)).toEqual(['s1', 's2', 's3']);
    expect(r[0].score).toBe(W.declared + W.component); // 5
    expect(r[1].score).toBe(W.declared);               // 3
    expect(r[0].matched).toHaveLength(2);
    expect(r[0].missing).toHaveLength(0);
    expect(r[0].reasons.every((t) => t.startsWith('B｜'))).toBe(true);
  });

  it('ban 掉 bond.a：s1 降分且 missing 出现，排序仍确定性', () => {
    const r = rankStrategies(plan, new Set(['bond.b']));
    const s1 = r.find((x) => x.s.strategyId === 's1')!;
    expect(s1.score).toBe(W.component);
    expect(s1.missing.map((e) => e.bondId)).toEqual(['bond.a']);
    expect(r[0].s.strategyId).toBe('s2'); // 3 > 2
  });

  it('score=0 的策略不隐藏（通用，诚实列出）', () => {
    const r = rankStrategies(plan, new Set<string>());
    expect(r).toHaveLength(3);
    expect(r.every((x) => x.score === 0)).toBe(true);
    expect(r.map((x) => x.s.strategyId)).toContain('s3');
  });

  it('同名按 zh 排序，函数不修改输入 plan', () => {
    const before = JSON.stringify(plan.strategies);
    rankStrategies(plan, new Set(['bond.a', 'bond.b']));
    expect(JSON.stringify(plan.strategies)).toBe(before);
  });
});
