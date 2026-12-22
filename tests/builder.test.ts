import { describe, expect, it } from 'vitest';
import { calcQuery, canUpgrade, decodeSquad, encodeSquad, gearBonds, gearCost, gearSlots, isUsedUp, parseSaved, refuses, setGear, squadCost, squadStates, suggest, withGear, without, type Squad, type SquadRules } from '@/lib/builder';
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
const squad = (board: string[], x: Partial<Squad> = {}): Squad => ({ board, deck: [], elite: [], gear: {}, ...x });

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

describe('手动配队：装备', () => {
  const equip = new Map(d.equipment.map((e) => [e.id, e]));
  const iso = d.equipment.find((e) => e.isomorph)!;
  const plain = d.equipment.filter((e) => !e.isomorph && !isUsedUp(e) && canUpgrade(e));
  const iron = d.operators.find((o) => o.states.base.equipSlots === 4)!;
  const who = members('阿戈尔');
  it('the link carries equipment and 进阶', () => {
    const s = squad(who.slice(0, 2), { gear: { [who[0]]: [{ id: plain[0].id, adv: true }, { id: plain[1].id, adv: false }], [who[1]]: [{ id: plain[1].id, adv: false }] } });
    expect(decodeSquad(new URLSearchParams(encodeSquad(s)), ops, R, equip)).toEqual({ squad: s, lost: 0 });
  });
  it('drops equipment nobody can carry: unknown, used up, past the slots, or for somebody outside the squad', () => {
    const no = (id: string) => /trap_(\d+)/.exec(id)![1], used = d.equipment.find(isUsedUp)!;
    const [a, b] = who.map((x) => x.slice(3));
    const { squad: s, lost } = decodeSquad(new URLSearchParams(`on=${a}&eq=${a}:9999.${no(used.id)}.${no(plain[0].id)}.${no(plain[1].id)}.${no(plain[2].id)},${b}:${no(plain[0].id)}`), ops, R, equip);
    expect(s.gear).toEqual({ [who[0]]: [{ id: plain[0].id, adv: false }, { id: plain[1].id, adv: false }] });
    expect(lost).toBe(4);
  });
  it('暴躁铁皮 has 4 slots, 6 as 精锐, and loses the extra pieces when it is not', () => {
    expect([gearSlots(iron, false), gearSlots(iron, true), gearSlots(ops.get(who[0]), true)]).toEqual([4, 6, 2]);
    const six = plain.slice(0, 6).map((e) => ({ id: e.id, adv: false }));
    const s = setGear(squad([iron.id], { elite: [iron.id] }), iron.id, six, ops);
    expect(s.gear[iron.id]).toHaveLength(6);
    expect(setGear({ ...s, elite: [] }, iron.id, s.gear[iron.id], ops).gear[iron.id]).toHaveLength(4);
    expect(without(s, iron.id)).toEqual(squad([]));
  });
  it('变形同构体 makes the piece beside it count as its bond, and the calculator gets the same conversion', () => {
    const piece = d.equipment.find((e) => e.isomorphBondId === bond('维多利亚').id)!;
    const s = squad([who[0]], { gear: { [who[0]]: [{ id: iso.id, adv: false }, { id: piece.id, adv: false }] } });
    const own = ops.get(who[0])!.bondIds;
    expect(gearBonds(s.gear[who[0]], own, equip)).toEqual([bond('维多利亚').id]);
    expect(gearBonds([s.gear[who[0]][1]], own, equip)).toEqual([]);
    const n = (x: Squad) => squadStates(x, withGear(x, ops, equip), d.bonds).find((b) => b.bondId === bond('维多利亚').id)!.count;
    expect(n(s) - n({ ...s, gear: {} })).toBe(1);
    expect(new URLSearchParams(calcQuery(s, squadStates(s, ops, d.bonds), ops, equip)!).get('conv')).toBe(who[0].slice(3) + ':victoriaShip');
  });
  it('进阶 costs the pieces it is merged from', () => {
    const e = plain[0], s = (adv: boolean) => squad([who[0]], { gear: { [who[0]]: [{ id: e.id, adv }] } });
    expect(gearCost(s(false), equip)).toBe(e.price);
    expect(gearCost(s(true), equip)).toBe(e.price! * e.upgradeNum!);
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
