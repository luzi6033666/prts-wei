import { describe, expect, it } from 'vitest';
import { limitsOf } from '@/lib/briefing';
import { conflictsOf, EMPTY_VIEW, parseRun, RUN_HOURS, startQuery, withLimits, type Run } from '@/lib/run';
import { communityPin, multiPin } from '@/lib/runPin';
import { loadStartData } from '@/lib/start';
import { loadMultiBond } from '@/lib/multiBond';
import { getView } from '@/lib/view';

const S = 'regulation-s1';
const { d, r } = getView(S);
const bond = (name: string) => { const b = d.bonds.find((x) => x.name === name)!; return { id: b.id, name: b.name, kind: b.kind as string }; };
const op = (name: string) => { const o = d.operators.find((x) => x.name === name)!; return { id: o.id, name: o.name }; };
const run = (x: Partial<Run> = {}): Run => ({ q: 'core=egirShip', home: 'core=egirShip', view: { ...EMPTY_VIEW, core: bond('阿戈尔') }, pin: null, t: 1000, ...x });

describe('本局 record', () => {
  it('expires, and unreadable or empty records count as none', () => {
    const raw = JSON.stringify(run());
    expect(parseRun(raw, 1000 + RUN_HOURS * 3600e3)?.q).toBe('core=egirShip');
    expect(parseRun(raw, 1001 + RUN_HOURS * 3600e3)).toBeNull();
    for (const bad of [null, '', '{', 'null', '[]', JSON.stringify({ q: 1 }), JSON.stringify(run({ q: '' }))]) expect(parseRun(bad, 1000)).toBeNull();
  });
  it('limits changed in the calculator keep the rest of the briefing and read back the same', () => {
    const before = run({ q: 'mode=mode_multi_funny&boss=x&ban=egirShip&core=sargonShip', view: { ...EMPTY_VIEW, mode: '联机', core: bond('萨尔贡') } });
    const next = withLimits(before, [bond('不屈'), bond('灵巧')], [op('幽灵鲨')]);
    const q = new URLSearchParams(next.q);
    expect([q.get('mode'), q.get('boss'), q.get('core')]).toEqual(['mode_multi_funny', 'x', 'sargonShip']);
    q.delete('mode');
    const lim = limitsOf(q, d, true);
    expect(new Set(lim.absent)).toEqual(new Set([bond('不屈').id, bond('灵巧').id]));
    expect(lim.banned).toEqual([op('幽灵鲨').id]);
    expect(next.home).toBe(before.home);
  });
  it('a core bond marked absent is no longer the pick, and bonds the mode lacks are not listed twice', () => {
    const out = bond('灵巧');
    const n = withLimits(run({ view: { ...EMPTY_VIEW, core: bond('阿戈尔'), out: [out] } }), [bond('阿戈尔'), out], []);
    expect(n.view.core).toBeNull();
    expect(new URLSearchParams(n.q).has('core')).toBe(false);
    expect(n.view.absent.map((b) => b.name)).toEqual(['阿戈尔']);
  });
  it('the opening page follows its URL, except a URL the run has moved on from', () => {
    const moved = run({ q: 'ban=x&core=egirShip' });
    expect(startQuery('', moved)).toBe(moved.q);
    expect(startQuery('?core=egirShip', moved)).toBe(moved.q);          // back from the calculator
    expect(startQuery('?core=sargonShip', moved)).toBe('core=sargonShip');   // somebody else's link
    expect(startQuery('?core=egirShip', null)).toBe('core=egirShip');
    expect(startQuery('?utm=1', null)).toBe('');
  });
});

describe('pins', () => {
  it('every archetype can be pinned, with bonds and operators that exist', () => {
    const start = loadStartData(S)!;
    for (const a of start.archetypes) {
      const p = communityPin(S, a.id)!;
      expect(p.lineup).toHaveLength(a.lineup.length);
      for (const o of p.lineup) if (o.id?.startsWith('op.')) expect(r.op.has(o.id) || a.left.includes(o.name)).toBe(true);
    }
    for (const it of loadMultiBond(S)!.items) {
      const p = multiPin(S, it.id)!;
      expect(p.bonds.length).toBeGreaterThan(0);
      expect(p.calc).toContain('/calculator/?bonds=');
    }
  }, 30000); // reads every guide; slow beside the browser tests
  it('names what the run lacks, and nothing without a run', () => {
    const pin = { bonds: [bond('阿戈尔'), bond('不屈'), bond('灵巧')], lineup: [{ name: '幽灵鲨', id: op('幽灵鲨').id }, { name: '归溟幽灵鲨', id: op('归溟幽灵鲨').id }] };
    expect(conflictsOf(null, pin)).toEqual({ bonds: [], ops: [] });
    const v = { ...EMPTY_VIEW, absent: [bond('不屈')], out: [bond('灵巧')], banned: [op('幽灵鲨')] };
    expect(conflictsOf(run({ view: v }), pin)).toEqual({ bonds: [{ name: '不屈', why: '这局缺席' }, { name: '灵巧', why: '这个模式没有' }], ops: ['幽灵鲨'] });
  });
});
