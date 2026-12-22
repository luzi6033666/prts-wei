import { describe, expect, it } from 'vitest';
import { calcQuery, decodeSquad, encodeSquad, parseSaved, refuses, squadCost, squadStates, suggest, type Squad, type SquadRules } from '@/lib/builder';
import { kwOf, seasonKw } from '@/lib/keywords';
import { hitKw } from '@/lib/nicknames';
import { EMPTY_VIEW, type Run } from '@/lib/run';
import { byFit, fitOf, hasLimits } from '@/lib/runFit';
import { getView } from '@/lib/view';

const { d } = getView('regulation-s1');
const ops = new Map(d.operators.map((o) => [o.id, o]));
const R: SquadRules = { maxBoard: 8, maxDeck: 10, diyLimit: { 5: 2, 6: 2 } };
const bond = (n: string) => d.bonds.find((b) => b.name === n)!;
const members = (n: string) => d.operators.filter((o) => !o.isSpecial && o.bondIds.includes(bond(n).id)).map((o) => o.id);
const squad = (board: string[], x: Partial<Squad> = {}): Squad => ({ board, deck: [], elite: [], ...x });

describe('手动配队', () => {
  it('a link gives the same squad back', () => {
    const [a, b, c, e] = members('阿戈尔');
    const s = squad([a, b, c], { deck: [e], elite: [b] });
    expect(decodeSquad(new URLSearchParams(encodeSquad(s)), ops, R)).toEqual({ squad: s, lost: 0 });
  });
  it('drops what a link cannot have: unknown names, duplicates, too many, elites outside the squad', () => {
    const ids = d.operators.filter((o) => !o.isSpecial).slice(0, 9).map((o) => o.id.slice(3));
    const { squad: s, lost } = decodeSquad(new URLSearchParams(`on=${[...ids, ids[0], 'char_nobody'].join(',')}&elite=char_nobody`), ops, R);
    expect(s.board).toHaveLength(8);
    expect(s.elite).toEqual([]);
    expect(lost).toBe(3);
  });
  it('the same 自选 operator cannot fill two tiers, and each tier has its limit', () => {
    const base = d.operators.find((o) => !o.isSpecial)!;
    const diy = new Map(ops);
    for (const [id, tier] of [['diy.a.t5', 5], ['diy.a.t6', 6], ['diy.b.t6', 6], ['diy.c.t6', 6], ['diy.e.t6', 6]] as const) diy.set(id, { ...base, id, tier });
    expect(refuses(squad(['diy.a.t5']), 'diy.a.t6', 'board', diy, R)).toMatch(/已经在队里/);
    expect(refuses(squad(['diy.b.t6']), 'diy.c.t6', 'board', diy, R)).toBeNull();
    expect(refuses(squad(['diy.b.t6', 'diy.c.t6']), 'diy.e.t6', 'board', diy, R)).toMatch(/最多带 2 名/);
  });
  it('suggests someone who switches a bond on, and the reason holds when added', () => {
    const two = members('阿戈尔').slice(0, 2);
    const tips = suggest(squad(two), ops, d.bonds, R, new Set());
    expect(tips.length).toBeGreaterThan(0);
    for (const t of tips) {
      const after = new Map(squadStates(squad([...two, t.id]), ops, d.bonds).map((x) => [x.bondId, x]));
      for (const b of t.on) expect(after.get(b)!.active).toBe(true);
      for (const b of t.off) expect(after.get(b)!.active).toBe(false);
      for (const b of t.near) expect(after.get(b)!.missing).toBe(1);
    }
    expect(tips.some((t) => t.on.includes(bond('阿戈尔').id))).toBe(true);
  });
  it('never suggests a banned operator, or anyone for a full board', () => {
    const two = members('阿戈尔').slice(0, 2);
    const first = suggest(squad(two), ops, d.bonds, R, new Set())[0].id;
    expect(suggest(squad(two), ops, d.bonds, R, new Set([first])).map((t) => t.id)).not.toContain(first);
    expect(suggest(squad(d.operators.filter((o) => !o.isSpecial).slice(0, 8).map((o) => o.id)), ops, d.bonds, R, new Set())).toEqual([]);
  });
  it('an elite costs every copy it takes', () => {
    const o = d.operators.find((x) => !x.isSpecial && x.states.base.price)!;
    const buy = o.states.base.price!.buy;
    expect(squadCost(squad([o.id]), ops)).toEqual({ cost: buy, unpriced: 0 });
    expect(squadCost(squad([o.id], { elite: [o.id] }), ops).cost).toBe(buy * o.states.elite.upgradeFrom!);
  });
  it('hands the active core bonds and the board to the calculator', () => {
    const three = members('阿戈尔').slice(0, 3);
    const q = new URLSearchParams(calcQuery(squad(three), squadStates(squad(three), ops, d.bonds))!);
    expect(q.get('bonds')!.split(',')).toContain(bond('阿戈尔').id);
    expect(q.get('locked')!.split(',')).toEqual(three.map((x) => x.slice(3)));
    expect(calcQuery(squad([]), [])).toBeNull();
  });
  it('unreadable saved lineups count as none', () => {
    for (const bad of [null, '', '{', '{}', '[1,null,{"name":1}]']) expect(parseSaved(bad)).toEqual([]);
    expect(parseSaved('[{"name":"a","q":"on=x","t":1}]')).toHaveLength(1);
  });
});

