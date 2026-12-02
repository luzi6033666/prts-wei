import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { loadSeasonForTest } from './helpers';
import { checksForGuide, loadCoreBondStacks, loadGuideChecks, loadRunGuides, orderedPairs, runHref, runSlug } from '@/lib/research';
import { archivesOf, loadCurated, loadSeason } from '@/lib/data';
import { scanCard, type PlaybookLike } from '@/engine/banPlan';
import { suggestPlacement } from '@/engine/placement';
import { EGIR_VIDEO_REFS } from '@/engine/bondEffects';

const d = loadSeasonForTest();
const S = 'regulation-s1';

describe('研究层：大盟约适合叠层（D，逐字引文）', () => {
  const f = loadCoreBondStacks(S)!;
  it('覆盖全部 10 个核心盟约，搭配对象都是附加盟约，且每条都有带出处的引文', () => {
    const core = d.bonds.filter((b) => b.kind === 'core').map((b) => b.id).sort();
    expect(Object.keys(f.bonds).sort()).toEqual(core);
    const kind = new Map(d.bonds.map((b) => [b.id, b.kind]));
    for (const b of Object.values(f.bonds)) for (const p of b.pairs) {
      expect(kind.get(p.additionalBondId)).toBe('additional');
      expect(p.quotes.length).toBeGreaterThan(0);
      for (const q of p.quotes) expect(f.sources[q.postId]?.url).toMatch(/^https:\/\//);
    }
    expect(f.quoteCount).toBe(111);
  });
  it('研究层不带引擎评分 / B·C 可信度字段（两层分离）', () => {
    for (const b of Object.values(f.bonds)) for (const p of b.pairs) {
      expect(Object.keys(p).sort()).toEqual(['additionalBondId', 'evidenceLevel', 'name', 'postCount', 'quotes']);
    }
  });
  it('排序只把“明确推荐”放在“仅提及”之前，组内保持研究文件原顺序', () => {
    const pairs = f.bonds['bond.kazimierzShip'].pairs;
    const o = orderedPairs(pairs);
    expect(o.map((p) => p.evidenceLevel)).toEqual([...o.filter((p) => p.evidenceLevel === 'strong').map(() => 'strong'), ...o.filter((p) => p.evidenceLevel === 'weak').map(() => 'weak')]);
    expect(o.filter((p) => p.evidenceLevel === 'strong').map((p) => p.additionalBondId)).toEqual(pairs.filter((p) => p.evidenceLevel === 'strong').map((p) => p.additionalBondId));
    // 用户点名的例子在语料里确实是“明确推荐”
    const strongOf = (id: string) => f.bonds[id].pairs.filter((p) => p.evidenceLevel === 'strong').map((p) => p.name);
    expect(strongOf('bond.kazimierzShip')).toEqual(expect.arrayContaining(['不屈', '突袭']));
    expect(strongOf('bond.ursusShip')).toEqual(expect.arrayContaining(['奥术', '迅捷']));
  });
});

describe('研究层：道中运营（D，逐字引文）', () => {
  const f = loadRunGuides(S)!;
  it('33 个流派，缺失项进 unknown 而不是空着', () => {
    expect(f.archetypes).toHaveLength(33);
    expect(f.quoteCount).toBe(1162);
    for (const a of f.archetypes) {
      if (!a.finalPlacement.length) expect(a.unknown.join()).toMatch(/站位|道中信息/);
      if (!(a.finalLineup?.operators.length)) expect(a.unknown.join()).toMatch(/阵容|道中信息/);
    }
  });
  it('干员名只对应到真实条目；对应不上的保持未确认', () => {
    const ops = new Set(d.operators.map((o) => o.id));
    // operators who left the roster in an in-season update (e.g. 乌有 on 12.02) are real entries of the archived version
    for (const a of archivesOf(S)) for (const o of loadSeason(a).operators) ops.add(o.id);
    for (const a of f.archetypes) for (const [name, r] of Object.entries(a.opRefs)) {
      if (r.id) expect(ops.has(r.id), name).toBe(true);
      if (r.via === 'unresolved') expect(r.id).toBeNull();
    }
  });
  it('阿戈尔站位规则都有引文；链接生成与社区流派 slug 一致', () => {
    expect(f.aegirPositioning!.rules.length).toBeGreaterThanOrEqual(6);
    for (const r of f.aegirPositioning!.rules) expect(r.cites.length).toBeGreaterThan(0);
    expect(runSlug('community.018')).toBe('018');
    expect(runHref(S, 'community.018')).toBe('/regulation-s1/guides/run/018/');
  });
  it('历史赛季没有研究层', () => {
    expect(loadRunGuides('alliance-1')).toBeNull();
    expect(loadCoreBondStacks('alliance-1')).toBeNull();
  });
});

describe('复查缺陷回归', () => {
  it('速览卡“多少回合升什么本”只收真正谈升本的行', () => {
    const g = { id: 'x', archetypeId: 'community.x', name: 'x', timeline: [
      { when: '第3回合', do: '升到二本' }, { when: '第5回合', do: '基本稳住，本回合抓对子' }, { when: '后期', do: '速6找核心' }, { when: '中期', do: '4本停留两回合' },
    ] } as PlaybookLike;
    expect(scanCard(g).tempo.map((t) => t.when)).toEqual(['第3回合', '后期', '中期']);
  });

  const field = { width: 7, height: 3, grid: ['AAAAAAA', 'BCCCCCB', 'AAAAAAA'], palette: [
    { ch: 'A', kind: 'blocked', deploy: 'none' }, { ch: 'B', kind: 'fence', deploy: 'any' }, { ch: 'C', kind: 'road', deploy: 'any' }] };
  const u = (id: string, isEgir = false) => ({ id, name: id, position: 'MELEE', profession: 'WARRIOR', isEgir });
  const DV = { right: [0, 1], left: [0, -1], up: [-1, 0], down: [1, 0] } as const;

  it('站位：两名干员共用同一个身前对象时不会把同一人摆两次，并如实报告未满足', () => {
    const r = suggestPlacement(field, [u('a'), u('b'), u('f')], [{ back: 'a', front: 'f' }, { back: 'b', front: 'f' }]);
    expect(r.placements.map((p) => p.opId).sort()).toEqual(['a', 'b', 'f']);
    expect(new Set(r.placements.map((p) => p.r + ',' + p.c)).size).toBe(3);
    expect(r.satisfied).toEqual([{ back: 'a', front: 'f' }]);
    expect(r.unsatisfied).toHaveLength(1);
    expect(r.unsatisfied[0]).toMatchObject({ back: 'b', front: 'f' });
  });
  it('站位：配对里出现阵容外的干员不抛错', () => {
    const r = suggestPlacement(field, [u('a')], [{ back: 'a', front: 'zz' }]);
    expect(r.placements).toHaveLength(1);
    expect(r.unsatisfied).toHaveLength(1);
  });
  it('站位：非阿戈尔干员不会被排到阿戈尔干员身前', () => {
    const units = [u('e1', true), u('e2', true), u('n1'), u('n2'), u('n3')];
    const r = suggestPlacement(field, units, []);
    const at = new Map(r.placements.map((p) => [p.r + ',' + p.c, p.opId]));
    for (const p of r.placements.filter((x) => x.opId.startsWith('e'))) {
      const front = at.get((p.r + DV[p.dir][0]) + ',' + (p.c + DV[p.dir][1]));
      expect(front === undefined || front.startsWith('e'), `${p.opId} 身前是 ${front}`).toBe(true);
    }
    expect(r.notes.join()).toContain('阿戈尔');
  });
});

describe("ban 位：大盟约可行性（D，集合对照，不是评分）", () => {
  it("按被排除的常叠小盟约数量排序；大盟约本身不可用的排最后；不改变指令排序", async () => {
    const { buildBanPlan, coreOutlook, rankStrategies } = await import("@/engine/banPlan");
    const stacks = JSON.parse((await import("node:fs")).readFileSync("data/curated/regulation-s1/core-bond-stacks.json", "utf8"));
    const plan = buildBanPlan(d, {}, null, null, { coreStacks: stacks, runGuideIds: ["community.018"] });
    expect(plan.coreStacks).toHaveLength(10);
    expect(plan.runGuideIds).toEqual(["community.018"]);
    const all = new Set(plan.bonds.map((b) => b.id));
    const full = coreOutlook(plan, all);
    expect(full.every((o) => o.coreAvailable && o.strongOut.length === 0)).toBe(true);
    // 社区原话：不屈和突袭被 ban 了基本不用选卡西米尔
    const banned = new Set(all); banned.delete("bond.unyieldShip"); banned.delete("bond.raidShip");
    const name = new Map(plan.bonds.map((b) => [b.name, b.id]));
    const cut = new Set(all); cut.delete(name.get("不屈")!); cut.delete(name.get("突袭")!); cut.delete("bond.egirShip");
    const o = coreOutlook(plan, cut);
    const kz = o.find((x) => x.coreId === "bond.kazimierzShip")!;
    expect(kz.strongOut.map((x) => plan.bonds.find((b) => b.id === x)!.name).sort()).toEqual(["不屈", "突袭"]);
    expect(o[o.length - 1].coreId).toBe("bond.egirShip");
    expect(o[o.length - 1].coreAvailable).toBe(false);
    for (let i = 1; i < o.length; i++) if (o[i].coreAvailable) expect(o[i].strongOut.length).toBeGreaterThanOrEqual(o[i - 1].strongOut.length);
    const withStacks = rankStrategies(plan, cut).map((r) => [r.s.strategyId, r.score]);
    const without = rankStrategies(buildBanPlan(d, {}, null, null), cut).map((r) => [r.s.strategyId, r.score]);
    expect(withStacks).toEqual(without);
  });
});

describe("开局流程数据（首页）", () => {
  it("每个流派的盟约/指令都是真实条目；常叠小盟约只取明确推荐；指令取自解包声明", async () => {
    const { loadStartData } = await import("@/lib/start");
    const s = loadStartData("regulation-s1")!;
    const kind = new Map(d.bonds.map((b) => [b.id, b.kind]));
    expect(s.bonds).toHaveLength(d.bonds.length);
    expect(s.archetypes).toHaveLength(33);
    for (const a of s.archetypes) {
      for (const b of a.bondIds) expect(kind.has(b), a.name + " " + b).toBe(true);
      for (const st of a.strategies) expect(d.strategies.some((x) => x.id === st.id)).toBe(true);
      if (!a.hasRun) expect(a.tempo).toEqual([]);
    }
    const f = loadCoreBondStacks("regulation-s1")!;
    for (const [core, list] of Object.entries(s.stacks)) {
      expect(kind.get(core)).toBe("core");
      expect(list).toEqual(f.bonds[core].pairs.filter((p) => p.evidenceLevel === "strong").map((p) => p.additionalBondId));
    }
    for (const [core, list] of Object.entries(s.declared)) for (const st of list) expect(d.strategies.find((x) => x.id === st.id)!.declaredBondIds).toContain(core);
    expect(loadStartData("alliance-1")).toBeNull();
  });
});

function collectStrings(obj: unknown): string[] {
  if (typeof obj === 'string') return [obj];
  if (Array.isArray(obj)) return obj.flatMap(collectStrings);
  if (obj && typeof obj === 'object') return Object.values(obj).flatMap(collectStrings);
  return [];
}

describe('攻略与游戏数据核对（guide-checks）', () => {
  const checks = loadGuideChecks(S);

  it('每条 claim 字符串都在对应攻略中一字不差地出现', () => {
    const guidesFile = loadCurated<{ items: any[] }>(S, 'guides.json', { items: [] });
    expect(checks.length).toBeGreaterThan(0);
    for (const item of checks) {
      const matchingGuides = item.guides.map((gNo) =>
        guidesFile.items.find((g) => g.id === `guide.${gNo}` || g.archetypeId === `community.${gNo}`)
      );
      expect(matchingGuides.every(Boolean)).toBe(true);
      const allTexts = matchingGuides.map((g) => collectStrings(g).join(' '));
      for (const claim of item.claims) {
        const found = allTexts.some((text) => text.includes(claim));
        expect(found, `${item.id} 的引文 "${claim}" 未在匹配攻略中一字不差出现`).toBe(true);
      }
    }
  });

  it('每项核对的结论都在 {矛盾, 无数据支持} 中，且数据与结论非空', () => {
    expect(checks.length).toBeGreaterThan(0);
    for (const item of checks) {
      expect(['矛盾', '无数据支持']).toContain(item.verdict);
      expect(item.data.trim().length).toBeGreaterThan(0);
      expect(item.conclusion.trim().length).toBeGreaterThan(0);
    }
  });

  it('引用的条目（bond./op./strat./mech.）在游戏数据与机制库中真实存在', () => {
    const mechs = loadCurated<{ items: { id: string }[] }>(S, 'mechanics.json', { items: [] });
    const bondIds = new Set(d.bonds.map((b) => b.id));
    const opIds = new Set(d.operators.map((o) => o.id));
    const stratIds = new Set(d.strategies.map((s) => s.id));
    const mechIds = new Set(mechs.items.map((m) => m.id));

    expect(checks.length).toBeGreaterThan(0);
    for (const item of checks) {
      for (const ref of item.refs) {
        if (ref.startsWith('bond.')) {
          expect(bondIds.has(ref), `${item.id} 的盟约引用不存在: ${ref}`).toBe(true);
        } else if (ref.startsWith('op.')) {
          expect(opIds.has(ref), `${item.id} 的干员引用不存在: ${ref}`).toBe(true);
        } else if (ref.startsWith('strat.')) {
          expect(stratIds.has(ref), `${item.id} 的策略引用不存在: ${ref}`).toBe(true);
        } else if (ref.startsWith('mech.')) {
          expect(mechIds.has(ref), `${item.id} 的机制引用不存在: ${ref}`).toBe(true);
        }
      }
    }
  });
});

// the OCR transcripts are third-party text kept out of the public repository; the check runs where they exist
describe.skipIf(!fs.existsSync('raw/community/video_ocr'))('阿戈尔实测视频字幕核对', () => {
  it('每个 EGIR_VIDEO_REFS 的 bvid 均有对应的 OCR 转写文件，且字幕包含指定时间戳（允许 ±2 秒）', () => {
    for (const ref of EGIR_VIDEO_REFS) {
      const filePath = path.join('raw/community/video_ocr', `${ref.bvid}.txt`);
      expect(fs.existsSync(filePath), `OCR 转写文件不存在: ${filePath}`).toBe(true);

      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n');

      const [m, s] = ref.t.split(':').map((x) => parseInt(x, 10));
      const targetSec = m * 60 + s;
      const allowedTimes = [-2, -1, 0, 1, 2]
        .map((delta) => targetSec + delta)
        .filter((sec) => sec >= 0)
        .map((sec) => {
          const mm = String(Math.floor(sec / 60)).padStart(2, '0');
          const ss = String(sec % 60).padStart(2, '0');
          return `${mm}:${ss}`;
        });

      const found = lines.some((line) => allowedTimes.some((timePrefix) => line.startsWith(timePrefix)));
      expect(found, `视频 ${ref.bvid} 在 ${ref.t}（±2s: ${allowedTimes.join(', ')}）未找到对应字幕行`).toBe(true);
    }
  });
});