describe('名字匹配 (hitKw)', () => {
  const kw = kwOf('银灰', 'SilverAsh', '老公');
  it('matches the name, English name, nickname, full pinyin and initials', () => {
    for (const q of ['银灰', '银', 'silver', '老公', 'yinhui', 'yinh', 'yh', 'lg', ' ', '']) expect(hitKw(kw, q), q).toBe(true);
  });
  it('pinyin only from the start of a name, and never on one letter', () => {
    expect(hitKw(kw, 'hui')).toBe(false);
    expect(hitKw(kwOf('银灰'), 'y')).toBe(false);
    expect(hitKw(kw, '不存在')).toBe(false);
    expect(hitKw(null, '银灰')).toBe(false);
  });
  it('knows the season’s nicknames', () => {
    const o = d.operators.find((x) => x.name === '霍尔海雅')!;
    expect(hitKw(seasonKw('regulation-s1')(o.id, o.name), '雅雅')).toBe(true);
  });
});

describe('按本局排', () => {
  const b = (n: string) => ({ id: bond(n).id, name: n, kind: bond(n).kind as string });
  const run = (v: Partial<Run['view']>): Run => ({ q: 'x', home: '', pin: null, t: 1, view: { ...EMPTY_VIEW, ...v } });
  it('says what is missing and why', () => {
    const f = fitOf(run({ absent: [b('阿戈尔')], out: [b('灵巧')], banned: [{ id: 'op.x', name: '某人' }] }), { bondIds: [bond('阿戈尔').id, bond('灵巧').id, bond('炎').id], ops: [{ id: 'op.x', name: '某人' }] });
    expect(f.bonds.map((x) => x.why)).toEqual(['缺席', '这个模式没有']);
    expect(f.ops).toEqual(['某人']);
  });
  it('playable ones first, otherwise the list keeps its order; no limits, no change', () => {
    const r = run({ absent: [b('阿戈尔')] });
    const items = [['阿戈尔'], ['炎'], ['阿戈尔', '炎'], ['萨尔贡']].map((x, i) => ({ i, bondIds: x.map((n) => bond(n).id) }));
    expect(byFit(items, (x) => fitOf(r, x)).map((x) => x.i)).toEqual([1, 3, 0, 2]);
    expect(hasLimits(run({ core: b('炎') }))).toBe(false);
    expect(byFit(items, (x) => fitOf(null, x)).map((x) => x.i)).toEqual([0, 1, 2, 3]);
  });
});
